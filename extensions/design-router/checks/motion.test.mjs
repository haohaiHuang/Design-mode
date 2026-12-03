/**
 * checks/motion.test.mjs — EM-* 动效 gate 回归测试（零依赖）
 *
 * 运行: bun checks/motion.test.mjs
 *
 * 重点是 **enter / exit 成对**：每个正例都要有对应的反例（退出方向的合法写法），
 * 反例一响就说明方向判定退化成裸规则 —— 而 EM-2/EM-3 在 🔴 档，退化的代价是拦死正确产出。
 * 末尾附带 layout.ts gate 14 的回归（它现在复用本模块的 CSS 解析器）。
 */
import { runMotionChecks, parseCss, transitionDirection, kfDirection } from "../../../tools/lib/motion.mjs";
import { runLayoutChecks } from "../../../tools/lib/layout.mjs";

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};
const KIND = { css: "css", scss: "css", sass: "css", less: "css", html: "html", htm: "html", vue: "vue", jsx: "jsx", tsx: "tsx", js: "js", ts: "ts" };
const run = (path, content, kind) =>
  runMotionChecks([{ path, content, kind: kind ?? KIND[path.split(".").pop()] ?? "other" }]);

// ═══════════════════════════ 正例：应命中 ═══════════════════════════
const bad = `
.tip-a { opacity: 0; }
.tip-a.open { opacity: 1; transition: opacity 200ms ease-in; }

.modal-b { opacity: 1; transition: opacity 200ms ease-in; }
.modal-b.closed { opacity: 0; }

.lone-c { transition: opacity 200ms ease-in; }

@keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
.d-in { animation: fadeIn 250ms ease-in; }

@keyframes popIn { from { transform: scale(0) } to { transform: scale(1) } }

.chip-e { transform: scale(0); transition: transform 200ms ease-out; }

.card-f { will-change: width, transform; }

.panel-g.open { transition: opacity 420ms ease-out; }
`;
const f = run("bad.css", bad);
const gates = (a, g) => a.filter((x) => x.gate === g);
const has = (a, g, sev) => gates(a, g).some((x) => x.severity === sev);

check(gates(f, "EM-3").length === 4, `EM-3 命中 4（状态选择器/基础态可见/无状态规则/关键帧）实际 ${gates(f, "EM-3").length}`);
check(has(f, "EM-3", "error"), "EM-3 进入方向 → error");
check(has(f, "EM-3", "warn"), "EM-3 方向不明 → warn（不硬判 🔴）");
check(gates(f, "EM-2").length === 2, `EM-2 命中 2（首帧 scale(0) + 静止态 scale(0)）实际 ${gates(f, "EM-2").length}`);
check(!has(f, "EM-2", "warn"), "EM-2 全部 error");
check(gates(f, "EM-17").length === 1 && has(f, "EM-17", "warn"), "EM-17 will-change: width → warn");
check(gates(f, "EM-5").length === 1 && has(f, "EM-5", "warn"), "EM-5 420ms 非弹层 → warn");

// ═══════════════════════════ 反例：退出方向 / 合法写法，必须静默 ═══════════════════════════
const good = `
.tip-a { opacity: 0; transition: opacity 200ms ease-in; }
.tip-a.open { opacity: 1; transition: opacity 200ms ease-out; }

.modal-b { opacity: 1; transition: opacity 200ms ease-out; }
.modal-b.closed { opacity: 0; transition: opacity 200ms ease-in; }

@keyframes popOut { from { transform: scale(1) } to { transform: scale(0) } }

.card-f { will-change: transform, opacity; }

.drawer-h.open { transition: transform 420ms ease-out; }

.tip-i { opacity: 0; transition: opacity 500ms ease-out; }
.tip-i.open { opacity: 1; transition: opacity 60ms ease-out; }

.hidden-j { transform: scale(0); transition: transform 200ms ease-out; }

.modal-l.closed { transform: scale(0); transition: transform 200ms ease-in; }

@keyframes spin { from { transform: rotate(0) } to { transform: rotate(360deg) } }
.spinner-k { animation: spin 1s ease-in; }
`;
const g = run("good.css", good);
check(g.length === 0, `反例全部静默，实际 ${g.length} 条：${g.map((x) => `${x.gate}@${x.location}`).join(", ") || "—"}`);
// 补的反向爪子：上面这条只证明“一共 0 条”，不证明 EM-2 分支真的被走到了。
// `.hidden` / `.closed` 上的 scale(0) 是缩没离场（合法），曾被误报为 EM-2 error。
check(!gates(g, "EM-2").length, "EM-2 对退场态 scale(0)（.hidden / .closed）静默");

// ═══════════════════════════ 方向判定的单元断言 ═══════════════════════════
const parse = (css) => parseCss(css).rules;
const dirOf = (css, sel) => {
  const rs = parse(css);
  const r = rs.find((x) => x.selector === sel);
  return transitionDirection(r, rs);
};
check(dirOf(`.x{opacity:0;transition:opacity .2s} .x.open{opacity:1;transition:opacity .2s}`, ".x") === "exit",
  "基础态隐藏(0<1) ⟹ 基础规则管退场");
check(dirOf(`.x{opacity:1;transition:opacity .2s} .x.closed{opacity:0;transition:opacity .2s}`, ".x") === "enter",
  "基础态可见(1>0) ⟹ 基础规则管进场");
check(dirOf(`.x{opacity:0;transition:opacity .2s} .x.open{opacity:1}`, ".x") === "ambiguous",
  "状态规则未声明 transition ⟹ 方向不明");
check(dirOf(`.x{transition:opacity .2s}`, ".x") === "ambiguous", "无状态规则 ⟹ 方向不明");
check(dirOf(`.x.open{opacity:1;transition:opacity .2s}`, ".x.open") === "enter", "状态选择器 .open ⟹ 进场");
check(dirOf(`.x.closed{opacity:0;transition:opacity .2s}`, ".x.closed") === "exit", "状态选择器 .closed ⟹ 退场");
check(dirOf(`.btn:hover{transition:opacity .2s}`, ".btn:hover") === "enter", ":hover ⟹ 进场");

// 关键帧方向
const kf = (css, name) => kfDirection(parseCss(css).keyframes.find((k) => k.name === name));
check(kf(`@keyframes popIn{from{transform:scale(0)}to{transform:scale(1)}}`, "popIn") === "enter", "首帧 scale(0) ⟹ 进场");
check(kf(`@keyframes popOut{from{transform:scale(1)}to{transform:scale(0)}}`, "popOut") === "exit", "末帧 scale(0) ⟹ 退场");
check(kf(`@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}`, "spin") === "ambiguous",
  "spin 不因名字含 in 被误判进场");
check(kf(`@keyframes fadeIn{from{opacity:0}to{opacity:1}}`, "fadeIn") === "enter", "名字 fadeIn ⟹ 进场（轨迹同向）");
check(kf(`@keyframes slide-in{from{opacity:0}to{opacity:1}}`, "slide-in") === "enter", "名字 slide-in ⟹ 进场");

// ═══════════════════════════ 解析器边界 ═══════════════════════════
check(parseCss(`@media (hover:hover){.b:hover{transition:opacity .2s}}`).rules[0].at.join() === "@media (hover:hover)",
  "@media 上下文被保留（供 hover 媒体查询检查用）");
check(run("x.tsx", `export const C = () => <div style={{ transition: "opacity 200ms ease-in" }} />;`).length === 0,
  "tsx 无 <style> ⟹ 不解析（JS 对象字面量不污染）");
check(run("x.html", `<style>@keyframes p{from{transform:scale(0)}to{transform:scale(1)}}</style>`).length === 1,
  "html 的 <style> 块被解析");
check(run("x.html", `<script>var a={transition:"opacity .2s ease-in"};</script>`).length === 0,
  "<script> 不解析");
check(run("x.html", `<div style="transition: opacity 200ms ease-in"></div>`).length === 1,
  "行内 style=\"...\" 属性被解析（否则改解析器会丢一段覆盖）");

// ═══════════════════════════ gate 14（layout.ts）回归：两个漏报 + 一个误报 ═══════════════════════════
const g14 = (path, content) => runLayoutChecks([{ path, content, kind: "css" }]).filter((x) => x.gate === "14");
check(g14("a.css", ".w{transition:width 300ms}").length === 1, "gate 14 命中 transition: width 简写（旧版只认 transition-property:）");
check(g14("b.css", "@keyframes grow{from{height:0}to{height:200px}}").length === 1, "gate 14 命中 to 帧里的 height（旧版只扫第一帧）");
check(g14("c.css", ".accordion-body{transition:height 250ms ease-out}").length === 0, "gate 14 accordion 的 height 豁免");
check(g14("d.css", ".btn{transition:border-left-color 200ms ease}").length === 0, "gate 14 不误报 border-left-color");
check(g14("e.css", "@keyframes fade{from{opacity:0}to{opacity:1}}").length === 0, "gate 14 不误报纯 transform/opacity 动画");

process.exit(failed ? 1 : 0);
