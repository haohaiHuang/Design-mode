/**
 * scripts/design-render.mjs — 渲染核对 CLI（组装层，零 npm 依赖）
 *
 * 只做三件事：取快照 → 判规则 → 出结论。三件底层各归各家，不在这里重写：
 *   · 通道与视口   scripts/cdp.mjs（launch / setViewport / screenshot，375 走 Emulation）
 *   · 截图解码     scripts/png.mjs（analyzePng，坏图抛错，绝不返回 0 色）
 *   · 静态两条     checks/render-static.mjs（RND-1 注释自毁 / RND-3 令牌断链）
 * 本文件新增 RND-2/4/6/7/8 的判定，但判定本身写成纯函数（输入是页面快照），
 * 真浏览器只负责采集 —— 于是 clip 与 scroll-ok 的差异能在无浏览器机器上回归。
 * RND-9 只装配 tools/lib/evidence.mjs 的 pageIdentity（拦截页/迁移页），不在这里写第二套规则。
 *
 * 判定档位与 verdict 词表直接来自 tools/lib/types.mjs 的 verdictOf：PASS / PASS-WITH-WAIVER / BLOCK。
 * 这里不定义第四种结论词，也不自己拼 SKIP 行（BrowserUnavailableError#skipLine 只定义一份）。
 *
 * 用法见 printUsage()；截图默认落 ~/.pi/design-evidence/<slug>/（不进 git），
 * --json 时另写 <out>/render.json（每张截图带 innerWidth / 颜色数 / 元素清单）。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { BrowserUnavailableError, EXIT, findBrowser, launch } from "./cdp.mjs";
import { analyzePng } from "./png.mjs";
import { pageIdentity } from "../../../tools/lib/evidence.mjs";
import { renderStaticFindings } from "../checks/render-static.mjs";
import { verdictOf } from "../../../tools/lib/types.mjs";
import { FONT_SIZES, RADIUS_PX, DURATIONS, EASINGS } from "../../../tools/lib/value-domain.mjs";

export const MIN_COLORS = 8;
export const REPORT_VERSION = "1.0";

export const SIZES = Object.freeze({
  desktop: Object.freeze({ width: 1440, height: 900 }),
  tablet: Object.freeze({ width: 1024, height: 768 }),
  mobile: Object.freeze({ width: 375, height: 812 }),
});

/** 规则表：顺序即输出顺序；label 只在这里写一份 */
export const RULES = Object.freeze([
  { gate: "RND-1", label: "注释定界符自毁" },
  { gate: "RND-2", label: "逐元素溢出" },
  { gate: "RND-3", label: "令牌断链" },
  { gate: "RND-4", label: "CJK 字形回退" },
  { gate: "RND-5", label: "截图非空" },
  { gate: "RND-6", label: "视口断言" },
  { gate: "RND-7", label: "首屏透明态" },
  { gate: "RND-8", label: "计算样式快照" },
  { gate: "RND-9", label: "页面身份（拦截页/迁移页）" },
  { gate: "RND-10", label: "计算样式值域" },
  { gate: "RND-11", label: "局部截断与折行" },
]);

const ICON = { error: "❌", warn: "⚠️", info: "ℹ️" };
const SEVERITY_RANK = { error: 0, warn: 1, info: 2 };
const GENERIC_FAMILY =
  /^(?:sans-serif|serif|monospace|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace|-apple-system|blinkmacsystemfont|emoji|math|fangsong)$/i;
const KNOWN_CJK =
  /PingFang|Hiragino Sans GB|Heiti|Songti|Kaiti|STHeiti|STSong|YaHei|SimSun|SimHei|NSimSun|Noto (?:Sans|Serif) (?:SC|TC|JP|KR|CJK)|Source Han|WenQuanYi|Droid Sans Fallback|Arial Unicode MS|JhengHei|MingLiU|Meiryo|Yu Gothic/i;

const round = (n) => Math.round(n * 100) / 100;

// ─────────────────────────── 参数 ───────────────────────────
export function parseArgs(argv = []) {
  const opts = {
    target: null,
    sizes: ["desktop", "mobile"],
    out: null,
    json: false,
    minColors: MIN_COLORS,
    waitMs: 0,
    allowSkip: false,
    help: false,
    selftest: false,
  };
  if (!argv.length) return { ...opts, help: true };

  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
      continue;
    }
    if (arg === "--json") {
      opts.json = true;
      continue;
    }
    if (arg === "--allow-skip") {
      opts.allowSkip = true;
      continue;
    }
    if (arg === "--selftest") {
      opts.selftest = true;
      continue;
    }
    if (arg === "--size" || arg === "--out" || arg === "--min-colors" || arg === "--wait") {
      const value = argv[++i];
      if (value == null) throw new Error(`参数 ${arg} 缺少取值`);
      if (arg === "--size") {
        const names = value.split(",").map((s) => s.trim()).filter(Boolean);
        const unknown = names.filter((n) => !SIZES[n]);
        if (!names.length || unknown.length) {
          throw new Error(`未知 --size：${unknown.join(",") || value}（可用 ${Object.keys(SIZES).join(", ")}）`);
        }
        opts.sizes = [...new Set(names)];
      } else if (arg === "--out") {
        opts.out = value;
      } else if (arg === "--wait") {
        const ms = Number(value);
        if (!Number.isInteger(ms) || ms < 0) throw new Error(`--wait 需要一个非负整数毫秒值，收到 ${value}`);
        opts.waitMs = ms;
      } else {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0) throw new Error(`--min-colors 需要一个非负整数，收到 ${value}`);
        opts.minColors = n;
      }
      continue;
    }
    if (arg.startsWith("--")) {
      throw new Error(`未知参数：${arg}（可用 --size / --out / --json / --min-colors / --wait / --allow-skip / --selftest / --help）`);
    }
    positional.push(arg);
  }

  if (positional.length > 1) throw new Error(`只接受一个目标，收到 ${positional.length} 个：${positional.join(" ")}`);
  opts.target = positional[0] ?? null;
  if (!opts.target && !opts.help && !opts.selftest) {
    throw new Error("缺少目标：用法 design-render <file|url> [--size desktop,mobile] [--out shots] [--json] [--min-colors 8]");
  }
  return opts;
}

// ─────────────────────────── 静态层文本提取 ───────────────────────────
const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi;
const STYLE_ATTR = /\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;

/**
 * 只保留"样式相关"的文本：<style> 内容 + 行内 style 属性值；其余字符换成空格（换行保留）。
 * 两个理由：
 *   1. RND-1 是 CSS 注释规则，JS 行注释里的孤立定界符会被误判成 CSS 注释开头；
 *   2. 行号必须与原文一致，否则报错位置没法直接跳。
 */
export function extractStyleText(html) {
  const text = String(html ?? "");
  const keep = new Uint8Array(text.length);
  for (const m of text.matchAll(STYLE_BLOCK)) {
    const open = m.index + m[0].indexOf(">") + 1;
    const inner = m[1] ?? "";
    for (let i = open; i < open + inner.length && i < text.length; i++) keep[i] = 1;
  }
  for (const m of text.matchAll(STYLE_ATTR)) {
    const value = m[1] ?? m[2] ?? "";
    const start = m.index + m[0].length - value.length - 1;
    for (let i = start; i < start + value.length && i < text.length; i++) keep[i] = 1;
  }
  const chars = text.split("");
  for (let i = 0; i < chars.length; i++) {
    if (keep[i]) continue;
    if (chars[i] !== "\n") chars[i] = " ";
  }
  return chars.join("");
}

// ─────────────────────────── RND-2 · 逐元素溢出 ───────────────────────────
/** 可滚动祖先：overflow 轴是 auto/scroll 且内容真的超出（scrollWidth>clientWidth）。clip 与 hidden 一律不豁免 */
export function isScrollableAncestor(ancestor) {
  const x = ancestor?.overflowX;
  if (x !== "auto" && x !== "scroll" && x !== "overlay") return false;
  return Number(ancestor.scrollWidth) > Number(ancestor.clientWidth) + 1;
}

export function checkOverflow(overflow, { width, file = "-", size = "-" } = {}) {
  const out = [];
  for (const el of overflow ?? []) {
    if (!(Number(el.right) > width + 1)) continue;
    const ancestors = el.ancestors ?? [];
    if (ancestors.some(isScrollableAncestor)) continue;

    const clip = ancestors.find((a) => a.overflowX === "clip" || a.overflowY === "clip");
    const mask = ancestors.find((a) => a.overflowX === "hidden" || a.overflowY === "hidden");
    const reason = clip
      ? `祖先 ${clip.selector} 是 ${clip.overflowX === "clip" ? "overflow-x" : "overflow-y"}:clip（不豁免：内容被裁且用户滚不到）`
      : mask
        ? `祖先 ${mask.selector} 是 overflow:hidden（不可滚，内容被裁）`
        : "没有可滚动祖先（页面本身横向溢出）";
    const over = el.overflowBy ?? round(Number(el.right) - width);
    out.push({
      gate: "RND-2",
      rule: "render-overflow-element",
      severity: "error",
      message: `${el.selector} 右边界 ${round(Number(el.right))}px 超出视口 ${width}px（多 ${round(Number(over))}px），${reason} → 去掉固定宽 / 改 max-width:100% 并换行；确实要横向滚动就放进 overflow:auto 容器`,
      location: `${file} @${size} ${el.selector}`,
    });
  }
  return out;
}

// ─────────────────────────── RND-6 · 视口断言 ───────────────────────────
export function checkViewport(snapshot = {}, { width, file = "-", size = "-" } = {}) {
  if (snapshot.innerWidth === width) return [];
  return [
    {
      gate: "RND-6",
      rule: "render-viewport-mismatch",
      severity: "error",
      message: `渲染后 innerWidth=${snapshot.innerWidth}，目标宽 ${width} → 通道伪影（本机裸 --window-size 会把 375 抬到 500），这张图不能用来判布局 → 换 Emulation 通道重跑（scripts/cdp.mjs 的 setViewport 会回读断言）`,
      location: `${file} @${size}`,
    },
  ];
}

// ─────────────────────────── RND-4 · CJK 字形回退 ───────────────────────────
/**
 * 判据（按可操作性收窄，避免把正常写法判成缺陷）：
 *   · 页面没有中文文本 → 规则不适用；
 *   · 字体栈里有通用族（sans-serif 等）不参与判定 —— 它们本来就是回退；
 *   · 栈里已有具体 CJK 族（PingFang / Noto Sans SC …）→ 不报（Inter + PingFang 是正常配对）；
 *   · 剩下的具体族若"中文宽度 == 系统回退宽度"（说明它没有自己的中文字形）→ warn；
 *   · document.fonts.check=false（声明的 webfont 没加载成功）→ warn。
 * 本机实测：Chrome 对系统字体/不存在的族都返回 check=true，所以宽度比较才是主判据。
 */
export function checkCjk(fonts, { file = "-", size = "-" } = {}) {
  if (!fonts || fonts.hasCjk === false) return [];
  const reference = fonts.reference ?? {};
  if (reference.cjk == null) return [];

  const seen = new Set();
  const out = [];
  for (const stackEntry of fonts.stacks ?? []) {
    const families = (stackEntry?.families ?? []).filter((f) => f && f.family);
    const named = families.filter((f) => !GENERIC_FAMILY.test(f.family));
    if (!named.length) continue;

    const key = families.map((f) => f.family).join(",");
    if (seen.has(key)) continue;
    seen.add(key);

    if (named.some((f) => KNOWN_CJK.test(f.family))) continue;
    const capable = named.some((f) => f.check !== false && Number(f.cjk) !== Number(reference.cjk));
    if (capable) continue;

    const listed = named.map((f) => f.family).join(" / ");
    out.push({
      gate: "RND-4",
      rule: "render-cjk-fallback",
      severity: "warn",
      message: `${stackEntry.source ?? "body"} 的字体栈（${listed}）对中文无字形：中文宽度与系统回退完全相同（${reference.cjk}px）→ 中文实际由回退字体渲染，字形/字重不受控 → 在栈里补一个 CJK 族（如 "PingFang SC" / "Noto Sans SC"）`,
      location: `${file} @${size} font-family(${stackEntry.source ?? "body"})`,
    });
  }
  return out;
}

// ─────────────────────────── RND-7 · 首屏透明态 ───────────────────────────
export function checkFirstScreen(items, { innerHeight, file = "-", size = "-" } = {}) {
  const out = [];
  for (const el of items ?? []) {
    if (!(Number(el.bottom) > 0 && Number(el.top) < innerHeight)) continue;
    if (el.hasEntrance) continue;
    const value = el.reason === "opacity" ? "opacity:0" : "visibility:hidden";
    out.push({
      gate: "RND-7",
      rule: "render-firstscreen-hidden",
      severity: "warn",
      message: `首屏元素 ${el.selector} 是 ${value}，且无入场动画/过渡证据 → 用户永远看不到这块内容 → 首屏默认可见；要做入场就补 animation/transition，并留无 JS 时的可见兜底`,
      location: `${file} @${size} ${el.selector}`,
    });
  }
  return out;
}

// ─────────────────────────── RND-8 · 计算样式快照 ───────────────────────────
export function checkComputedStyles(styles, { file = "-", size = "-" } = {}) {
  return (styles ?? []).map((s) => ({
    gate: "RND-8",
    rule: "render-computed-snapshot",
    severity: "info",
    message: `font-size ${s.fontSize} / line-height ${s.lineHeight} / color ${s.color} / font-family ${s.fontFamily} / radius ${s.borderRadius} / ${s.width}×${s.height}`,
    location: `${file} @${size} ${s.selector}`,
  }));
}

// ─────────────────────────── RND-5 · 截图非空 ───────────────────────────
export function checkScreenshot({ colors } = {}, { minColors = MIN_COLORS, file = "-", size = "-", shot } = {}) {
  if (Number(colors) > minColors) return [];
  return [
    {
      gate: "RND-5",
      rule: "render-shot-blank",
      severity: "error",
      message: `截图只有 ${colors} 种颜色（阈值 >${minColors}）→ 页面没渲染出来或是一整块纯色 → 确认导航成功、字体与动画就绪后对真实产物重跑，别拿这张图当证据${shot ? `（${shot}）` : ""}`,
      location: shot ?? `${file} @${size}`,
    },
  ];
}

// ─────────────────────────── RND-9 · 页面身份（拦截页/迁移页） ───────────────────────────
/**
 * 装配层：判定本体只有 tools/lib/evidence.mjs 的 pageIdentity 一份，这里不重写正则。
 * 命中拦截页/迁移页时布局结论没有意义（T7 实测两起假页面都被 RND-1..8 判过 PASS），
 * 所以这是 error 级：不截图，verdict 必须是 BLOCK。
 */
export function checkPageIdentity(identity, { file = "-", size = "-" } = {}) {
  if (!identity?.fake) return [];
  const title = identity.title ? `（标题：${identity.title}）` : "";
  const head = String(identity.textHead ?? "").slice(0, 60);
  return [
    {
      gate: "RND-9",
      rule: "render-page-identity-fake",
      severity: "error",
      message: `页面身份未通过（${identity.label}）：标题/正文开头命中「${identity.matched}」${title}，正文开头：${head || "（空）"} → 这是拦截页/迁移页，不是目标页面；不截图，RND-1..8 的布局结论也不成立 → 换可访问的来源重跑，别把这一页当设计证据`,
      location: `${file} @${size} 页面身份`,
    },
  ];
}

// ─────────────────────────── RND-10 · 计算样式值域抽检 ───────────────────────────
const FONT_DOMAIN_OK = new Set(FONT_SIZES);
const RADIUS_DOMAIN_OK = new Set(RADIUS_PX);
const DURATION_DOMAIN_OK = new Set(DURATIONS);
const normEase = (v) =>
  String(v ?? "")
    .replace(/\s+/g, "")
    .replace(/\d*\.?\d+/g, (n) => String(Number(n)));
const EASING_DOMAIN_OK = new Set(EASINGS.map(normEase));

function splitTop(value) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of String(value ?? "")) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseDurationMs(token) {
  const m = String(token ?? "").trim().match(/^(\d*\.?\d+)(ms|s)$/i);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2].toLowerCase() === "s" ? n * 1000 : n;
}

/**
 * 纯函数：把浏览器采集的可见典型控件计算样式与封闭值域（value-domain.mjs）比对。
 * 精准豁免：0px / 50% / 9999px / 超过半高的大胶囊圆角、0s/0ms 过渡、transition-property:none 不误报。
 */
export function checkComputedDomain(samples, { file = "-", size = "-" } = {}) {
  const out = [];
  for (const s of samples ?? []) {
    const issues = new Set();
    const sel = s.selector || s.tag || "(element)";

    // 1. 字号
    const fsRaw = String(s.fontSize ?? "").trim();
    const fsMatch = fsRaw.match(/^(\d+(?:\.\d+)?)px$/i);
    if (fsMatch) {
      const px = round(Number(fsMatch[1]));
      if (px > 0 && !FONT_DOMAIN_OK.has(px)) {
        issues.add(`font-size ${fsRaw}`);
      }
    }

    // 2. 圆角（0px / 50% / 9999px / 超过半高的大胶囊值豁免）
    const brRaw = String(s.borderRadius ?? "").trim();
    if (brRaw) {
      const w = Number(s.width);
      const h = Number(s.height);
      const halfMin = w > 0 && h > 0 ? Math.min(w, h) / 2 : 0;
      const tokens = brRaw
        .split("/")
        .flatMap((part) => part.trim().split(/\s+/))
        .filter(Boolean);
      for (const tok of tokens) {
        if (tok === "0" || tok === "0px" || tok.endsWith("%")) continue;
        const rm = tok.match(/^(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)px$/i);
        if (!rm) continue;
        const rpx = round(Number(rm[1]));
        if (rpx <= 0 || rpx >= 9999) continue;
        if (halfMin >= 10 && rpx >= halfMin - 0.5) continue;
        if (!RADIUS_DOMAIN_OK.has(rpx)) {
          issues.add(`border-radius ${brRaw}`);
          break;
        }
      }
    }

    // 3. 非零过渡时长与缓动曲线（0s / 0ms / none 不报）
    const prop = String(s.transitionProperty ?? "").trim().toLowerCase();
    if (prop !== "none") {
      const durs = splitTop(s.transitionDuration);
      const timings = splitTop(s.transitionTimingFunction);
      for (let i = 0; i < durs.length; i++) {
        const ms = parseDurationMs(durs[i]);
        if (ms === null || ms <= 0.1) continue;
        const roundedMs = round(ms);
        if (!DURATION_DOMAIN_OK.has(roundedMs)) {
          issues.add(`transition-duration ${durs[i]} (${roundedMs}ms)`);
        }
        const tf = timings.length ? (timings[i] ?? timings[timings.length - 1]) : null;
        if (tf && !EASING_DOMAIN_OK.has(normEase(tf))) {
          issues.add(`transition-timing-function ${tf}`);
        }
      }
    }

    if (issues.size > 0) {
      out.push({
        gate: "RND-10",
        rule: "render-computed-domain",
        severity: "warn",
        message: `${sel} → ${[...issues].join("；")}（越界计算样式，封闭值域见 tools/lib/value-domain.mjs）`,
        location: `${file} @${size} ${sel}`,
      });
    }
  }
  return out;
}

// ─────────────────────────── RND-11 · 移动端数值截断 / 短按钮折行 / ESM file:// ───────────────────────────
/**
 * 纯函数：含数字/KPI 语义的节点（.metric/.ratio/.kpi* / tabular-nums 或纯数字比例文本）
 * 若同时存在 text-overflow: ellipsis 且 scrollWidth > clientWidth + 1，报出截断风险（warn）。
 * 长文字标题允许有意 ellipsis（design-qa-checklist 要求），故不误报。
 */
export function checkNumericTruncation(items, { file = "-", size = "-" } = {}) {
  const out = [];
  for (const item of items ?? []) {
    if (String(item.textOverflow ?? "").trim().toLowerCase() !== "ellipsis") continue;
    if (!(Number(item.scrollWidth) > Number(item.clientWidth) + 1)) continue;
    const sel = String(item.selector || item.tag || "(element)");
    const cls = String(item.className || "");
    const text = String(item.text || "").trim();
    const hasKpiHint =
      /(?:metric|ratio|kpi|tabular)/i.test(`${sel} ${cls}`) ||
      String(item.fontVariantNumeric || "").includes("tabular-nums");
    const digits = (text.match(/\d/g) || []).length;
    const nonSpace = text.replace(/\s+/g, "").length;
    const cjkChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
    const isNumericDominant =
      digits > 0 &&
      nonSpace > 0 &&
      cjkChars <= 5 &&
      (digits / nonSpace >= 0.35 || /^[\s\d.,+%$¥€£/·:—–-]+(?:\s*[A-Za-z%kKmMbB]{1,4})?$/.test(text));
    if (!hasKpiHint && !isNumericDominant) continue;
    out.push({
      gate: "RND-11",
      rule: "render-numeric-truncation",
      severity: "warn",
      message: `KPI/数字节点 ${sel}（「${text.slice(0, 30)}」）存在 text-overflow: ellipsis 且内容溢出（scrollWidth ${item.scrollWidth} > clientWidth ${item.clientWidth}）→ 关键数字可能被截断为省略号，取消 ellipsis 或放宽列宽并配 tabular-nums`,
      location: `${file} @${size} ${sel}`,
    });
  }
  return out;
}

/**
 * 纯函数：顶栏/工具栏短文本按钮或链接（文本 ≤ 8 字且无换行意图）若渲染内容高度跨越多行
 * （height > lineHeight * 1.8），提示补充 white-space: nowrap; flex-shrink: 0（warn）。
 */
export function checkShortButtonWrap(items, { file = "-", size = "-" } = {}) {
  const out = [];
  for (const btn of items ?? []) {
    const text = String(btn.text || "").trim();
    const len = [...text].length;
    if (len === 0 || len > 8) continue;
    if (btn.hasBr) continue;
    if (String(btn.whiteSpace || "").toLowerCase() === "nowrap") continue;
    if (/column/i.test(String(btn.flexDirection || ""))) continue;
    const lh = Number(btn.lineHeight);
    const h = btn.contentHeight != null ? Number(btn.contentHeight) : Number(btn.height);
    if (!Number.isFinite(lh) || lh <= 0 || !Number.isFinite(h)) continue;
    if (h > lh * 1.8) {
      const sel = String(btn.selector || btn.tag || "button");
      out.push({
        gate: "RND-11",
        rule: "render-button-wrap",
        severity: "warn",
        message: `顶栏/工具栏短按钮 ${sel}（「${text}」）内容高度 ${round(h)}px > 1.8× 行高（${round(lh)}px），疑似被挤压折行 → 补充 white-space: nowrap; flex-shrink: 0`,
        location: `${file} @${size} ${sel}`,
      });
    }
  }
  return out;
}

/**
 * 纯函数：file:// 目标且含 <script type="module"> 时，若渲染元素极少或主内容为空，
 * 补充清晰提示（warn）。
 */
export function checkEsmFileHint({ isFileUrl = false, hasModuleScript = false, elementsChecked = 0, textHead = "" } = {}, { file = "-", size = "-" } = {}) {
  if (!isFileUrl || !hasModuleScript) return [];
  if (Number(elementsChecked) > 12 && String(textHead ?? "").trim().length > 0) return [];
  return [
    {
      gate: "RND-11",
      rule: "render-esm-file-empty",
      severity: "warn",
      message: `file:// 目标含 <script type="module"> 且渲染元素极少或主内容为空（${elementsChecked} 元素）→ ES Module 页面请通过本地 HTTP 服务核对，或预置首屏静态内容`,
      location: `${file} @${size}`,
    },
  ];
}

/** 一张截图 + 一份快照 → 该视口的全部 finding（RND-2/4/5/6/7/8/10/11） */
export function analyzeSnapshot(snapshot = {}, meta = {}) {
  const { width, file = "-", size = "-", colors, minColors = MIN_COLORS, shot, isFileUrl = false, hasModuleScript = false } = meta;
  return [
    ...checkViewport(snapshot, { width, file, size }),
    ...checkOverflow(snapshot.overflow, { width, file, size }),
    ...checkCjk(snapshot.fonts, { file, size }),
    ...checkFirstScreen(snapshot.hidden, { innerHeight: snapshot.innerHeight, file, size }),
    ...checkScreenshot({ colors }, { minColors, file, size, shot }),
    ...checkComputedStyles(snapshot.styles, { file, size }),
    ...checkComputedDomain(snapshot.domainSamples, { file, size }),
    ...checkNumericTruncation(snapshot.truncations, { file, size }),
    ...checkShortButtonWrap(snapshot.wrappedButtons, { file, size }),
    ...checkEsmFileHint({ isFileUrl, hasModuleScript, elementsChecked: snapshot.elementsChecked, textHead: snapshot.textHead }, { file, size }),
  ];
}

// ─────────────────────────── 汇总 / 结论 / 报告 ───────────────────────────
export function summarize(findings = []) {
  const acc = { error: 0, warn: 0, info: 0 };
  for (const f of findings) if (f.severity in acc) acc[f.severity]++;
  return acc;
}

/** 词表只有 verdictOf 一份；这里只负责数数，不负责措辞 */
export function verdictFor(findings = []) {
  return verdictOf(summarize(findings));
}

export function exitCodeFor(findings = []) {
  return summarize(findings).error > 0 ? EXIT.FAIL : EXIT.OK;
}

export function slugOf(target) {
  const raw = String(target ?? "");
  if (/^(?:https?|file|data):/i.test(raw)) {
    try {
      const u = new URL(raw);
      if (u.protocol === "data:") return "data-page";
      if (u.protocol === "file:") {
        const path = fileURLToPath(raw);
        return sanitizeSlug(basename(path, extname(path)));
      }
      return sanitizeSlug(`${u.host}${u.pathname.replace(/\/+$/, "")}`);
    } catch {
      return sanitizeSlug(raw);
    }
  }
  return sanitizeSlug(basename(raw, extname(raw)));
}

function sanitizeSlug(value) {
  const cleaned = String(value)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "");
  return cleaned || "page";
}

export function defaultOutDir(target, env = process.env) {
  const pinned = env?.PI_DESIGN_EVIDENCE || env?.DSH_DESIGN_EVIDENCE;
  const base = pinned?.trim() || join(homedir(), ".pi", "design-evidence");
  return join(base, slugOf(target));
}

export function buildReport({ target, file, generatedAt, minColors = MIN_COLORS, sizes = [], findings = [], hygiene = null, identity = null } = {}) {
  const bySeverity = summarize(findings);
  return {
    tool: "design-render",
    version: REPORT_VERSION,
    target,
    file,
    generatedAt,
    minColors,
    sizes,
    findings,
    bySeverity,
    verdict: verdictOf(bySeverity),
    hygiene,
    identity,
  };
}

export function writeReport(report, outDir) {
  mkdirSync(outDir, { recursive: true });
  const path = join(outDir, "render.json");
  writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  return path;
}

// ─────────────────────────── 浏览器侧快照 ───────────────────────────
// 只采集事实（right / overflowX / scrollWidth / 字体宽度 / 计算样式），不在这里判档。
// 字符串里刻意不用模板字面量，避免与外层模板的占位符冲突。
const PAGE_SNAPSHOT = `(() => {
  const iw = window.innerWidth;
  const ih = window.innerHeight;
  const round = (n) => Math.round(n * 100) / 100;
  const selectorOf = (el) => {
    if (el.id) return "#" + el.id;
    const cls = (el.getAttribute("class") || "").trim().split(/\\s+/).filter(Boolean).slice(0, 2);
    return el.tagName.toLowerCase() + (cls.length ? "." + cls.join(".") : "");
  };
  const all = Array.from(document.querySelectorAll("*"));
  const overflow = [];
  const hidden = [];
  const truncations = [];
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.display === "none") continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;

    if (cs.visibility !== "hidden" && cs.textOverflow === "ellipsis" && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      const txt = String(el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim();
      if (txt) {
        truncations.push({
          selector: selectorOf(el),
          className: String(el.getAttribute("class") || ""),
          text: txt.slice(0, 60),
          textOverflow: cs.textOverflow,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          fontVariantNumeric: cs.fontVariantNumeric,
          childCount: el.children.length,
        });
      }
    }

    if (rect.right > iw + 1) {
      const ancestors = [];
      for (let a = el.parentElement; a; a = a.parentElement) {
        const acs = getComputedStyle(a);
        ancestors.push({
          tag: a.tagName.toLowerCase(),
          selector: selectorOf(a),
          overflowX: acs.overflowX,
          overflowY: acs.overflowY,
          scrollWidth: a.scrollWidth,
          clientWidth: a.clientWidth,
          scrollHeight: a.scrollHeight,
          clientHeight: a.clientHeight,
        });
      }
      overflow.push({
        selector: selectorOf(el),
        tag: el.tagName.toLowerCase(),
        right: round(rect.right),
        width: round(rect.width),
        overflowBy: round(rect.right - iw),
        ancestors,
      });
    }

    const isHidden = cs.opacity === "0" || cs.visibility === "hidden";
    if (!isHidden) continue;
    // visibility:hidden 会继承，只报子树的根，避免同一条缺陷报一屏
    if (cs.visibility === "hidden" && el.parentElement && getComputedStyle(el.parentElement).visibility === "hidden") continue;

    const durations = String(cs.transitionDuration || "0s").split(",").map((v) => parseFloat(v) || 0);
    const props = String(cs.transitionProperty || "all").split(",").map((v) => v.trim());
    const transition = durations.some((d) => d > 0) && props.some((p) => p === "all" || p === "opacity" || p === "transform");
    const animation = Boolean(cs.animationName) && cs.animationName !== "none";
    const cls = String(el.getAttribute("class") || "");
    const marker =
      /(^|\\s)(reveal|revealed|animate|animated|fade|fade-in|is-visible|show)(\\s|$)/.test(cls) ||
      /(^|\\s)data-(animate|reveal|aos|scroll)/.test(el.getAttributeNames().join(" "));
    hidden.push({
      selector: selectorOf(el),
      tag: el.tagName.toLowerCase(),
      reason: cs.opacity === "0" ? "opacity" : "visibility",
      top: round(rect.top),
      bottom: round(rect.bottom),
      opacity: cs.opacity,
      visibility: cs.visibility,
      hasEntrance: Boolean(animation || transition || marker),
    });
  }

  const measure = (family, text) => {
    const span = document.createElement("span");
    span.textContent = text;
    span.style.cssText = "position:absolute;left:-9999px;top:0;font-size:40px;line-height:1;white-space:pre;";
    span.style.fontFamily = family;
    (document.body || document.documentElement).appendChild(span);
    const w = span.getBoundingClientRect().width;
    span.remove();
    return round(w);
  };
  const reference = { cjk: measure("sans-serif", "\\u6696"), latin: measure("sans-serif", "A") };
  const stacks = [];
  const collect = (source) => {
    const el = source === "body" ? document.body : document.querySelector("h1");
    if (!el) return;
    const families = [];
    for (const raw of String(getComputedStyle(el).fontFamily || "").split(",")) {
      const name = raw.trim().replace(/^["']|["']$/g, "");
      if (!name || families.some((f) => f.family === name)) continue;
      families.push({
        family: name,
        cjk: measure(name, "\\u6696"),
        latin: measure(name, "A"),
        check: document.fonts.check('40px "' + name + '"', "\\u6696"),
      });
    }
    stacks.push({ source, families });
  };
  collect("body");
  collect("h1");

  const styles = [];
  const sample = (label, selector) => {
    const el = document.querySelector(selector);
    if (!el) return;
    const cs = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    styles.push({
      selector: label,
      found: selector,
      fontSize: cs.fontSize,
      lineHeight: cs.lineHeight,
      color: cs.color,
      fontFamily: cs.fontFamily,
      borderRadius: cs.borderRadius,
      width: round(rect.width),
      height: round(rect.height),
    });
  };
  sample("body", "body");
  sample("h1", "h1");
  sample(".btn", ".btn");
  sample(".card", ".card");

  const domainSamples = [];
  const seenDomainEls = new Set();
  const seenDomainSig = new Set();
  const domainSelectors = ["body", "h1", "h2", "h3", "p", "button", "a", "input", ".card", '[class*="rounded"]', '[class*="text-"]'];
  for (const sel of domainSelectors) {
    const els = Array.from(document.querySelectorAll(sel)).slice(0, 6);
    for (const el of els) {
      if (seenDomainEls.has(el)) continue;
      seenDomainEls.add(el);
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      const label = selectorOf(el);
      const sig = label + "|" + cs.fontSize + "|" + cs.borderRadius + "|" + cs.transitionDuration + "|" + cs.transitionTimingFunction;
      if (seenDomainSig.has(sig)) continue;
      seenDomainSig.add(sig);
      domainSamples.push({
        selector: label,
        tag: el.tagName.toLowerCase(),
        fontSize: cs.fontSize,
        borderRadius: cs.borderRadius,
        transitionDuration: cs.transitionDuration,
        transitionTimingFunction: cs.transitionTimingFunction,
        transitionProperty: cs.transitionProperty,
        width: round(rect.width),
        height: round(rect.height),
      });
      if (domainSamples.length >= 30) break;
    }
    if (domainSamples.length >= 30) break;
  }

  const TOPBAR_SEL = 'header, nav, [role="banner"], [role="toolbar"], .topbar, .navbar, .header, .toolbar, [class*="topbar"], [class*="toolbar"], [class*="navbar"]';
  const wrappedButtons = [];
  for (const el of document.querySelectorAll('button, a, [role="button"]')) {
    if (!el.closest(TOPBAR_SEL)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const txt = String(el.innerText || el.textContent || "").replace(/\\s+/g, " ").trim();
    if (!txt || Array.from(txt).length > 8) continue;
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const contentHeight = round(Math.max(0, rect.height - padY - borderY));
    const fs = parseFloat(cs.fontSize) || 14;
    const lh = parseFloat(cs.lineHeight) || round(fs * 1.2);
    wrappedButtons.push({
      selector: selectorOf(el),
      tag: el.tagName.toLowerCase(),
      text: txt,
      height: round(rect.height),
      contentHeight,
      lineHeight: round(lh),
      whiteSpace: cs.whiteSpace,
      flexDirection: cs.flexDirection,
      hasBr: /<br\\b/i.test(el.innerHTML),
    });
  }

  const bodyText = String((document.body && document.body.innerText) || "");
  const hasCjk = /[\\u4e00-\\u9fff]/.test(bodyText);
  return {
    innerWidth: iw,
    innerHeight: ih,
    elementsChecked: all.length,
    overflow,
    hidden,
    fonts: { hasCjk, reference, stacks },
    styles,
    domainSamples,
    truncations,
    wrappedButtons,
    title: String(document.title || ""),
    textHead: bodyText.slice(0, 240),
  };
})()`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 等字体就绪再量宽度；rAF 在无头环境偶发不触发，这里用短睡眠代替（不阻塞判定） */
async function settle(session, waitMs = 0) {
  try {
    await session.evaluate("document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true");
  } catch {
    /* 字体 API 缺失不影响后续判定 */
  }
  await sleep(80 + Math.max(0, Number(waitMs) || 0));
}

// ─────────────────────────── 主流程 ───────────────────────────
/**
 * @returns {Promise<{report: object, outDir: string}>}
 */
export async function runRender(options = {}) {
  const target = options.target;
  if (!target) throw new Error("缺少目标");
  if (!findBrowser()) throw new BrowserUnavailableError();

  const sizes = (options.sizes ?? ["desktop", "mobile"]).map((name) => ({ name, ...SIZES[name] }));
  const minColors = options.minColors ?? MIN_COLORS;
  const isUrl = /^(?:https?|file|data):/i.test(String(target));

  let url;
  let file;
  let sourceText = null;
  if (isUrl) {
    url = String(target);
    file = String(target);
  } else {
    const abs = resolve(String(target));
    if (!existsSync(abs)) throw new Error(`文件不存在：${abs}`);
    url = pathToFileURL(abs).href;
    file = String(target);
    sourceText = readFileSync(abs, "utf8");
  }

  const outDir = options.out ? resolve(String(options.out)) : defaultOutDir(target);
  // 不在这里 mkdir：命中假页面时不该留下空截图目录；写图 / 写报告时才建

  const first = sizes[0];
  const session = await launch({ width: first.width, height: first.height, deviceScaleFactor: 1, timeoutMs: options.timeoutMs });
  const sizeResults = [];
  let identityHit = null;
  let hygiene = null;
  try {
    for (const size of sizes) {
      try {
        await session.setViewport({ width: size.width, height: size.height });
      } catch {
        // 视口不对时继续采集：RND-6 会用渲染后的 innerWidth 判伪影，别在这里中断整次核对
      }
      await session.goto(url);
      await settle(session, options.waitMs);
      const snapshot = await session.evaluate(PAGE_SNAPSHOT);
      if (isUrl && sourceText == null) sourceText = await session.evaluate("document.documentElement.outerHTML");

      // 页面身份在截图之前判：假页面截出来的图只会把 RND-1..8 骗成 PASS（T7 实测）
      const identity = pageIdentity(snapshot);
      if (identity.fake) {
        identityHit = identity;
        sizeResults.push({
          name: size.name,
          viewport: { width: size.width, height: size.height },
          shot: null,
          skipped: "page-identity",
          note: "页面身份未通过，未截图",
          identity,
          findings: checkPageIdentity(identity, { file, size: size.name }),
        });
        break;
      }

      const png = await session.screenshot();
      const shot = join(outDir, `${size.name}.png`);
      mkdirSync(outDir, { recursive: true });
      writeFileSync(shot, png);

      let colors = 0;
      let decodeError = null;
      try {
        colors = analyzePng(png).colors;
      } catch (e) {
        decodeError = e;
      }

      const findings = analyzeSnapshot(snapshot, {
        width: size.width,
        file,
        size: size.name,
        colors,
        minColors,
        shot,
        isFileUrl: /^file:/i.test(url),
        hasModuleScript: /<script\b[^>]*\btype\s*=\s*["']?module["']?/i.test(sourceText ?? ""),
      });
      if (decodeError) {
        findings.push({
          gate: "RND-5",
          rule: "render-shot-decode",
          severity: "error",
          message: `截图 PNG 解码失败：${decodeError.message} → 颜色数不可信，按通道故障处理（不是"图是空的"）`,
          location: shot,
        });
      }

      sizeResults.push({
        name: size.name,
        viewport: { width: size.width, height: size.height },
        shot,
        innerWidth: snapshot.innerWidth,
        innerHeight: snapshot.innerHeight,
        colors,
        minColors,
        elements: {
          checked: snapshot.elementsChecked,
          overflow: snapshot.overflow,
          hidden: snapshot.hidden,
        },
        styles: snapshot.styles,
        fonts: snapshot.fonts,
        findings,
      });
    }
  } finally {
    hygiene = await session.close().catch((e) => ({ error: e.message }));
  }

  const staticFindings = identityHit ? [] : renderStaticFindings(extractStyleText(sourceText ?? ""), { file });
  const findings = [...staticFindings, ...sizeResults.flatMap((s) => s.findings)];
  const report = buildReport({
    target: String(target),
    file,
    generatedAt: new Date().toISOString(),
    minColors,
    sizes: sizeResults,
    findings,
    hygiene,
    identity: identityHit,
  });
  return { report, outDir };
}

// ─────────────────────────── 输出 ───────────────────────────
function printUsage() {
  console.log("用法: node scripts/design-render.mjs <file|url> [--size desktop,tablet,mobile] [--out shots] [--json] [--min-colors 8]");
  console.log("  --size desktop,mobile   跑哪些视口（默认 desktop,mobile；tablet=1024×768；mobile=375×812）");
  console.log("  --out <dir>             截图输出目录（默认 ~/.pi/design-evidence/<slug>/，不进 git）");
  console.log("  --json                  额外写 <out>/render.json（每张图带 innerWidth / 颜色数 / 元素清单；命中假页面时只写命中措辞与「无截图」）");
  console.log("  --min-colors <n>        RND-5 颜色数阈值（默认 8，判据是严格大于）");
  console.log("  --allow-skip            无浏览器时退出 0（默认 2）");
  console.log("  --selftest              用 fixtures/ 的六个页面自检 RND-1..11（要浏览器）");
  console.log("规则: " + RULES.map((r) => `${r.gate} ${r.label}`).join(" · "));
  console.log("退出码: 0 无 error / 1 有 error / 2 跳过（SKIP: no browser (RND-0)）");
}

function worstSeverity(list) {
  return list.reduce((acc, f) => (SEVERITY_RANK[f.severity] < SEVERITY_RANK[acc] ? f.severity : acc), "info");
}

function printReport(report, jsonPath) {
  console.log(`design-render · ${report.target}`);
  for (const s of report.sizes) {
    if (s.shot == null) {
      console.log(`· ${s.name} ${s.viewport.width}×${s.viewport.height} · ${s.note ?? "未截图"}`);
      continue;
    }
    console.log(
      `· ${s.name} ${s.viewport.width}×${s.viewport.height} · innerWidth ${s.innerWidth} · ${s.colors} 色 · ${s.elements.checked} 元素 · ${s.shot}`,
    );
  }
  console.log("");
  if (report.identity?.fake) {
    console.log(`· 页面身份未通过（${report.identity.label}）：命中「${report.identity.matched}」 → 未截图，RND-1..8 未运行（对假页面没有意义）`);
  }
  for (const rule of RULES) {
    if (report.identity?.fake && rule.gate !== "RND-9") continue;
    const list = report.findings.filter((f) => f.gate === rule.gate);
    if (!list.length) {
      console.log(`✅ ${rule.gate} ${rule.label}`);
      continue;
    }
    console.log(`${ICON[worstSeverity(list)]} ${rule.gate} ${rule.label}：${list.length} 条`);
    for (const f of list) console.log(`   ${ICON[f.severity]} ${f.location} → ${f.message}`);
  }
  console.log("");
  console.log(`· error ${report.bySeverity.error} / warn ${report.bySeverity.warn} / info ${report.bySeverity.info}`);
  console.log(`verdict: ${report.verdict}`);
  if (jsonPath) console.log(`· JSON: ${jsonPath}`);
}

// ─────────────────────────── 自检（要浏览器） ───────────────────────────
async function selftest(opts = {}) {
  const browser = findBrowser();
  if (!browser) {
    console.log(new BrowserUnavailableError().skipLine);
    return opts.allowSkip ? EXIT.OK : EXIT.SKIP;
  }

  let failed = false;
  let total = 0;
  const check = (cond, name, detail) => {
    total++;
    console.log(`${cond ? "✅" : "❌"} ${name}${cond || !detail ? "" : `\n     ${detail}`}`);
    if (!cond) failed = true;
  };

  console.log(`· browser: ${browser}`);
  const fixturesDir = join(import.meta.dirname ?? fileURLToPath(new URL(".", import.meta.url)), "..", "fixtures");
  const outRoot = mkdtempSync(join(tmpdir(), "design-render-selftest-"));

  const cases = [
    { name: "clip.html", sizes: ["desktop", "mobile"], gates: { "RND-2": "error" }, errors: null, forbid: null },
    { name: "scroll-ok.html", sizes: ["desktop", "mobile"], gates: {}, errors: 0, forbid: "render-overflow-element" },
    { name: "sr-only.html", sizes: ["mobile"], gates: {}, errors: 0, forbid: "render-overflow-element" },
    { name: "comment-broken.html", sizes: ["mobile"], gates: { "RND-1": "error" }, errors: null, forbid: null },
    { name: "fake-cloudflare.html", sizes: ["desktop", "mobile"], fake: "blocked", matched: /blocked/i },
    { name: "fake-moved.html", sizes: ["mobile"], fake: "moved", matched: /moved to a new home/i },
  ];

  try {
    for (const c of cases) {
      const target = join(fixturesDir, c.name);
      console.log(`· case: ${c.name} (${c.sizes.join(", ")})`);
      let result;
      try {
        result = await runRender({ target, sizes: c.sizes, minColors: MIN_COLORS, out: join(outRoot, slugOf(c.name)) });
      } catch (e) {
        check(false, `${c.name} 渲染跑通`, e.message);
        continue;
      }
      const { report } = result;

      if (c.fake) {
        // 假页面：命中就在截图前停，render.json 只留命中措辞与「无截图」
        const caseOut = join(outRoot, slugOf(c.name));
        check(report.verdict.startsWith("BLOCK"), `${c.name}：假页面判 BLOCK（${report.verdict.split(" — ")[0]}）`, report.verdict);
        check(report.sizes.length === 1, `${c.name}：命中即停，不再跑后续视口（实际 ${report.sizes.length} 个）`);
        check(report.sizes[0]?.shot === null, `${c.name}：命中时不写截图（shot=null）`, JSON.stringify(report.sizes[0]));
        check(report.sizes[0]?.note === "页面身份未通过，未截图", `${c.name}：报告写明「无截图」`, report.sizes[0]?.note);
        check(!existsSync(caseOut), `${c.name}：截图目录未被创建`, caseOut);
        const hit = report.findings.find((f) => f.gate === "RND-9" && f.severity === "error");
        check(Boolean(hit) && hit.rule === "render-page-identity-fake", `${c.name}：RND-9 error 检出`, JSON.stringify(report.findings.map((f) => `${f.gate}:${f.severity}`)));
        check(Boolean(hit) && c.matched.test(String(hit.message)), `${c.name}：命中措辞写进 finding`, hit?.message);
        check(report.identity?.kind === c.fake, `${c.name}：身份结论 kind=${c.fake}`, JSON.stringify(report.identity));
        check(report.findings.every((f) => f.gate === "RND-9"), `${c.name}：不把假页面的布局结论混进来`, JSON.stringify(report.findings.map((f) => f.gate)));
        check(exitCodeFor(report.findings) === EXIT.FAIL, `${c.name}：退出码语义 exit 1`, String(exitCodeFor(report.findings)));
        check(report.verdict === verdictOf(report.bySeverity), `${c.name}：verdict 与 verdictOf 一致`, report.verdict);
        check(Boolean(report.hygiene?.pidGone) && Boolean(report.hygiene?.portFree), `${c.name}：关闭后无僵尸进程 / 端口释放`);
        continue;
      }

      for (const size of report.sizes) {
        const expectWidth = SIZES[size.name].width;
        check(size.innerWidth === expectWidth, `${c.name} @${size.name}：innerWidth=${size.innerWidth} === ${expectWidth}`, `实际 ${size.innerWidth}`);
        check(size.colors > MIN_COLORS, `${c.name} @${size.name}：截图非空（${size.colors} 色）`, `colors=${size.colors}`);
        check(size.elements.checked > 0, `${c.name} @${size.name}：元素清单非空（${size.elements.checked} 个）`);
        check(existsSync(size.shot), `${c.name} @${size.name}：截图落盘 ${basename(size.shot)}`, size.shot);
      }

      for (const [gate, severity] of Object.entries(c.gates)) {
        const hit = report.findings.some((f) => f.gate === gate && f.severity === severity);
        check(hit, `${c.name}：${gate} ${severity} 检出`, JSON.stringify(report.findings.map((f) => `${f.gate}:${f.severity}`)));
      }
      if (c.errors != null) {
        const errors = report.bySeverity.error;
        check(errors === c.errors, `${c.name}：error 数 === ${c.errors}（实际 ${errors}）`, report.findings.filter((f) => f.severity === "error").map((f) => f.rule).join(","));
      }
      if (c.forbid) {
        check(!report.findings.some((f) => f.rule === c.forbid), `${c.name}：不出现 ${c.forbid}（合法写法不误报）`);
      }
      check(report.verdict === verdictOf(report.bySeverity), `${c.name}：verdict 与 verdictOf 一致`, report.verdict);
      check(
        ["PASS", "PASS-WITH-WAIVER", "BLOCK"].some((w) => report.verdict.startsWith(w)),
        `${c.name}：verdict 只在三档内（${report.verdict.split(" — ")[0]}）`,
      );
      check(!report.findings.some((f) => f.gate === "RND-9") && report.identity == null, `${c.name}：真实页面不误报 RND-9`);
      check(Boolean(report.hygiene?.pidGone), `${c.name}：关闭后无僵尸进程`);
      check(Boolean(report.hygiene?.portFree), `${c.name}：关闭后端口释放`);
      check(Array.isArray(report.hygiene?.leftovers) && report.hygiene.leftovers.length === 0, `${c.name}：无残留进程`);
    }

    // --json 的落盘契约：<out>/render.json 里每张图都带 innerWidth / 颜色数 / 元素清单
    try {
      const { report, outDir } = await runRender({
        target: join(fixturesDir, "scroll-ok.html"),
        sizes: ["mobile"],
        minColors: MIN_COLORS,
        out: join(outRoot, "json-check"),
      });
      const jsonPath = writeReport(report, outDir);
      const parsed = JSON.parse(readFileSync(jsonPath, "utf8"));
      check(parsed.tool === "design-render", "render.json 带 tool 标识");
      check(parsed.sizes[0]?.innerWidth === 375, "render.json 每张图带 innerWidth", String(parsed.sizes[0]?.innerWidth));
      check(Number.isInteger(parsed.sizes[0]?.colors), "render.json 每张图带颜色数");
      check(Number.isInteger(parsed.sizes[0]?.elements?.checked), "render.json 每张图带元素清单");
      check(typeof parsed.verdict === "string" && parsed.verdict.length > 0, "render.json 带 verdict");
    } catch (e) {
      check(false, "render.json 落盘契约", e.message);
    }

    // 假页面的 render.json 契约：只许写命中措辞与「无截图」，不许把假页面当 PASS 证据
    try {
      const { report, outDir } = await runRender({
        target: join(fixturesDir, "fake-cloudflare.html"),
        sizes: ["mobile"],
        minColors: MIN_COLORS,
        out: join(outRoot, "json-fake"),
      });
      const jsonPath = writeReport(report, outDir);
      const parsed = JSON.parse(readFileSync(jsonPath, "utf8"));
      check(parsed.verdict.startsWith("BLOCK"), "render.json（假页面）：verdict 是 BLOCK", parsed.verdict);
      check(parsed.sizes[0]?.shot === null, "render.json（假页面）：shot 为 null（无截图）");
      check(!("colors" in (parsed.sizes[0] ?? {})) && !("elements" in (parsed.sizes[0] ?? {})), "render.json（假页面）：不写颜色数 / 元素清单当 PASS 证据");
      check(parsed.findings.some((f) => f.gate === "RND-9" && /blocked/i.test(f.message)), "render.json（假页面）：只留命中措辞");
      check(parsed.identity?.kind === "blocked", "render.json（假页面）：带身份结论", JSON.stringify(parsed.identity));
    } catch (e) {
      check(false, "render.json 假页面落盘契约", e.message);
    }
  } finally {
    try {
      rmSync(outRoot, { recursive: true, force: true });
    } catch {
      /* 临时目录清不掉不影响判定 */
    }
  }

  // total 在 check() 里自增，而模板是先求值再调用；+1 才是"含本条"的真实总数
  check(total + 1 >= 25, `自检断言数量不少于 25 条（实际 ${total + 1}）`);
  return failed ? EXIT.FAIL : EXIT.OK;
}

// ─────────────────────────── CLI ───────────────────────────
export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    console.error(`❌ ${e.message}`);
    printUsage();
    return EXIT.FAIL;
  }
  if (opts.help) {
    printUsage();
    return EXIT.OK;
  }
  if (opts.selftest) return selftest(opts);

  try {
    const { report, outDir } = await runRender(opts);
    const jsonPath = opts.json ? writeReport(report, outDir) : null;
    printReport(report, jsonPath);
    return exitCodeFor(report.findings);
  } catch (e) {
    if (e instanceof BrowserUnavailableError) {
      console.log(e.skipLine);
      return opts.allowSkip ? EXIT.OK : EXIT.SKIP;
    }
    console.error(`❌ 渲染核对失败：${e.message}`);
    return EXIT.FAIL;
  }
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ design-render 崩溃：${e.stack ?? e.message}`);
      process.exit(EXIT.FAIL);
    });
}
