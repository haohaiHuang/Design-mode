/**
 * scripts/png.mjs — 纯函数 PNG 解码 + 颜色计数（零依赖，只用 node:zlib）
 *
 * 用途：RND-5「截图非空」要判"这张图不是一整块纯色"。判据完全建立在颜色数上，
 * 所以解码器**必须**在坏图时抛错 —— 把坏图解成 0 色，空白页就会假绿通过。
 *
 * 支持范围（故意收紧，不支持的一律抛错，不猜）：
 *   color type 2（RGB）与 6（RGBA）· bit depth 8 · 非交错
 *   其余（调色板 / 灰度 / 16-bit / Adam7）当场 PngError，附可读原因。
 *
 * 命令行：node scripts/png.mjs shot.png  →  { "width":…, "height":…, "colorType":…, "colors":… }
 */
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { pathToFileURL } from "node:url";

export class PngError extends Error {
  constructor(message) {
    super(message);
    this.name = "PngError";
  }
}

export const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** 标准 CRC-32（PNG 每个 chunk 都要校验） */
export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * 解码 PNG → 统一成 RGBA8（color type 2 自动补 alpha=255）。
 * @param {Buffer|Uint8Array} input
 * @returns {{width:number,height:number,colorType:2|6,bitDepth:number,data:Uint8Array}}
 */
export function decodePng(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input ?? []);
  if (buf.length < 8) throw new PngError(`文件太短（${buf.length} 字节），不是 PNG`);
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) throw new PngError("PNG 签名不符（文件头不是 \\x89PNG\\r\\n\\x1a\\n）");

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let seenHeader = false;
  let seenEnd = false;
  const idat = [];

  let pos = 8;
  while (pos + 8 <= buf.length) {
    const length = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const dataStart = pos + 8;
    const dataEnd = dataStart + length;
    const crcEnd = dataEnd + 4;
    if (crcEnd > buf.length) throw new PngError(`chunk ${type} 被截断（需要 ${crcEnd} 字节，实际 ${buf.length}）`);

    const expected = buf.readUInt32BE(dataEnd);
    const actual = crc32(buf.subarray(pos + 4, dataEnd));
    if (expected !== actual) {
      throw new PngError(`chunk ${type} 的 CRC 校验失败（存 ${expected.toString(16)}，算 ${actual.toString(16)}）—— 文件已损坏`);
    }

    const data = buf.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      if (length !== 13) throw new PngError(`IHDR 长度应为 13，实际 ${length}`);
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
      if (data[10] !== 0) throw new PngError(`不支持的压缩方法 ${data[10]}（只支持 0/deflate）`);
      if (data[11] !== 0) throw new PngError(`不支持的 filter 方法 ${data[11]}（只支持 0）`);
      seenHeader = true;
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      seenEnd = true;
      break;
    }
    pos = crcEnd;
  }

  if (!seenHeader) throw new PngError("缺 IHDR（不是有效的 PNG）");
  if (!seenEnd) throw new PngError("缺 IEND（文件被截断）");
  if (!width || !height) throw new PngError(`尺寸非法：${width}×${height}`);
  if (bitDepth !== 8) throw new PngError(`不支持的 bitDepth=${bitDepth}（只支持 8）`);
  if (colorType !== 2 && colorType !== 6) {
    throw new PngError(`不支持的 color type=${colorType}（只支持 2/RGB 与 6/RGBA；调色板与灰度请先转成 RGB）`);
  }
  if (interlace !== 0) throw new PngError(`不支持的 interlace=${interlace}（Adam7 交错未实现）`);
  if (idat.length === 0) throw new PngError("缺 IDAT（没有像素数据）");

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const expectedRaw = height * (1 + stride);

  let inflated;
  try {
    inflated = inflateSync(Buffer.concat(idat));
  } catch (e) {
    throw new PngError(`IDAT 解压失败：${e.message}`);
  }
  if (inflated.length !== expectedRaw) {
    throw new PngError(`像素数据长度不符（应 ${expectedRaw} 字节，实际 ${inflated.length}）—— 文件被截断或损坏`);
  }

  // 反解 5 种 filter（每行首字节是 filter 类型）
  const raw = new Uint8Array(height * stride);
  let p = 0;
  for (let y = 0; y < height; y++) {
    const filter = inflated[p++];
    const outBase = y * stride;
    const upBase = outBase - stride;
    for (let i = 0; i < stride; i++) {
      const x = inflated[p + i];
      const left = i >= bpp ? raw[outBase + i - bpp] : 0;
      const up = y > 0 ? raw[upBase + i] : 0;
      const upLeft = y > 0 && i >= bpp ? raw[upBase + i - bpp] : 0;
      let v;
      switch (filter) {
        case 0:
          v = x;
          break;
        case 1:
          v = (x + left) & 0xff;
          break;
        case 2:
          v = (x + up) & 0xff;
          break;
        case 3:
          v = (x + ((left + up) >> 1)) & 0xff;
          break;
        case 4:
          v = (x + paeth(left, up, upLeft)) & 0xff;
          break;
        default:
          throw new PngError(`第 ${y + 1} 行的 filter 类型非法：${filter}`);
      }
      raw[outBase + i] = v;
    }
    p += stride;
  }

  const data = new Uint8Array(width * height * 4);
  for (let i = 0, n = width * height; i < n; i++) {
    const s = i * bpp;
    data[i * 4] = raw[s];
    data[i * 4 + 1] = raw[s + 1];
    data[i * 4 + 2] = raw[s + 2];
    data[i * 4 + 3] = bpp === 4 ? raw[s + 3] : 255;
  }

  return { width, height, colorType, bitDepth, data };
}

/**
 * 不同颜色数（RGBA 四元组去重）。
 * 为什么不用"抽样"：纯色页与"只有 2 色"的占位图都要能区分，抽样会把渐变图算少。
 * @param {{width:number,height:number,data:Uint8Array}} png
 */
export function countColors(png) {
  const { data } = png;
  if (!data || data.length % 4 !== 0) throw new PngError("countColors 收到未解码的数据（请先 decodePng）");
  const seen = new Set();
  for (let i = 0; i < data.length; i += 4) {
    seen.add(((data[i] << 24) | (data[i + 1] << 16) | (data[i + 2] << 8) | data[i + 3]) >>> 0);
  }
  return seen.size;
}

/** 一步到位：解码 + 颜色计数（坏文件抛 PngError，绝不返回 0） */
export function analyzePng(input) {
  const png = decodePng(input);
  return { width: png.width, height: png.height, colorType: png.colorType, colors: countColors(png) };
}

// ─────────────────────────── CLI ───────────────────────────
const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const file = process.argv[2];
  if (!file) {
    console.error("用法: node scripts/png.mjs <file.png>");
    process.exit(2);
  }
  try {
    const stat = analyzePng(readFileSync(file));
    console.log(JSON.stringify({ file, ...stat }));
  } catch (e) {
    console.error(`${e.name === "PngError" ? "PNG-ERR" : "ERR"}: ${e.message}`);
    process.exit(1);
  }
}

