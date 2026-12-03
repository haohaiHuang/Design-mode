/**
 * checks/tokens.test.mjs — 桶级 token 契约校验回归（零依赖）
 *
 * 运行: node checks/tokens.test.mjs
 *
 * 纪律：每条规则都要有**正例（应报）+ 反例（合法写法不得报）**。
 * TOK-4 的反例尤其重要：`content:"#fff"` 这类字符串里的假值一旦被当裸色，
 * 契约就会逼着人去改合法写法 —— 那是最容易让人弃用工具的一类误报。
 */
import { parseTokenContract, validateTokenContract, REQUIRED_VARS } from "../../../tools/lib/tokens.mjs";

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

// ── 基线：一份完全合规的契约 ────────────────────────────────────────────────
const OK = `
/* design-assets · bucket: minimal · signature: 冷灰留白 + 一处电光蓝 · source: refero-design */
:root {
  --bg: #f7f8fa; --surface: #ffffff; --surface-2: #eef0f4; --border: #e2e5ea;
  --fg: #111318; --muted: #5b6270; --accent: #2563eb; --accent-fg: #ffffff;
  --font-display: "Inter", "Noto Sans SC", system-ui, sans-serif;
  --font-body: "Inter", "Noto Sans SC", system-ui, sans-serif;
  --font-mono: ui-monospace, "SFMono-Regular", monospace;
  --step-1: 0.75rem; --step-2: 0.875rem; --step-3: 1rem; --step-4: 1.25rem;
  --step-5: 1.5rem; --step-6: 2rem;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 24px; --space-6: 32px; --space-7: 48px; --space-8: 64px;
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 16px;
  --shadow-1: 0 1px 2px rgb(0 0 0 / 6%); --shadow-2: 0 8px 24px rgb(0 0 0 / 10%);
  --dur-fast: 120ms; --dur-base: 200ms; --ease-out: cubic-bezier(.2,.8,.2,1);
}
.ds-btn {
  background: var(--accent); color: var(--accent-fg);
  padding: var(--space-2) var(--space-4); border-radius: var(--radius-md);
  transition: background var(--dur-fast) var(--ease-out);
}
.ds-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); }
.ds-field { background: var(--surface-2); color: var(--fg); border-radius: var(--radius-sm); }
`;

const parse = (css) => parseTokenContract(css);
const gate = (fs, g) => fs.filter((f) => f.gate === g);
const sev = (fs, g, s) => gate(fs, g).some((f) => f.severity === s);

// ── 正向基线 ────────────────────────────────────────────────────────────────
const base = validateTokenContract(parse(OK), { file: "minimal.css", registryNames: ["refero-design"] });
check(base.length === 0, `合规契约 0 条 finding（实际 ${base.length}：${base.map((f) => f.gate).join(",")}）`);

// ── TOK-1 变量集完整 ────────────────────────────────────────────────────────
check(REQUIRED_VARS.length === 33, `必填变量 33 个（实际 ${REQUIRED_VARS.length}）`);
const missAccent = OK.replace(/\s*--accent: [^;]+;/, "");
const f1 = validateTokenContract(parse(missAccent));
check(sev(f1, "TOK-1", "error"), "缺 --accent → TOK-1 error");
check(
  f1.some((x) => x.gate === "TOK-1" && x.message.includes("--accent")),
  "TOK-1 消息点名缺失变量",
);

// ── TOK-2 值合法性 ──────────────────────────────────────────────────────────
const badHex = OK.replace("--bg: #f7f8fa;", "--bg: #ggg;");
check(sev(validateTokenContract(parse(badHex)), "TOK-2", "error"), "非法色值 #ggg → TOK-2 error");
check(
  validateTokenContract(parse(OK.replace("--bg: #f7f8fa;", "--bg: oklch(0.97 0.005 250);"))).filter(
    (f) => f.gate === "TOK-2",
  ).length === 0,
  "oklch 合法，不报",
);
check(
  validateTokenContract(parse(OK.replace("--bg: #f7f8fa;", "--bg: var(--surface);"))).filter(
    (f) => f.gate === "TOK-2",
  ).length === 0,
  "var() 引用合法，不报",
);

// ── TOK-2 刻度单调 ──────────────────────────────────────────────────────────
const nonMono = OK.replace("--step-3: 1rem;", "--step-3: 0.5rem;");
check(sev(validateTokenContract(parse(nonMono)), "TOK-2", "error"), "字阶倒序 → TOK-2 error");
const eq = OK.replace("--space-3: 12px;", "--space-3: 8px;");
check(sev(validateTokenContract(parse(eq)), "TOK-2", "warn"), "间距等值 → TOK-2 warn（不阻断）");

// 复合值（clamp/var）没有确定的像素值，不参与刻度比较 —— 否则 clamp 里的
// 第一个数字会被当成实际字号，与相邻档比较后误报"不递增/重复"。
const clampCss = OK.replace("--step-5: 1.5rem;", "--step-5: clamp(2rem, 4vw, 3rem);");
check(
  validateTokenContract(parse(clampCss)).filter((f) => f.gate === "TOK-2").length === 0,
  "--step-5: clamp(2rem, 4vw, 3rem) 不误报（反例）",
);
check(
  parse(clampCss).vars.get("--step-5") === "clamp(2rem, 4vw, 3rem)",
  "clamp() 原值完整保留",
);
const varScale = OK.replace("--space-5: 24px;", "--space-5: var(--space-4);");
check(
  validateTokenContract(parse(varScale)).filter((f) => f.gate === "TOK-2").length === 0,
  "--space-5: var(--space-4) 不把变量名里的 4 当数值（反例）",
);

// ── TOK-3 头注释 ────────────────────────────────────────────────────────────
const noHeader = OK.replace(/\/\* design-assets[^*]*\*\//, "/* 随便写 */");
check(sev(validateTokenContract(parse(noHeader)), "TOK-3", "error"), "缺 bucket 头注释 → TOK-3 error");
check(
  sev(validateTokenContract(parse(OK), { file: "darktech.css" }), "TOK-3", "warn"),
  "bucket 与文件名不符 → TOK-3 warn（不阻断）",
);

// ── TOK-4 组件内裸值 ────────────────────────────────────────────────────────
const bareHex = OK.replace("background: var(--accent);", "background: #2563eb;");
check(sev(validateTokenContract(parse(bareHex)), "TOK-4", "error"), "组件内裸 hex → TOK-4 error");
const barePx = OK.replace("padding: var(--space-2) var(--space-4);", "padding: 8px 16px;");
check(sev(validateTokenContract(parse(barePx)), "TOK-4", "error"), "组件内裸 px（非 0/1px）→ TOK-4 error");
check(
  validateTokenContract(parse(OK.replace("border: 1px solid var(--border);", "border: 1px solid var(--border);"))).filter(
    (f) => f.gate === "TOK-4",
  ).length === 0,
  "1px 细线与 0 豁免，不报",
);
const fakeHex = OK.replace(
  ".ds-card { border: 1px solid var(--border);",
  '.ds-card::after { content: "#fff"; border: 1px solid var(--border);',
);
check(
  validateTokenContract(parse(fakeHex)).filter((f) => f.gate === "TOK-4").length === 0,
  'content:"#fff" 字符串内不报（反例）',
);

// ── TOK-5 CJK 回退 ──────────────────────────────────────────────────────────
const noCjk = OK.replace(
  '--font-body: "Inter", "Noto Sans SC", system-ui, sans-serif;',
  '--font-body: "Inter", system-ui, sans-serif;',
);
check(sev(validateTokenContract(parse(noCjk)), "TOK-5", "error"), "正文族无 CJK 回退 → TOK-5 error");
check(
  validateTokenContract(parse(OK)).filter((f) => f.gate === "TOK-5").length === 0,
  '含 "Noto Sans SC" 不报（反例）',
);

// ── TOK-7 溯源 ──────────────────────────────────────────────────────────────
const f7 = validateTokenContract(parse(OK), { registryNames: ["linear", "kami"] });
check(sev(f7, "TOK-7", "warn"), "source 在 registry 查不到 → TOK-7 warn");
check(
  f7.some((x) => x.gate === "TOK-7" && x.message.includes("refero-design")),
  "TOK-7 消息点名查不到的来源",
);
// 反例：真实 wiring 必须传 slug。传资源全名时子串双向匹配查不到 → 必须报 warn，
// 否则"传错参数"会静默放行，TOK-7 形同虚设。
const fullNames = ["refero Styles 网站（真实产品设计系统，150K+ 屏幕，网页浏览）"];
const fFull = validateTokenContract(parse(OK), { registryNames: fullNames });
check(sev(fFull, "TOK-7", "warn"), "registryNames 传资源全名（非 slug）→ TOK-7 warn（反例）");

// ── 解析产物形状（下游 design_tokens 依赖）─────────────────────────────────
const c = parse(OK);
check(c.bucket === "minimal", `parse 取到 bucket（${c.bucket}）`);
check(c.components.length === 3, `parse 取到 3 个组件（${c.components.map((x) => x.selector).join(",")}）`);
check(c.vars.get("--accent") === "#2563eb", `parse 取到变量值（${c.vars.get("--accent")}）`);

// signature 可以自带 `·`（SPEC §6.1 的示例就是），不能在第一个 `·` 处截断。
const dotted = parse(
  "/* design-assets · bucket: minimal · signature: 冷灰留白 · 一处电光蓝只做信号 · source: refero-design */",
);
check(dotted.signature === "冷灰留白 · 一处电光蓝只做信号", `signature 不被 · 截断（${dotted.signature}）`);
check(dotted.source.join(",") === "refero-design", `source 未被并进 signature（${dotted.source.join(",")}）`);
check(dotted.bucket === "minimal", "带 · 的头注释仍能取到 bucket");

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
