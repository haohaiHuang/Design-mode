/**
 * checks/png.test.mjs — PNG 解码 / 颜色计数的回归（零依赖）
 *
 * 运行: node checks/png.test.mjs
 *
 * 为什么单独测：`--min-colors` 这条闸（RND-5）完全建立在"颜色数"上。
 * 解码器一旦把坏图当空图（返回 0 色），"截图非空"就会把**空白页判成绿**——
 * 一个静默的假绿比红还危险。所以这里把四种 filter、两种 color type、
 * 六种坏输入全钉死，并特别断言"坏文件必须抛错，不许返回 0"。
 *
 * fixture 由本文件自带的编码器现场生成（不落盘、不引 pngjs）。
 */
import { deflateSync } from "node:zlib";
import { PngError, analyzePng, countColors, crc32, decodePng } from "../scripts/png.mjs";

let failed = false;
let total = 0;
const check = (cond, name, detail) => {
  total++;
  console.log(`${cond ? "✅" : "❌"} ${name}${cond || !detail ? "" : `\n     ${detail}`}`);
  if (!cond) failed = true;
};
const throws = (fn, name, re) => {
  try {
    fn();
    check(false, name, "没有抛错（静默返回等于假绿）");
  } catch (e) {
    check(e instanceof PngError && (!re || re.test(e.message)), name, `${e?.name}: ${e?.message}`);
  }
};

// ───────────────────────── fixture：最小 PNG 编码器 ─────────────────────────
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  // 用被测实现的 crc32 生成 fixture 前，先有一条已知答案（"123456789" → 0xCBF43926）
  // 把实现本身钉住，否则编码器与解码器可以一起错还互相印证成绿。
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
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
 * @param {object} o
 * @param {number[][][]} o.rows  rows[y][x] = [r,g,b] 或 [r,g,b,a]
 * @param {2|6} o.colorType
 * @param {0|1|2|3|4} o.filter 全行统一 filter（0=None 1=Sub 2=Up 3=Average 4=Paeth）
 */
function makePng({ rows, colorType = 2, filter = 0, bitDepth = 8, interlace = 0 }) {
  const height = rows.length;
  const width = rows[0].length;
  const bpp = colorType === 6 ? 4 : 3;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = interlace;

  const raw = Buffer.alloc(height * (1 + width * bpp));
  let prev = Buffer.alloc(width * bpp); // 上一行的**原始**字节（不是过滤后的）
  for (let y = 0; y < height; y++) {
    const off = y * (1 + width * bpp);
    raw[off] = filter;
    const cur = Buffer.alloc(width * bpp);
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < bpp; c++) cur[x * bpp + c] = rows[y][x][c] ?? 255;
    }
    for (let i = 0; i < cur.length; i++) {
      const left = i >= bpp ? cur[i - bpp] : 0;
      const up = prev[i];
      const upLeft = i >= bpp ? prev[i - bpp] : 0;
      let pred = 0;
      if (filter === 1) pred = left;
      else if (filter === 2) pred = up;
      else if (filter === 3) pred = Math.floor((left + up) / 2);
      else if (filter === 4) pred = paeth(left, up, upLeft);
      raw[off + 1 + i] = (cur[i] - pred) & 0xff;
    }
    prev = cur;
  }

  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const solid = (w, h, rgba) => Array.from({ length: h }, () => Array.from({ length: w }, () => rgba));

// ───────────────────────── CRC 已知答案 ─────────────────────────
check(crc32(Buffer.from("123456789")) === 0xcbf43926, "crc32 已知答案：\"123456789\" → 0xCBF43926");

// ───────────────────────── color type 2（RGB） ─────────────────────────
{
  const buf = makePng({ rows: solid(2, 2, [255, 0, 0]), colorType: 2 });
  const png = decodePng(buf);
  check(png.width === 2 && png.height === 2, `color type 2：尺寸 2×2（实际 ${png.width}×${png.height}）`);
  check(png.colorType === 2, "color type 2：colorType 读回 2");
  check(png.data.length === 2 * 2 * 4, `解码统一为 RGBA：data 长度 = w*h*4（实际 ${png.data.length}）`);
  check(png.data[3] === 255, "color type 2：补出不透明 alpha=255");
  check(countColors(png) === 1, `纯色图 colors===1（实际 ${countColors(png)}）`);
}

// ───────────────────────── color type 6（RGBA） ─────────────────────────
{
  const rows = [
    [
      [10, 20, 30, 0],
      [10, 20, 30, 128],
    ],
    [
      [10, 20, 30, 0],
      [200, 100, 50, 255],
    ],
  ];
  const png = decodePng(makePng({ rows, colorType: 6 }));
  check(png.colorType === 6, "color type 6：colorType 读回 6");
  check(png.data[0] === 10 && png.data[1] === 20 && png.data[2] === 30 && png.data[3] === 0, "color type 6：像素保序且 alpha 不丢");
  check(countColors(png) === 3, `RGBA 三色 colors===3（实际 ${countColors(png)}）`);
}

// ───────────────────────── 四种 filter ─────────────────────────
for (const [name, filter] of [
  ["None", 0],
  ["Sub", 1],
  ["Up", 2],
  ["Average", 3],
  ["Paeth", 4],
]) {
  const rows = Array.from({ length: 3 }, (_, y) => Array.from({ length: 4 }, (_, x) => [x * 40, y * 60, (x + y) * 30]));
  const png = decodePng(makePng({ rows, colorType: 2, filter }));
  let ok = true;
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 4; x++) {
      const o = (y * 4 + x) * 4;
      if (png.data[o] !== x * 40 || png.data[o + 1] !== y * 60 || png.data[o + 2] !== (x + y) * 30) ok = false;
    }
  }
  check(ok, `filter ${name} 反解正确`);
}

// ───────────────────────── 颜色计数边界 ─────────────────────────
{
  const rows = [
    [
      [0, 0, 0],
      [255, 255, 255],
    ],
    [
      [255, 255, 255],
      [0, 0, 0],
    ],
  ];
  const buf = makePng({ rows, colorType: 2 });
  check(countColors(decodePng(buf)) === 2, "两色棋盘 colors===2");
  check(analyzePng(buf).colors === 2, "analyzePng 与 countColors 一致");
  check(analyzePng(buf).width === 2 && analyzePng(buf).height === 2, "analyzePng 一并返回尺寸");
}

// ───────────────────────── 坏输入：必须抛错，不许静默返回 0 ─────────────────────────
const good = makePng({ rows: solid(2, 2, [1, 2, 3]), colorType: 2 });

throws(() => decodePng(Buffer.alloc(0)), "空 buffer 抛错");
throws(() => decodePng(Buffer.from("<html>not a png</html>")), "非 PNG 文本抛错");
throws(() => decodePng(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), good.subarray(8)])), "签名不对抛错");

{
  const truncated = good.subarray(0, good.length - 12); // 砍掉 IEND
  throws(() => decodePng(truncated), "截断（无 IEND）抛错");
  throws(() => analyzePng(truncated), "analyzePng 对截断图同样抛错，不返回 0 色");
}

{
  const corrupted = Buffer.from(good);
  corrupted[20] ^= 0xff; // IHDR 数据区第一位 width 被改 → CRC 必然不符
  throws(() => decodePng(corrupted), "IHDR 被改（CRC 不符）抛错", /CRC|校验/);
}

{
  const idatBad = Buffer.from(good);
  const i = idatBad.indexOf(Buffer.from("IDAT", "ascii"));
  idatBad[i + 20] ^= 0xff; // IDAT 载荷改一位 → zlib 或 CRC 必挂
  throws(() => decodePng(idatBad), "IDAT 损坏抛错");
}

throws(() => decodePng(makePng({ rows: solid(1, 1, [7]), colorType: 2, bitDepth: 16 })), "16-bit 抛错（不支持就明说，不猜）", /bitDepth|16/);
throws(() => decodePng(makePng({ rows: solid(1, 1, [7]), colorType: 2, interlace: 1 })), "Adam7 交错抛错（不支持就明说）", /interlace|交错/);
throws(() => decodePng(makePng({ rows: solid(1, 1, [7]), colorType: 0 })), "color type 0 抛错并说明只支持 2/6", /color ?type|2\/6/i);

// 不允许出现「异常被吞掉返回 0」的写法：所有坏输入都必须是 throw
check(
  total >= 20,
  "断言数量不少于 20 条",
);

process.exit(failed ? 1 : 0);
