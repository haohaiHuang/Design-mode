#!/usr/bin/env node
/**
 * tools/lib/design-tokens.mjs — design_tokens 工具核心：从 tokens/<bucket>.css 取精简契约（零依赖）
 *
 * 为什么需要它：assets/ 是不进上下文的资产（SPEC 原则 6），但环节 2 又必须拿到具体数值。
 * 让模型"直接读 CSS"会把整份文件塞进上下文；这里只输出签名 + 变量 + 3 个组件，
 * 单桶 ≤120 行（TOK-8），既够填约束集，又不烧预算。
 *
 * 双端同源：pi extension 与 DSH 插件都 import 本文件的 renderDesignTokens（薄壳只做参数映射）。
 * 因此这里不许依赖别的检查器模块，解析逻辑自成一份；
 * 与 tools/lib/tokens.mjs 的一致性由 checks/design-tokens.test.mjs 交叉核对。
 *
 * 用法：
 *   node tools/tokens.mjs <bucket> [--parts color,type,space,shape,motion,components]
 *   DESIGN_ASSETS_DIR=/path/to/design-mode/assets node tools/tokens.mjs minimal
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseColor, relativeLuminance, wcagContrast } from "./contrast.mjs";
import { applyDerivation, domainJson } from "./value-domain.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

/**
 * 5 份桶契约固定顺序：未知桶报错时按这个顺序列出，便于和 assets / signature.json 对齐。
 * 其中只有 4 个是**可路由的风格桶**（路由清单在 registry.json，dataviz 是附加配色层）。
 */
export const BUCKETS = ["minimal", "darktech", "editorial", "warmpaper", "dataviz"];

/** 取用分组（SPEC §6.2 的 color/type/space/components + shape/motion 两个补齐组） */
export const PARTS = ["color", "type", "space", "shape", "motion", "components"];

/** 输出格式：contract（默认 37 变量 + .ds-*）/ css / tailwind-v4 / tailwind-v3 / shadcn */
export const FORMATS = ["contract", "css", "tailwind-v4", "tailwind-v3", "shadcn"];

/** 表现力语气：balanced（默认克制基线）| expressive（playful/atmospheric 合法边界内的柔和低彩度扩展） */
export const TONES = ["balanced", "expressive"];

/** 37 个必填变量：33 契约必填（SPEC §6.1）+ 4 个留白档落地变量（O1 §3.3） */
export const REQUIRED_VARS = [
  "--bg", "--surface", "--surface-2", "--border",
  "--fg", "--muted", "--accent", "--accent-fg",
  "--font-display", "--font-body", "--font-mono",
  "--step-1", "--step-2", "--step-3", "--step-4", "--step-5", "--step-6",
  "--space-1", "--space-2", "--space-3", "--space-4", "--space-5", "--space-6", "--space-7", "--space-8",
  "--radius-sm", "--radius-md", "--radius-lg", "--shadow-1", "--shadow-2",
  "--dur-fast", "--dur-base", "--ease-out",
  "--section-gap", "--page-gutter", "--page-max", "--measure",
];

const GROUPS = {
  color: ["--bg", "--surface", "--surface-2", "--border", "--fg", "--muted", "--accent", "--accent-fg"],
  type: [
    "--font-display", "--font-body", "--font-mono",
    "--step-1", "--step-2", "--step-3", "--step-4", "--step-5", "--step-6",
  ],
  space: [
    "--space-1", "--space-2", "--space-3", "--space-4", "--space-5", "--space-6", "--space-7", "--space-8",
    "--section-gap", "--page-gutter", "--page-max", "--measure",
  ],
  shape: ["--radius-sm", "--radius-md", "--radius-lg", "--shadow-1", "--shadow-2"],
  motion: ["--dur-fast", "--dur-base", "--ease-out"],
};

/** 桶契约目录：环境变量优先，其次本仓相对路径（开发态/独立分发），最后运行时全局安装副本 */
export function findAssetsDir() {
  const candidates = [
    process.env.DESIGN_ASSETS_DIR,
    join(HERE, "../../skills/design-mode/assets"),
    join(homedir(), ".agents/skills/design-mode/assets"),
    join(homedir(), ".pi/agent/skills/design-mode/assets"),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (existsSync(join(dir, "tokens"))) return dir;
  }
  throw new Error(
    `找不到桶契约目录（已查找：${candidates.join(" / ")}）。先装 design-mode skill（assets 随 skill 分发），或用 DESIGN_ASSETS_DIR 指定 assets 目录。`,
  );
}

/** 解析 tokens/<bucket>.css 的头注释 + 变量 + .ds-* 组件 */
export function parseTokensCss(css) {
  const header = css.match(/\/\*([\s\S]*?)\*\//)?.[1] ?? "";
  // 注释替换成等长空格，行号/结构不变（与 tools/lib/tokens.mjs 同一手法）
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));

  const vars = new Map();
  for (const m of clean.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const name = m[1].toLowerCase();
    if (!vars.has(name)) vars.set(name, m[2].trim());
  }
  // 字号/圆角/时长/曲线由推导参数算出（桶只声明 --pick-*，不写死值）
  applyDerivation(vars);

  const components = [];
  for (const m of clean.matchAll(/\.(ds-[a-z0-9-]+)\s*\{([^}]*)\}/gi)) {
    components.push({ selector: `.${m[1]}`, body: m[2].trim() });
  }

  const source = (header.match(/source:\s*([^*\n]+)/i)?.[1] ?? "")
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    bucket: header.match(/bucket:\s*([a-z0-9-]+)/i)?.[1],
    // 签名允许自带 `·`（SPEC §6.1 示例如此），只在下一个字段处收尾
    signature: header.match(/signature:\s*([\s\S]+?)(?=\s*·\s*(?:bucket|source)\s*:|$)/i)?.[1]?.trim(),
    source,
    vars,
    components,
  };
}

function loadSignature(assetsDir) {
  const p = join(assetsDir, "signature.json");
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

/** registry 的桶中文名（附加配色层同样有名字；拿不到就退回英文桶名，不因此报错） */
function bucketLabel(bucket) {
  const candidates = [join(HERE, "../data/registry.json")]; // tools/lib 与 tools/data 同级
  for (const p of candidates) {
    try {
      const reg = JSON.parse(readFileSync(p, "utf8"));
      const desc = reg.buckets?.[bucket] ?? reg.paletteLayers?.[bucket]?.desc;
      if (desc) return String(desc).split(/[：:]/)[0];
    } catch {
      /* 换下一个候选 */
    }
  }
  return bucket;
}

function renderComponents(components) {
  return components
    .map((c) => {
      const body = c.body
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `  ${l}`)
        .join("\n");
      return `${c.selector} {\n${body}\n}`;
    })
    .join("\n\n");
}

/** 为前端产品补全语义色、焦点环、遮罩与层级变量（自动适配亮/暗底） */
export function semanticTokensFor(vars) {
  const bg = parseColor(vars.get("--bg") ?? "");
  const isDark = bg ? relativeLuminance(bg) < 0.35 : false;
  const accent = parseColor(vars.get("--accent") ?? "") ?? { r: 0, g: 111, b: 230 };
  const focusRing = `rgba(${accent.r}, ${accent.g}, ${accent.b}, ${isDark ? 0.45 : 0.32})`;
  const accentSubtle = `rgba(${accent.r}, ${accent.g}, ${accent.b}, ${isDark ? 0.16 : 0.1})`;

  const entries = isDark
    ? [
        ["--accent-subtle", accentSubtle],
        ["--success", "#22C55E"],
        ["--success-subtle", "rgba(34, 197, 94, 0.14)"],
        ["--success-fg", "#86EFAC"],
        ["--warning", "#F59E0B"],
        ["--warning-subtle", "rgba(245, 158, 11, 0.14)"],
        ["--warning-fg", "#FCD34D"],
        ["--danger", "#EF4444"],
        ["--danger-subtle", "rgba(239, 68, 68, 0.14)"],
        ["--danger-fg", "#FCA5A5"],
        ["--info", "#38BDF8"],
        ["--info-subtle", "rgba(56, 189, 248, 0.14)"],
        ["--info-fg", "#7DD3FC"],
        ["--focus-ring", focusRing],
        ["--scrim", "rgba(0, 0, 0, 0.64)"],
      ]
    : [
        ["--accent-subtle", accentSubtle],
        ["--success", "#15803D"],
        ["--success-subtle", "#DCFCE7"],
        ["--success-fg", "#14532D"],
        ["--warning", "#B45309"],
        ["--warning-subtle", "#FEF3C7"],
        ["--warning-fg", "#78350F"],
        ["--danger", "#B91C1C"],
        ["--danger-subtle", "#FEE2E2"],
        ["--danger-fg", "#7F1D1D"],
        ["--info", "#0369A1"],
        ["--info-subtle", "#E0F2FE"],
        ["--info-fg", "#0C4A6E"],
        ["--focus-ring", focusRing],
        ["--scrim", "rgba(15, 23, 42, 0.45)"],
      ];

  return [
    ...entries,
    ["--z-sticky", "20"],
    ["--z-drawer", "40"],
    ["--z-modal", "50"],
    ["--z-toast", "60"],
  ];
}

/**
 * 表现力语气扩展（依据 references/genre-exemptions.md 中 playful / atmospheric 合法边界）：
 *   · --shadow-expressive: 低彩度柔和投影（亮底 ≤0.16 / 暗底 ≤0.24）
 *   · --bg-bloom: 受控背景径向光晕（静态、仅用于背景，严禁用于文字渐变或玻璃拟态）
 *   · --hover-lift: 微交互上浮位移提示（配合封闭值域 --dur-fast / --ease-out）
 */
export function expressiveTokensFor(vars) {
  const bg = parseColor(vars.get("--bg") ?? "");
  const isDark = bg ? relativeLuminance(bg) < 0.35 : false;
  const accent = parseColor(vars.get("--accent") ?? "") ?? { r: 0, g: 111, b: 230 };
  const shadowAlpha = isDark ? 0.24 : 0.16;
  const bloomAlpha = isDark ? 0.14 : 0.08;
  const durFast = vars.get("--dur-fast") ?? "120ms";
  const easeOut = vars.get("--ease-out") ?? "cubic-bezier(0.16, 1, 0.3, 1)";

  return {
    entries: [
      ["--shadow-expressive", `0 8px 24px -10px rgba(${accent.r}, ${accent.g}, ${accent.b}, ${shadowAlpha})`],
      ["--bg-bloom", `radial-gradient(60% 45% at 50% 0%, rgba(${accent.r}, ${accent.g}, ${accent.b}, ${bloomAlpha}), transparent 70%)`],
      ["--hover-lift", "translateY(-2px)"],
    ],
    note: `表现力边界（expressive · playful/atmospheric）：悬停微交互用 transform: var(--hover-lift) + transition: transform ${durFast} ${easeOut}（封闭值域）；--bg-bloom 仅用于静态背景，严禁用于文字渐变或玻璃拟态。`,
  };
}

/** 注入品牌主色并自动推算安全前景色与 WCAG 对比度 */
export function applyBrandAccent(vars, accentInput) {
  const rgb = parseColor(String(accentInput ?? "").trim());
  if (!rgb) {
    throw new Error(`非法品牌色值：${accentInput}（支持 #RGB / #RRGGBB / rgb() / hsl() / oklch()）`);
  }
  const toHex = ({ r, g, b }) =>
    "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
  const hex = toHex(rgb);
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 10, g: 10, b: 11 };
  const cw = wcagContrast(white, rgb);
  const cb = wcagContrast(black, rgb);
  const accentFg = cw >= cb ? "#FFFFFF" : "#0A0A0B";
  const fgRatio = Math.max(cw, cb);

  vars.set("--accent", hex);
  vars.set("--accent-fg", accentFg);

  const bgRgb = parseColor(vars.get("--bg") ?? "");
  const bgRatio = bgRgb ? wcagContrast(rgb, bgRgb) : null;
  const warnings = [];
  if (bgRatio !== null && bgRatio < 3) {
    warnings.push(`accent/bg 对比度 ${bgRatio.toFixed(2)} < 3.0（用作边框/图标/按钮底可能偏弱）`);
  }
  if (fgRatio < 4.5) {
    warnings.push(`accent-fg/accent 对比度 ${fgRatio.toFixed(2)} < 4.5（建议微调明度）`);
  }
  return { hex, accentFg, fgRatio, bgRatio, warnings };
}

function renderAdapterOutput(name, contract, semanticEntries, format, accentInfo, tone = "balanced", expressiveInfo = null) {
  const v = contract.vars;
  const expEntries = tone === "expressive" && expressiveInfo ? expressiveInfo.entries : [];
  const expMap = Object.fromEntries(expEntries);
  const allEntries = [...v.entries(), ...semanticEntries, ...expEntries];
  const toneTag = tone === "expressive" ? " · tone: expressive" : "";
  const headerNote = `/* design-mode · bucket: ${name} · format: ${format}${toneTag}${accentInfo ? ` · accent: ${accentInfo.hex}` : ""} */`;
  const lines = [`## design_tokens · ${name}（format: ${format}${toneTag}）`, ""];
  if (accentInfo) {
    const bgStr = accentInfo.bgRatio != null ? ` · accent/bg ${accentInfo.bgRatio.toFixed(2)}:1` : "";
    lines.push(`品牌主色注入: ${accentInfo.hex}（自动配 --accent-fg ${accentInfo.accentFg} · 对比度 ${accentInfo.fgRatio.toFixed(2)}:1${bgStr}）`);
    for (const w of accentInfo.warnings) lines.push(`⚠️ ${w}`);
    lines.push("");
  }
  if (tone === "expressive" && expressiveInfo) {
    lines.push(expressiveInfo.note, "");
  }

  if (format === "css") {
    lines.push("```css", headerNote, ":root {");
    for (const [k, val] of allEntries) {
      if (k.startsWith("--pick-")) continue;
      lines.push(`  ${k}: ${val};`);
    }
    lines.push("}", "```");
    return lines.join("\n");
  }

  if (format === "tailwind-v4") {
    const sem = Object.fromEntries(semanticEntries);
    lines.push("```css", headerNote, "@theme {");
    for (const k of ["--bg", "--surface", "--surface-2", "--border", "--fg", "--muted", "--accent", "--accent-fg"]) {
      lines.push(`  --color-${k.slice(2)}: ${v.get(k)};`);
    }
    for (const [k, val] of semanticEntries) {
      if (k.startsWith("--z-") || k === "--focus-ring") continue;
      lines.push(`  --color-${k.slice(2)}: ${val};`);
    }
    lines.push(`  --font-display: ${v.get("--font-display")};`);
    lines.push(`  --font-sans: ${v.get("--font-body")};`);
    lines.push(`  --font-mono: ${v.get("--font-mono")};`);
    for (let i = 1; i <= 6; i++) lines.push(`  --text-step-${i}: ${v.get(`--step-${i}`)};`);
    lines.push(`  --spacing-section: ${v.get("--section-gap")};`);
    lines.push(`  --spacing-gutter: ${v.get("--page-gutter")};`);
    lines.push(`  --container-page: ${v.get("--page-max")};`);
    lines.push(`  --container-measure: ${v.get("--measure")};`);
    for (const r of ["sm", "md", "lg"]) lines.push(`  --radius-${r}: ${v.get(`--radius-${r}`)};`);
    lines.push(`  --shadow-1: ${v.get("--shadow-1")};`);
    lines.push(`  --shadow-2: ${v.get("--shadow-2")};`);
    if (expMap["--shadow-expressive"]) lines.push(`  --shadow-expressive: ${expMap["--shadow-expressive"]};`);
    lines.push(`  --ease-out: ${v.get("--ease-out")};`);
    lines.push(`  --default-transition-duration: ${v.get("--dur-fast")};`);
    lines.push(`  --duration-base: ${v.get("--dur-base")};`);
    lines.push("}", "");
    lines.push(":root {");
    lines.push(`  --focus-ring: ${sem["--focus-ring"]};`);
    lines.push(`  --z-sticky: ${sem["--z-sticky"]};`);
    lines.push(`  --z-drawer: ${sem["--z-drawer"]};`);
    lines.push(`  --z-modal: ${sem["--z-modal"]};`);
    lines.push(`  --z-toast: ${sem["--z-toast"]};`);
    if (expMap["--bg-bloom"]) lines.push(`  --bg-bloom: ${expMap["--bg-bloom"]};`);
    if (expMap["--hover-lift"]) lines.push(`  --hover-lift: ${expMap["--hover-lift"]};`);
    lines.push("}", "```");
    return lines.join("\n");
  }

  if (format === "tailwind-v3") {
    const config = {
      theme: {
        extend: {
          colors: {
            bg: v.get("--bg"),
            surface: v.get("--surface"),
            "surface-2": v.get("--surface-2"),
            border: v.get("--border"),
            fg: v.get("--fg"),
            muted: v.get("--muted"),
            accent: { DEFAULT: v.get("--accent"), foreground: v.get("--accent-fg") },
            ...Object.fromEntries(
              semanticEntries
                .filter(([k]) => !k.startsWith("--z-") && k !== "--focus-ring" && k !== "--scrim")
                .map(([k, val]) => [k.slice(2), val]),
            ),
          },
          fontFamily: {
            display: v.get("--font-display").split(",").map((s) => s.trim().replace(/^"|"$/g, "")),
            sans: v.get("--font-body").split(",").map((s) => s.trim().replace(/^"|"$/g, "")),
            mono: v.get("--font-mono").split(",").map((s) => s.trim().replace(/^"|"$/g, "")),
          },
          fontSize: Object.fromEntries([...Array(6)].map((_, i) => [`step-${i + 1}`, v.get(`--step-${i + 1}`)])),
          borderRadius: { sm: v.get("--radius-sm"), md: v.get("--radius-md"), lg: v.get("--radius-lg") },
          transitionDuration: { fast: v.get("--dur-fast"), base: v.get("--dur-base") },
          transitionTimingFunction: { "ds-out": v.get("--ease-out") },
          ...(tone === "expressive" && expressiveInfo
            ? {
                boxShadow: { expressive: expMap["--shadow-expressive"] },
                backgroundImage: { bloom: expMap["--bg-bloom"] },
                translate: { "hover-lift": "-2px" },
              }
            : {}),
        },
      },
    };
    lines.push("```js", headerNote, `export default ${JSON.stringify(config, null, 2)};`, "```");
    if (tone === "expressive" && expEntries.length) {
      lines.push("", "```css", ":root {");
      for (const [k, val] of expEntries) lines.push(`  ${k}: ${val};`);
      lines.push("}", "```");
    }
    return lines.join("\n");
  }

  // shadcn
  const sem = Object.fromEntries(semanticEntries);
  lines.push("```css", headerNote, ":root {");
  lines.push(`  --background: ${v.get("--bg")};`);
  lines.push(`  --foreground: ${v.get("--fg")};`);
  lines.push(`  --card: ${v.get("--surface")};`);
  lines.push(`  --card-foreground: ${v.get("--fg")};`);
  lines.push(`  --popover: ${v.get("--surface-2")};`);
  lines.push(`  --popover-foreground: ${v.get("--fg")};`);
  lines.push(`  --primary: ${v.get("--accent")};`);
  lines.push(`  --primary-foreground: ${v.get("--accent-fg")};`);
  lines.push(`  --secondary: ${v.get("--surface-2")};`);
  lines.push(`  --secondary-foreground: ${v.get("--fg")};`);
  lines.push(`  --muted: ${v.get("--surface")};`);
  lines.push(`  --muted-foreground: ${v.get("--muted")};`);
  lines.push(`  --accent: ${sem["--accent-subtle"]};`);
  lines.push(`  --accent-foreground: ${v.get("--fg")};`);
  lines.push(`  --destructive: ${sem["--danger"]};`);
  lines.push(`  --destructive-foreground: #FFFFFF;`);
  lines.push(`  --border: ${v.get("--border")};`);
  lines.push(`  --input: ${v.get("--border")};`);
  lines.push(`  --ring: ${v.get("--accent")};`);
  lines.push(`  --radius: ${v.get("--radius-md")};`);
  lines.push(`  --font-display: ${v.get("--font-display")};`);
  lines.push(`  --font-sans: ${v.get("--font-body")};`);
  lines.push(`  --font-mono: ${v.get("--font-mono")};`);
  lines.push(`  --radius-sm: ${v.get("--radius-sm")};`);
  lines.push(`  --radius-md: ${v.get("--radius-md")};`);
  lines.push(`  --radius-lg: ${v.get("--radius-lg")};`);
  lines.push(`  --focus-ring: ${sem["--focus-ring"]};`);
  lines.push(`  --z-sticky: ${sem["--z-sticky"]};`);
  lines.push(`  --z-drawer: ${sem["--z-drawer"]};`);
  lines.push(`  --z-modal: ${sem["--z-modal"]};`);
  lines.push(`  --z-toast: ${sem["--z-toast"]};`);
  for (const [k, val] of expEntries) lines.push(`  ${k}: ${val};`);
  lines.push("}", "```");
  return lines.join("\n");
}

/**
 * 取一个桶的精简契约（默认 ≤120 行）。
 * @param {string} bucket 桶名（大小写不敏感）
 * @param {{parts?: string[], format?: string, accent?: string, semantic?: boolean, tone?: string}} [opts]
 */
export function renderDesignTokens(bucket, opts = {}) {
  const name = String(bucket ?? "").trim().toLowerCase();
  if (!BUCKETS.includes(name)) {
    throw new Error(`未知桶：${bucket}。可选 ${BUCKETS.length} 个：${BUCKETS.join(", ")}（用 design_tokens <bucket> 取契约）`);
  }

  const format = String(opts.format ?? "contract").trim().toLowerCase();
  if (!FORMATS.includes(format)) {
    throw new Error(`未知格式：${opts.format}。可选：${FORMATS.join(", ")}`);
  }

  const tone = String(opts.tone ?? "balanced").trim().toLowerCase();
  if (!TONES.includes(tone)) {
    throw new Error(`未知语气：${opts.tone}。可选：${TONES.join(", ")}`);
  }

  const parts = opts.parts === undefined ? [...PARTS] : opts.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    throw new Error(`parts 不能为空。可选：${PARTS.join(", ")}`);
  }
  const bad = parts.filter((p) => !PARTS.includes(p));
  if (bad.length) {
    throw new Error(`未知分组：${bad.join(", ")}。可选：${PARTS.join(", ")}`);
  }

  const assetsDir = findAssetsDir();
  const file = join(assetsDir, "tokens", `${name}.css`);
  if (!existsSync(file)) {
    throw new Error(`桶 ${name} 的契约文件不存在：${file}（先补 assets/tokens/${name}.css）`);
  }
  const contract = parseTokensCss(readFileSync(file, "utf8"));
  const accentInfo = opts.accent ? applyBrandAccent(contract.vars, opts.accent) : null;
  const semanticEntries = opts.semantic || format !== "contract" ? semanticTokensFor(contract.vars) : [];
  const expressiveInfo = tone === "expressive" ? expressiveTokensFor(contract.vars) : null;

  if (format !== "contract") {
    return renderAdapterOutput(name, contract, semanticEntries, format, accentInfo, tone, expressiveInfo);
  }

  const signature = loadSignature(assetsDir);
  const meta = signature?.buckets?.[name];
  const tierNote = signature?.tierNotes?.[meta?.whitespace?.tier] ?? "";

  const lines = [];
  lines.push(`## design_tokens · ${name}（${bucketLabel(name)}）`, "");
  lines.push(`签名  ${contract.signature ?? "（头注释缺 signature）"}`);
  lines.push(`来源  ${contract.source.join(", ") || "（头注释缺 source）"}`, "");
  if (accentInfo) {
    const bgStr = accentInfo.bgRatio != null ? ` · accent/bg ${accentInfo.bgRatio.toFixed(2)}:1` : "";
    lines.push(`品牌主色  ${accentInfo.hex}（--accent-fg ${accentInfo.accentFg} · ${accentInfo.fgRatio.toFixed(2)}:1${bgStr}）`);
    for (const w of accentInfo.warnings) lines.push(`⚠️ ${w}`);
    lines.push("");
  }

  lines.push("四要素");
  if (meta) {
    const fp = meta.fontPair;
    const pal = meta.palette;
    const ws = meta.whitespace;
    const accentShow = accentInfo ? accentInfo.hex : pal.accent;
    lines.push(`· 字体对: display "${fp.display}" / body "${fp.body}" / mono "${fp.mono}"`);
    const area = pal.accentArea ? `（面积 ${pal.accentArea}）` : "";
    lines.push(`· 色派: ${pal.mode} · paper ${pal.paper} · ink ${pal.ink} · accent ${accentShow}${area} · ${pal.note}`);
    lines.push(
      `· 留白档: ${ws.tier} 档${tierNote ? `（${tierNote}）` : ""} · section-gap ${ws.sectionGap} · gutter ${ws.gutter} · 版心 ${ws.pageMax} · 行长 ${ws.measure}`.replace("） · ", "）· "),
    );
    lines.push(`· 标志手法: ${meta.signatureMove}`);
    if (meta.feature) lines.push(`可测特征: ${meta.feature.id} —— ${meta.feature.rule}`);
  } else {
    lines.push(`· 标志手法: ${contract.signature ?? "（缺 signature）"}`);
    lines.push("（signature.json 缺失：四要素只剩签名，装齐 assets 后再取）");
  }
  lines.push("");

  const selected = [];
  for (const part of PARTS) {
    if (part === "components" || !parts.includes(part)) continue;
    for (const v of GROUPS[part]) if (contract.vars.has(v)) selected.push([v, contract.vars.get(v)]);
  }

  if (selected.length) {
    lines.push(`:root 变量（${selected.length + semanticEntries.length} 个）`, "");
    let lastPart = null;
    for (const part of PARTS) {
      if (part === "components" || !parts.includes(part)) continue;
      const rows = GROUPS[part].filter((v) => contract.vars.has(v));
      if (!rows.length) continue;
      if (lastPart) lines.push("");
      lastPart = part;
      for (const v of rows) lines.push(`${v}: ${contract.vars.get(v)};`);
    }
    if (semanticEntries.length) {
      lines.push("", "/* 语义与层级变量 */");
      for (const [k, val] of semanticEntries) lines.push(`${k}: ${val};`);
    }
    lines.push("");
  }

  if (parts.includes("components")) {
    lines.push("组件（只引用上方变量，复制即用）", "");
    lines.push(renderComponents(contract.components));
  }

  if (expressiveInfo) {
    lines.push("", expressiveInfo.note);
  }

  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines.join("\n");
}

// ---------- CLI ----------
const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (invokedDirectly) {
  const args = process.argv.slice(2);
  let bucket = null;
  let parts;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--help" || a === "-h") {
      console.log(
        "用法: node tools/tokens.mjs <bucket> [--parts color,type,space,shape,motion,components]\n" +
          `桶: ${BUCKETS.join(", ")}\n` +
          "环境变量: DESIGN_ASSETS_DIR=<design-mode/assets 目录>",
      );
      process.exit(0);
    }
    if (a === "--parts") {
      parts = String(args[++i] ?? "")
        .split(/[,，\s]+/)
        .filter(Boolean);
      continue;
    }
    if (a.startsWith("--parts=")) {
      parts = a.slice("--parts=".length).split(/[,，\s]+/).filter(Boolean);
      continue;
    }
    if (a.startsWith("-")) {
      console.error(`未知参数：${a}。用 --help 看用法`);
      process.exit(1);
    }
    if (bucket) {
      console.error(`只接受一个桶名（已给 ${bucket} 与 ${a}）`);
      process.exit(1);
    }
    bucket = a;
  }
  if (!bucket) {
    console.error(`缺桶名。可选 ${BUCKETS.length} 个：${BUCKETS.join(", ")}`);
    process.exit(1);
  }
  try {
    console.log(renderDesignTokens(bucket, parts ? { parts } : {}));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
