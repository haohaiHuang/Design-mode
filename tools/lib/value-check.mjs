/**
 * tools/lib/value-check.mjs — 值域越界扫描：字号 / 圆角 / 时长与曲线
 *
 * 值域的唯一真源是 ./value-domain.mjs（本文件不定义任何"允许值"，只做比对）。
 * 产出三类互不混淆的越界项，位置精确到 `文件:行号`，当前值原样回显——"细节质量差"
 * 因此可数、可比，而不是感觉。
 *
 * 口径（与既有检查器一致，都是为了不误报）：
 *   · var(--x) 逐层解析（上限 4 层）；仍解析不出（链式 var / 无 fallback）→ 不判定
 *   · calc() / clamp() / min() / max() 不展开——表达式算不出确定值，不猜
 *   · 0 时长的 transition/animation 视为"关闭动效"，不进时长判定
 *   · 圆角百分比不判定（50% 胶囊是惯用法，不是档位）；none / full 按枚举关键字接受
 *   · 只扫目标文件自身内容（行号才准）：HTML 的外链样式表请在扫描目录里一并覆盖
 */
import { collectCssVars } from "./types.mjs";
import {
  FONT_SIZES,
  UI_STEPS,
  RADIUS_STEPS,
  RADIUS_PX,
  DURATIONS,
  EASINGS,
  DISPLAY_RATIOS,
  displayLadder,
} from "./value-domain.mjs";

const FONT_OK = new Set(FONT_SIZES);
const RADIUS_OK = new Set(RADIUS_PX);
const DUR_OK = new Set(DURATIONS);
const norm = (v) =>
  String(v)
    .replace(/\s+/g, "")
    .replace(/\d*\.?\d+/g, (n) => String(Number(n))); // 0.70 与 0.7 是同一条曲线
const EASE_OK = new Set(EASINGS.map(norm));

/** 三组越界的机器键 + 展示名 + 允许集文案（文案由值域推导，避免和第二份手写清单漂移） */
export const GROUP_META = [
  {
    key: "font",
    label: "字号",
    allowed: `允许 ${UI_STEPS[0]}–${UI_STEPS.at(-1)} 步长 0.5，或展示阶梯 ${DISPLAY_RATIOS.map((r) => displayLadder(r).join("/")).join("、")}px`,
  },
  { key: "radius", label: "圆角", allowed: `允许 ${RADIUS_STEPS.join(" / ")}` },
  { key: "motion", label: "时长与曲线", allowed: `允许时长 ${DURATIONS.join(" / ")}ms；曲线 ${EASINGS.length} 条` },
];

const SKIP_WORD = /^(inherit|initial|unset|revert|revert-layer|auto|smaller|larger|medium|xx-small|x-small|small|large|x-large|xx-large|xxx-large)$/i;
const EXPR = /(?:^|[^\w-])(calc|clamp|min|max)\(/i;
const TIME = /(\d*\.?\d+)(ms|s)\b/gi;
// 简写里的曲线记号；长备选在前，避免 `ease-out` 被 `ease` 抢先匹配
const EASE_TOKEN = /cubic-bezier\([^)]*\)|steps\([^)]*\)|linear\([^)]*\)|var\(\s*--[a-z0-9-]+[^)]*\)|ease-in-out|ease-out|ease-in|ease|linear|step-start|step-end/gi;
const MOTION_PROPS = new Set([
  "transition",
  "transition-duration",
  "transition-timing-function",
  "animation",
  "animation-duration",
  "animation-timing-function",
]);
const TIMING_FN = /(?:transition|animation)-timing-function\s*:/i;

/** 去掉 `!important`（值判定只看数值） */
const clean = (v) => String(v).trim().replace(/\s*!important\s*$/i, "");

const pxOf = (v) => {
  const m = clean(v).match(/^(-?\d*\.?\d+)px$/i);
  return m ? Number(m[1]) : null;
};
const numOf = (v) => {
  const p = pxOf(v);
  if (p !== null) return p;
  return /^-?\d*\.?\d+$/.test(clean(v)) ? Number(clean(v)) : null;
};

/** 逐层展开 var(--x[, fallback])；解析不出的部分原样保留（调用方据此跳过，不误报） */
function resolveAll(value, vars, depth = 0) {
  if (depth > 4 || !/var\(/i.test(value)) return value;
  const next = value.replace(/var\(\s*--([a-z0-9-]+)\s*(?:,\s*([^)]*))?\)/gi, (m, name, fallback) => {
    const v = vars.get(name.toLowerCase());
    return v !== undefined ? v : fallback !== undefined ? fallback : m;
  });
  return next === value ? value : resolveAll(next, vars, depth + 1);
}

/** 顶层逗号切分（`cubic-bezier(0.16, 1, 0.3, 1)` 里的逗号不算分段） */
function splitTop(value) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/**
 * 某个声明所在规则的块文本（用于判"这条规则到底有没有声明曲线"）。
 *
 * shortcut: 同一行既有 `{` 又有 `}` 的一行式规则不判定（返回 null），
 * 升级：改用 motion.mjs 的 parseCss 规则树（行号映射要另做）。
 */
function blockAt(lines, idx) {
  let start = -1;
  for (let i = idx; i >= 0; i--) {
    if (lines[i].includes("}")) return null;
    if (lines[i].includes("{")) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;
  let end = lines.length - 1;
  for (let i = idx; i < lines.length; i++) {
    if (lines[i].includes("}")) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end + 1).join("\n");
}

const shown = (raw, value) => (raw === value ? value : `${raw} = ${value}`);

/** 标记处于 `@media (... prefers-reduced-motion: reduce)` 块内的行，用于豁免减动效复位声明 */
function reducedMotionLineMask(text) {
  const lines = text.split("\n");
  const mask = new Array(lines.length).fill(false);
  let lineIdx = 0;
  let depth = 0;
  let reducedDepth = -1;
  let header = "";
  let inQuote = null;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\n") {
      if (reducedDepth !== -1) mask[lineIdx] = true;
      lineIdx++;
      header += " ";
      continue;
    }
    if (inQuote) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      continue;
    }
    if (ch === "{") {
      depth++;
      if (reducedDepth === -1 && /@media\b[\s\S]*prefers-reduced-motion\s*:\s*reduce\b/i.test(header)) {
        reducedDepth = depth;
        mask[lineIdx] = true;
      }
      header = "";
      continue;
    }
    if (ch === "}") {
      if (reducedDepth !== -1) mask[lineIdx] = true;
      if (reducedDepth === depth) reducedDepth = -1;
      depth = Math.max(0, depth - 1);
      header = "";
      continue;
    }
    if (ch === ";") {
      header = "";
      continue;
    }
    if (reducedDepth !== -1) mask[lineIdx] = true;
    header += ch;
  }
  return mask;
}

/**
 * @param {{path:string, content:string}[]} files 已去注释、行号保持原样的文件集
 * @returns {{group:"font"|"radius"|"motion", path:string, line:number, value:string}[]}
 */
export function runValueChecks(files) {
  const vars = collectCssVars(files);
  const out = [];

  for (const f of files) {
    const text = f.content;
    const lines = text.split("\n");
    const add = (group, line, value) => out.push({ group, path: f.path, line, value });

    // ---- 字号（含单行多声明与 font 简写）----
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!/font(?:-size)?\s*:/i.test(line)) continue;
      for (const m of line.matchAll(/(?:^|[;{\s"'`])(font-size|font)\s*:\s*([^;}"'\n]+)/gi)) {
        const prop = m[1].toLowerCase();
        const raw = clean(m[2]);
        const value = resolveAll(raw, vars);
        if (/var\(/i.test(value) || EXPR.test(value)) continue;
        if (prop === "font-size") {
          if (SKIP_WORD.test(value)) continue;
          const n = pxOf(value);
          if (n !== null && FONT_OK.has(n)) continue;
          add("font", i + 1, shown(raw, value));
        } else {
          if (/^(inherit|initial|unset|revert|revert-layer|caption|icon|menu|message-box|small-caption|status-bar)$/i.test(value)) continue;
          const noLh = value.replace(/\/\s*[^\s,]+/g, "");
          const sizeToken = noLh.match(/(?:^|\s)(\d*\.?\d+(?:px|rem|em|pt|vw|vh|%))(?=\s|$)/i)?.[1];
          if (!sizeToken) continue;
          const n = pxOf(sizeToken);
          if (n !== null && FONT_OK.has(n)) continue;
          add("font", i + 1, shown(raw, sizeToken));
        }
      }
    }

    // ---- 圆角（含单行多声明）----
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!/radius\s*:/i.test(line)) continue;
      for (const m of line.matchAll(/(?:^|[;{\s"'`])(?:border-radius|border-(?:top|bottom)-(?:left|right)-radius)\s*:\s*([^;}"'\n]+)/gi)) {
        const raw = clean(m[1]);
        const value = resolveAll(raw, vars);
        if (/var\(/i.test(value) || EXPR.test(value) || SKIP_WORD.test(value)) continue;
        const bad = value
          .split("/")
          .flatMap((s) => s.trim().split(/\s+/))
          .filter(Boolean)
          .find((t) => {
            const bare = t.toLowerCase();
            if (bare === "none" || bare === "full" || bare.endsWith("%")) return false;
            const n = numOf(bare);
            if (n === null) return true; // 非数值又非关键字（em/rem/ellipse…）：不在枚举上
            return !RADIUS_OK.has(n);
          });
        if (bad !== undefined) add("radius", i + 1, shown(raw, value));
      }
    }

    // ---- 时长与曲线 ----
    const reducedLines = reducedMotionLineMask(text);
    for (let i = 0; i < lines.length; i++) {
      if (reducedLines[i]) continue; // 无障碍减动效块内声明合法豁免
      if (!/transition|animation/i.test(lines[i])) continue;
      for (const m of lines[i].matchAll(/(?:^|[;{\s])([a-z-]+)\s*:\s*([^;}"'\n]+)/gi)) {
        const prop = m[1].toLowerCase();
        if (!MOTION_PROPS.has(prop)) continue;
        const raw = clean(m[2]);
        const value = resolveAll(raw, vars);
        if (/var\(/i.test(value) || EXPR.test(value) || /^(none|inherit|initial|unset|revert)\b/i.test(value)) continue;

        const shorthand = prop === "transition" || prop === "animation";
        let positive = false; // 有过 >0.1ms 的时长才算"真的在动"
        let sawEase = false;

        for (const seg of splitTop(value)) {
          const times = [...seg.matchAll(TIME)];
          const durTokens = shorthand ? times.slice(0, 1) : times; // 简写段内首个 <time> 是时长，其后是 delay
          for (const t of durTokens) {
            const ms = t[2].toLowerCase() === "s" ? Number(t[1]) * 1000 : Number(t[1]);
            if (ms <= 0.1) continue; // 0ms 与 <=0.1ms 减动效复位（如 0.01ms !important）合法豁免
            positive = true;
            if (!DUR_OK.has(ms)) add("motion", i + 1, `${ms}ms`);
          }
          if (prop.endsWith("timing-function")) {
            sawEase = true;
            if (!EASE_OK.has(norm(seg))) add("motion", i + 1, seg);
          } else if (shorthand) {
            for (const e of seg.matchAll(EASE_TOKEN)) {
              sawEase = true;
              if (!EASE_OK.has(norm(e[0]))) add("motion", i + 1, e[0]);
            }
          }
        }

        // 留了浏览器默认曲线：有动效、本条没写曲线、整条规则也没写 → 记一条
        if (!positive || sawEase) continue;
        const block = blockAt(lines, i);
        if (!block || TIMING_FN.test(block)) continue;
        add("motion", i + 1, "未声明曲线 → 浏览器默认 ease");
      }
    }
  }

  return out;
}
