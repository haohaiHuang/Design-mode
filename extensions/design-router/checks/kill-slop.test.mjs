/**
 * checks/kill-slop.test.mjs — 跨模块回归测试（零依赖）
 *
 * 运行: bun checks/kill-slop.test.mjs（或 node ≥ v23.6 原生 type-stripping）
 * 覆盖 kill-slop KS-* + typography（gate 38a）+ cheat（CS-2 与 DR-A4 的分工）
 * + contrast（行内 style 提取）。
 * 以测试驱动修正过的回归项为准（见注释）。
 */
import { runKillSlopChecks } from "../../../tools/lib/kill-slop.mjs";
import { runTypographyChecks } from "../../../tools/lib/typography.mjs";
import { runCheatChecks } from "../../../tools/lib/cheat.mjs";
import { runContrastChecks } from "../../../tools/lib/contrast.mjs";

const pos = `/* ===== 应命中 KS 的样例 ===== */
<div class="bg-amber-50 text-amber-900 border border-amber-200 rounded-lg p-4">warm box</div>
<div class="bg-[#fdf6ec] text-stone-600">cozy wash</div>
<div class="text-neutral-500 bg-amber-100">gray on tint</div>

<div class="bg-blue-50 text-blue-700">Info</div>
<div class="bg-green-50 text-green-700">Success</div>
<div class="bg-red-50 text-red-700">Error</div>
<div class="bg-amber-50 text-amber-700">Warning</div>

<div class="border border-red-500 bg-red-500/10 text-red-600 rounded p-3">one-hue box</div>

h2 { font-family: "Playfair Display", serif; }
.hero { font-family: Lora, serif; }
body { font-family: "Space Grotesk", sans-serif; }

<p>It's not just a tool — it's a platform. Say goodbye to complexity. Supercharge your workflow.</p>
<p>一站式解决方案，重新定义效率，丝滑体验，降本增效。</p>
`;

const neg = `/* ===== 不应命中（令牌/合法语境） ===== */
:root { --font-display: "Fraunces", Georgia, serif; }   /* 令牌定义豁免 */
h1 { font-family: var(--font-display); }               /* 令牌引用豁免 */
p  { font-family: "Noto Serif SC", serif; }            /* 不在名单 */
h1 { font-family: Charter, serif; }                    /* Kami 衬线，不在名单 */

/* 单 hue chip 合法（bg-50 tint + text-700，无 border）不触发 KS-05 */
<div class="bg-emerald-50 text-emerald-700">one status color</div>
/* 半透明底 + 同 hue 文字无 border（bg-red-500/10 + text-red-700）也是合法 chip，不触发 KS-05 */
<div class="bg-red-500/10 text-red-700">translucent chip</div>
/* 正文字体 serif（Merriweather/PT Serif）不在 KS-08 名单，不触发 */
p { font-family: "Merriweather", serif; }
/* 不同 hue 的状态条不触发 KS-05 */
<div class="border-blue-500 bg-white text-red-600">border 与 text 不同 hue</div>
`;

const files = [
  { path: "pos.html", content: pos, kind: "html" },
  { path: "neg.css", content: neg, kind: "css" },
];

const ks = runKillSlopChecks(files);
const ty = runTypographyChecks(files);

const byGate = new Map();
for (const f of ks) byGate.set(f.gate, (byGate.get(f.gate) || 0) + 1);

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

check(byGate.get("KS-03") === 1, "KS-03 cozy 暖洗聚合 1 条");
check(byGate.get("KS-04") === 1, "KS-04 语义彩虹（≥3 hue）命中");
check(byGate.get("KS-05") === 1, "KS-05 单色框命中，合法单 hue chip 不误报");
check(byGate.get("KS-08") === 1, "KS-08 衬线命中，令牌定义/引用豁免");
check(byGate.get("KS-14") === 1, "KS-14 AI 文案腔中英聚合 1 条");
check(ks.find((f) => f.gate === "KS-08").location.startsWith("pos.html"), "KS-08 只命中 pos 文件");
check(!ks.some((f) => f.location.startsWith("neg.css")), "neg.css 无 KS 命中");
check(ty.some((f) => f.rule === "default-font" && f.location.startsWith("pos.html")), "typography gate1 命中 Space Grotesk");

// ---- 回归：gate 38a 行内 <style> 漏报（曾缺 m flag，sel 带 "<!doctype…<style>\nh1" 前缀时 ^ 匹不上）----
const inlineStyle = `<!doctype html><html><head><style>\nh1 { font-style: italic; letter-spacing: -0.03em; }\n</style></head><body></body></html>`;
const ty2 = runTypographyChecks([{ path: "inline.html", content: inlineStyle, kind: "html" }]);
check(ty2.some((f) => f.gate === "38a"), "gate 38a 命中行内 <style> 里的 h1 italic");
check(runTypographyChecks([{ path: "ok.html", content: `<style>\nh1 { font-style: normal; }\n</style>` }])
  .every((f) => f.gate !== "38a"), "gate 38a 不误报 roman 标题");

// ---- 回归：CS-2 与 DR-A4 分工不重叠（同一症状不得同时出两条、且不得两个档位）----
const cheats = [{
  path: "cs.html",
  content: `<div onclick="del()">Delete</div>\n<div role="button" tabindex="0" onclick="go()">Go</div>`,
}];
const cs = runCheatChecks(cheats);
const cs2 = cs.filter((f) => f.gate === "CS-2");
check(cs2.length === 1 && cs2[0].message.includes("role="), "CS-2 只管 role=button，不管裸 onclick（后者归 DR-A4）");
check(cs2.every((f) => f.severity === "warn"), "CS-2 保持 warn 档（与 DR-A4 的 error 分工）");

// ---- 回归：行内 style="..." 的色对曾整条漏检（contrast 只取 <style> 块，gate 40 是 🔴 档）----
const PAIR = "color:#aaa;background:#fff"; // 2.32:1，必报
const ct = runContrastChecks([
  { path: "t.html", kind: "html", content: `<style>.a{${PAIR}}</style>\n<p style="${PAIR}">x</p>` },
]);
check(ct.length === 2, `<style> 块与行内 style 同判（实际 ${ct.length} 条，修复前为 1）`);

// ---- 回归：CS-3 / CS-7 项目级 CSS 汇总判定（同工程 .css 已声明时不误报 .js 与拆分的 .css）----
{
  const csProj = runCheatChecks([
    { path: "base.css", kind: "css", content: "body { -webkit-font-smoothing: antialiased; } h1 { text-wrap: balance; }" },
    { path: "cards.css", kind: "css", content: ".card-title { font-size: 16px; }" },
    { path: "app.js", kind: "other", content: "const tpl = '<h1>Hi</h1>'; const obj = { title: 'a' }; console.log(obj.title);" },
  ]);
  check(!csProj.some((f) => f.gate === "CS-3"), "CS-3：同工程 .css 已声明 antialiased 时不误报其余 .css / .js");
  check(!csProj.some((f) => f.gate === "CS-7"), "CS-7：同工程 .css 已声明 text-wrap: balance 时不误报其余 .css / .js");

  const csMissing = runCheatChecks([
    { path: "base.css", kind: "css", content: "body { color: #111; } h1 { font-size: 28px; }" },
    { path: "utils.js", kind: "other", content: "export const pick = ({ title }) => title.trim();" },
  ]);
  check(
    csMissing.some((f) => f.gate === "CS-3" && f.location === "base.css") && !csMissing.some((f) => f.location === "utils.js"),
    "CS-3 缺失时仅报 CSS/HTML，不误报纯 JS 工具文件",
  );
  check(
    csMissing.some((f) => f.gate === "CS-7" && f.location === "base.css") && !csMissing.some((f) => f.location === "utils.js"),
    "CS-7 缺失时仅报 CSS/HTML，不误报纯 JS 工具文件",
  );
}

// ---- 回归：CS-4 报告真实文件行号（而非 CSS 块序号 bi + 1）----
{
  const lines = Array.from({ length: 8 }, (_, i) => `/* line ${i + 1} */`).join("\n");
  const csLine = runCheatChecks([{ path: "a.css", kind: "css", content: `${lines}\n.title {\n  width: 240px;\n}` }]);
  const cs4 = csLine.find((f) => f.gate === "CS-4");
  check(cs4?.location === "a.css:10", `CS-4 命中真实行号 a.css:10（实际 ${cs4?.location}）`);
}

process.exit(failed ? 1 : 0);
