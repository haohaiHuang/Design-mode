/**
 * checks/a11y.test.mjs — DR-A3 ~ DR-A8 回归测试（零依赖）
 *
 * 运行: bun checks/a11y.test.mjs（或 node ≥ v23.6 原生 type-stripping）
 * 正例应全部命中、反例（已命名控件 / 原生元素 / 降级但可键盘到达）应静默。
 * 任何 DR-A3 / DR-A4 规则改动后先跑这个——这两条在 error 档，误报会直接把产出拦死。
 */
import { runA11yChecks } from "../../../tools/lib/a11y.mjs";

const pos = `<!-- DR-A3 应 3 条 / DR-A4 应 1 条 -->
<button><svg aria-hidden="true"><path d="M0 0"/></svg></button>
<a href="/settings"><img src="/gear.png"></a>
<button title=""></button>
<div onclick="del()">删</div>
<style>:focus-visible{outline:2px solid red} @media (prefers-reduced-motion: reduce){*{transition:none}}</style>
`;

const neg = `<!-- DR-A3 / DR-A4 应 0 条 -->
<button aria-label="Close"><svg aria-hidden="true"></svg></button>
<button>Save</button>
<button><img src="/g.png" alt="Close"></button>
<button><svg aria-label="Close"></svg></button>
<button>{t('close')}</button>
<a href="/docs">Read docs</a>
<a name="anchor">jump target</a>
<div role="button" tabIndex={0} onClick={go}>Go</div>
<span class="btn" tabindex="0" onclick="go()">Go</span>
<style>:focus-visible{outline:2px solid red} @media (prefers-reduced-motion: reduce){*{transition:none}}</style>
`;

const files = [
  { path: "pos.html", content: pos, kind: "html" },
  { path: "neg.html", content: neg, kind: "html" },
];

const found = runA11yChecks(files);
const inPos = (gate) => found.filter((f) => f.gate === gate && f.location.startsWith("pos.html")).length;
const inNeg = (gate) => found.filter((f) => f.gate === gate && f.location.startsWith("neg.html")).length;

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

check(inPos("DR-A3") === 3, "DR-A3 命中 3 条（aria-hidden svg / 无 alt img / 空 title）");
check(inPos("DR-A4") === 1, "DR-A4 命中 1 条（div onclick 无 role/tabindex）");
check(inNeg("DR-A3") === 0, "DR-A3 反例静默（aria-label / 文本 / alt img / aria-label svg / JSX 内插 / 无 href a）");
check(inNeg("DR-A4") === 0, "DR-A4 反例静默（role+tabIndex / tabindex 降级但仍可键盘到达）");

check(found.filter((f) => f.gate === "DR-A3" || f.gate === "DR-A4").every((f) => f.severity === "error"), "DR-A3 / DR-A4 均为 error 档");
check(found.filter((f) => f.location.startsWith("neg.html")).length === 0, "neg.html 完全无命中");

// ---- DR-A5 / DR-A7 / DR-A8（craft 段 a11y 项）----
const pos2 = `
<nav><a href="/a">A</a><a href="/b">B</a></nav>
<div tabindex="2">x</div>
<style>
.card:hover { transform: translateY(-4px); }
.menu:hover { opacity: 1; }
</style>`;
const neg2 = `
<nav><a class="skip-link" href="#main">跳到主内容</a><a href="/a">A</a></nav>
<div tabindex="0">x</div><div tabindex="-1">y</div>
<style>
@media (hover: hover) { .card:hover { transform: translateY(-4px); } }
.link:hover { color: red; text-decoration: underline; }
</style>`;
const found2 = runA11yChecks([{ path: "pos2.html", content: pos2 }, { path: "neg2.html", content: neg2 }]);
const cnt = (g, p) => found2.filter((f) => f.gate === g && f.location.startsWith(p)).length;

check(cnt("DR-A5", "pos2") === 1, "DR-A5 命中 hover 改变几何的规则");
check(cnt("DR-A7", "pos2") === 1, "DR-A7 命中「有 <nav> 无 skip link」");
check(cnt("DR-A8", "pos2") === 1, "DR-A8 命中 tabindex=\"2\"");
check(cnt("DR-A5", "neg2") === 0, "DR-A5 反例静默（@media (hover:hover) 包裹 / 纯变色 hover）");
check(cnt("DR-A7", "neg2") === 0, "DR-A7 反例静默（有 .skip-link）");
check(cnt("DR-A8", "neg2") === 0, "DR-A8 反例静默（tabindex 0 / -1 合法）");
check(found2.filter((f) => f.gate === "DR-A8").every((f) => f.severity === "error"), "DR-A8 为 error 档");
check(found2.filter((f) => f.gate === "DR-A5" || f.gate === "DR-A7").every((f) => f.severity === "warn"), "DR-A5 / DR-A7 为 warn 档");

// ---- 2026-09-30：DR-A4 改元素级解析（修 minified 单行 / 跨行开标签的漏报）----
// 旧实现按行扫：命中行里只要出现 role/tabindex 就整行跳过 → minified 单行 HTML 与跨行开标签都会漏。
const drA4 = (path, content) => {
  const n = (g) =>
    runA11yChecks([{ path, content, kind: path.endsWith("jsx") ? "jsx" : "html" }]).filter((f) => f.gate === g).length;
  return { a4: n("DR-A4"), a8: n("DR-A8") };
};
const minified = drA4("m.html", `<!DOCTYPE html><html><body><div onclick="go()">x</div><span tabindex="3">y</span></body></html>`);

check(minified.a4 === 1, "DR-A4 元素级：minified 单行 HTML 命中（旧行级实现漏报）");
check(minified.a8 === 1, 'DR-A8 同行仍命中 tabindex="3"（未受 DR-A4 改动影响）');
check(drA4("ml.html", `<div\n  class="row"\n  onclick="go()"\n>x</div>`).a4 === 1, "DR-A4 跨行开标签命中（旧行级实现漏报：`<div` 与 onclick 不在同一行）");
check(drA4("j.jsx", `<div onClick={() => go()} role="button">Go</div>`).a4 === 0, "DR-A4 JSX 属性里的 `>` 不截断扫描：有 role ⟹ 不报");
check(drA4("v.html", `<div @click="go()">Go</div>`).a4 === 1, "DR-A4 Vue `@click` 命中（`@` 非词字符，判定不能加 `\\b` 前缀）");
check(drA4("u.html", `<DIV ONCLICK="go()">Go</DIV>`).a4 === 1, "DR-A4 大小写不敏感：`<DIV ONCLICK>` 命中");
check(drA4("d.html", `<div data-onclick="go()">Go</div>`).a4 === 0, "DR-A4 不把 `data-onclick` 当事件绑定（假阳性守卫）");
check(drA4("r.html", `<div role="button" tabindex="0" onclick="go()">Go</div>`).a4 === 0, "DR-A4 分工不变：role+tabindex 降级为可键盘到达（只报 CS-2）");

// ---- gate 26 / 27 跨文件 CSS 聚合 & gate 33 跨行 <svg> ----
{
  const splitOk = runA11yChecks([
    { path: "index.html", kind: "html", content: `<button>Go</button><svg\n  class="ic"\n  aria-hidden="true"\n><path d="M0 0"/></svg>` },
    { path: "src/anim.css", kind: "css", content: `.fade { transition: opacity 120ms ease; }` },
    { path: "src/a11y.css", kind: "css", content: `button:focus-visible { outline: 2px solid blue; }\n@media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; } }` },
  ]);
  check(!splitOk.some((f) => f.gate === "26"), "gate 26：工程 CSS 含 :focus-visible 时不误报 HTML");
  check(!splitOk.some((f) => f.gate === "27"), "gate 27：同工程另一 CSS 含 prefers-reduced-motion 时不误报动画 CSS");
  check(!splitOk.some((f) => f.gate === "33"), "gate 33：跨行 <svg\\n aria-hidden=\"true\"> 不误报");

  const splitBad = runA11yChecks([
    { path: "index.html", kind: "html", content: `<button>Go</button><svg\n  class="ic"\n  viewBox="0 0 24 24"\n><path d="M0 0"/></svg>` },
    { path: "src/anim.css", kind: "css", content: `.fade { transition: opacity 120ms ease; }` },
  ]);
  check(splitBad.some((f) => f.gate === "26"), "gate 26：工程确实无 :focus-visible 时仍检出");
  check(splitBad.some((f) => f.gate === "27"), "gate 27：工程确实无 prefers-reduced-motion 时仍检出");
  check(splitBad.some((f) => f.gate === "33" && f.location === "index.html:1"), "gate 33：跨行无 aria 属性的 <svg> 仍报在起始行");
}

process.exit(failed ? 1 : 0);
