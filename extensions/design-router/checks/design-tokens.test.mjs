/**
 * checks/design-tokens.test.mjs — TOK-8：单桶取用预算 + signature.json 一致性（零依赖）
 *
 * 覆盖 SPEC §6.2 / PLAN T2 的三条验收：
 *   1. `design_tokens <bucket>` 输出 ≤120 行，含签名 + 变量 + 3 组件（5 份桶契约全跑）
 *   2. `assets/signature.json` 的 5 份四要素与 CSS 真值一致（两张表不许各说各话）
 *   3. 未知桶报错并列出 5 个可选项；未知 --parts 同样列出合法值（反例，防静默）
 *
 * 为什么要有交叉核对：signature.json 是给人看的"像同一个作者"的判据，CSS 是机器读的
 * 真值。两份手写迟早会漂移（改了 CSS 忘了签名），漂移后 design_tokens 输出自相矛盾。
 *
 * 运行: node checks/design-tokens.test.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseTokenContract } from "../../../tools/lib/tokens.mjs";
import { parseColor, relativeLuminance } from "../../../tools/lib/contrast.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(here, "../../../skills/design-mode/assets");
const TOKENS_DIR = join(ASSETS, "tokens");
const REGISTRY_PATH = join(here, "../../../tools/data/registry.json");
const CORE = join(here, "../../../tools/lib/design-tokens.mjs");
const CLI = join(here, "../../../tools/tokens.mjs"); // CLI 与模块同一实现（CLI → core → lib）
// 只读仓库副本：本机 ~/.agents 装没装、旧到哪一版，都不该让这里变绿或变红
process.env.DESIGN_ASSETS_DIR = ASSETS;

const BUCKETS = ["minimal", "darktech", "editorial", "warmpaper", "dataviz"];
const PARTS = ["color", "type", "space", "shape", "motion", "components"];

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

let core = null;
let loadError = "";
try {
  core = await import(CORE);
} catch (e) {
  loadError = (e && e.message ? e.message : String(e)).split("\n")[0];
}
if (!core) {
  console.log(`❌ tools/lib/design-tokens.mjs 无法加载：${loadError || "模块不存在"}`);
  console.log("   待实现（本文件会检查）：5 份契约各 ≤120 行 / 含签名 + 37 变量 + 3 组件 / 未知桶列 5 选项 / signature.json 与 CSS 一致");
  process.exit(1);
}

// ---------- 解析工具（与 checks/tokens.ts 的判据口径一致）----------
const firstFamily = (value) =>
  String(value ?? "")
    .split(",")[0]
    .trim()
    .replace(/^["']|["']$/g, "");
const num = (value) => {
  const m = String(value ?? "").match(/(-?\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : NaN;
};
const lums = (vars, names) =>
  names.map((n) => {
    const c = parseColor(vars.get(n) ?? "");
    return c ? relativeLuminance(c) : NaN;
  });

/** Q5-B：每条标志手法配一条可测特征；feature.id 必须在这里有实现，否则签名是本"无法验证的形容词" */
const FEATURES = {
  "shadow2-none": (v) => v.get("--shadow-2") === "none",
  "surface-ascending": (v) => {
    const l = lums(v, ["--bg", "--surface", "--surface-2"]);
    return l.every(Number.isFinite) && l[0] < l[1] && l[1] < l[2];
  },
  "serif-display": (v) => /serif|playfair|georgia|songti|times/i.test(v.get("--font-display") ?? ""),
  "warm-paper-bg": (v) => {
    const c = parseColor(v.get("--bg") ?? "");
    if (!c) return false;
    const l = relativeLuminance(c);
    return c.r > c.g && c.g > c.b && l > 0.6 && l < 0.95;
  },
  "dense-scale": (v) => num(v.get("--space-8")) <= 72 && num(v.get("--step-6")) <= 48,
};

// ---------- ① TOK-8 取用预算（5 份契约）----------
const texts = new Map();
for (const bucket of BUCKETS) {
  const file = join(TOKENS_DIR, `${bucket}.css`);
  if (!existsSync(file)) {
    check(false, `${bucket}: 契约文件存在（${file}）`);
    continue;
  }
  const text = core.renderDesignTokens(bucket);
  texts.set(bucket, text);
  const lines = text.split("\n");
  check(lines.length <= 120, `${bucket}: 单桶输出 ≤120 行（${lines.length}）`);

  const css = parseTokenContract(readFileSync(file, "utf8"));
  check(
    css.signature ? text.includes(css.signature) : false,
    `${bucket}: 输出含签名一句（来自 CSS 头注释）`,
  );
  const missingVars = core.REQUIRED_VARS.filter((v) => !text.includes(`${v}:`));
  check(missingVars.length === 0, `${bucket}: 输出含 37 个变量（缺 ${missingVars.join(",") || "无"}）`);
  const missingComps = [".ds-btn", ".ds-card", ".ds-field"].filter((sel) => !text.includes(sel));
  check(missingComps.length === 0, `${bucket}: 输出含 3 个组件（缺 ${missingComps.join(",") || "无"}）`);
  check(text.includes("四要素"), `${bucket}: 输出含四要素（字体对/色派/留白档/标志手法）`);
}

// ---------- ①b 解析一致性：核心的独立解析器必须与 checks/tokens.ts 同判（双端同源的代价是重复，靠这里钉住）----------
for (const bucket of BUCKETS) {
  const file = join(TOKENS_DIR, `${bucket}.css`);
  if (!existsSync(file)) continue;
  const css = readFileSync(file, "utf8");
  const a = parseTokenContract(css);
  const b = core.parseTokensCss(css);
  check(a.bucket === b.bucket && a.signature === b.signature, `${bucket}: 核心解析的 bucket/signature 与 tokens.ts 一致`);
  check(
    JSON.stringify([...a.vars.entries()].sort()) === JSON.stringify([...b.vars.entries()].sort()),
    `${bucket}: 核心解析的变量键值对与 tokens.ts 一致`,
  );
  check(
    JSON.stringify(a.source) === JSON.stringify(b.source),
    `${bucket}: 核心解析的 source 与 tokens.ts 一致`,
  );
  check(
    JSON.stringify(a.components.map((x) => x.selector)) === JSON.stringify(b.components.map((x) => x.selector)),
    `${bucket}: 核心解析的组件选择器与 tokens.ts 一致`,
  );
}

// ---------- ② 组过滤：合法写法不报（只取 color 仍带签名，且不含组件）----------
const colorOnly = texts.has("minimal") ? core.renderDesignTokens("minimal", { parts: ["color"] }) : "";
check(colorOnly.split("\n").length <= 120, "parts=color: 输出仍 ≤120 行");
check(colorOnly.includes("签名"), "parts=color: 仍保留签名（取片段不许丢身份）");
check(colorOnly.includes("--bg:") && !colorOnly.includes("--step-1:"), "parts=color: 只出颜色组");
check(!colorOnly.includes(".ds-btn"), "parts=color: 不夹带组件代码");

// 反例：未知 parts 必须报错并列合法值，不许静默降级成"全量"
let partsError = "";
try {
  core.renderDesignTokens("minimal", { parts: ["logo"] });
} catch (e) {
  partsError = e.message;
}
check(partsError.includes("logo") && PARTS.every((p) => partsError.includes(p)), "未知 parts：报错并列出 6 个合法组");

// 反例：未知桶必须列 5 个可选项
let bucketError = "";
try {
  core.renderDesignTokens("brutalist");
} catch (e) {
  bucketError = e.message;
}
check(bucketError.includes("brutalist") && BUCKETS.every((b) => bucketError.includes(b)), "未知桶：报错并列出 5 个可选项");

// ---------- ③ CLI 形态（工具核心与 CLI 同一实现）----------
const ok = spawnSync(process.execPath, [CLI, "editorial"], { encoding: "utf8" });
check(ok.status === 0 && (ok.stdout || "").split("\n").length <= 120, "CLI: node tools/tokens.mjs editorial 成功且 ≤120 行");
const bad = spawnSync(process.execPath, [CLI, "brutalist"], { encoding: "utf8" });
check(bad.status !== 0 && `${bad.stderr}${bad.stdout}`.includes("minimal"), "CLI: 未知桶非零退出并列出可选项");

// ---------- ④ signature.json × CSS 一致性 ----------
const sigPath = join(ASSETS, "signature.json");
if (!existsSync(sigPath)) {
  check(false, `assets/signature.json 存在（${sigPath}）`);
} else {
  const signature = JSON.parse(readFileSync(sigPath, "utf8"));
  const buckets = signature.buckets ?? {};
  check(
    JSON.stringify(Object.keys(buckets).sort()) === JSON.stringify([...BUCKETS].sort()),
    "signature.json: 恰好覆盖 5 份桶契约",
  );

  const registry = JSON.parse(readFileSync(REGISTRY_PATH, "utf8"));
  const slugs = registry.resources.map((r) => r.slug);
  const seenMoves = new Set();

  for (const bucket of BUCKETS) {
    const s = buckets[bucket];
    if (!s) {
      check(false, `${bucket}: signature.json 有条目`);
      continue;
    }
    const css = parseTokenContract(readFileSync(join(TOKENS_DIR, `${bucket}.css`), "utf8"));
    const v = css.vars;

    const okFont =
      firstFamily(v.get("--font-display")) === s.fontPair.display &&
      firstFamily(v.get("--font-body")) === s.fontPair.body &&
      firstFamily(v.get("--font-mono")) === s.fontPair.mono;
    check(okFont, `${bucket}: 字体对与 CSS 一致（${s.fontPair.display} / ${s.fontPair.body} / ${s.fontPair.mono}）`);
    // 合法写法不报：带引号的族名取第一族时不该把引号算进名字
    check(firstFamily(`"${s.fontPair.display}", "Source Han Sans SC", sans-serif`) === s.fontPair.display, `${bucket}: 族名带引号仍解析正确`);

    check(
      v.get("--bg") === s.palette.paper && v.get("--fg") === s.palette.ink && v.get("--accent") === s.palette.accent,
      `${bucket}: 色派 paper/ink/accent 与 CSS 一致（${s.palette.paper} / ${s.palette.ink} / ${s.palette.accent}）`,
    );

    check(["S", "M", "L", "XL"].includes(s.whitespace.tier), `${bucket}: 留白档取自 4 档（${s.whitespace.tier}）`);
    check(
      v.get("--section-gap") === s.whitespace.sectionGap &&
        v.get("--page-gutter") === s.whitespace.gutter &&
        v.get("--page-max") === s.whitespace.pageMax &&
        v.get("--measure") === s.whitespace.measure,
      `${bucket}: 留白档 4 值与 CSS 一致（${s.whitespace.sectionGap} / ${s.whitespace.gutter} / ${s.whitespace.pageMax} / ${s.whitespace.measure}）`,
    );

    check(css.signature === s.signatureMove, `${bucket}: 标志手法 = CSS 头注释 signature`);
    check(!seenMoves.has(s.signatureMove), `${bucket}: 标志手法与其他桶不重复`);
    seenMoves.add(s.signatureMove);

    const srcOk =
      Array.isArray(s.source) &&
      s.source.length > 0 &&
      s.source.every((x) => css.source.includes(x)) &&
      s.source.some((x) => slugs.some((k) => k.includes(x) || x.includes(k)));
    check(srcOk, `${bucket}: source ⊆ CSS 头注释且可查 registry（${(s.source || []).join(", ")}）`);

    const feature = s.feature || {};
    const impl = FEATURES[feature.id];
    check(typeof impl === "function", `${bucket}: 可测特征 id 有机器实现（${feature.id || "缺失"}）`);
    if (impl) check(impl(v), `${bucket}: 可测特征成立 — ${feature.rule}`);
  }

  // 反例：签名里写一条没有实现的 feature，必须被"无实现"检查拦住（防签名退化成形容词）
  check(!FEATURES["made-up-feature"], "反例：未实现的 feature id 不会被当成通过");
}

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
