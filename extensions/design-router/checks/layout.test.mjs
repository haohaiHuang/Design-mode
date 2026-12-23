/**
 * checks/layout.test.mjs — gate 2 / gate 24 行为回归（零依赖）
 *
 * 运行: bun checks/layout.test.mjs（或 node ≥ v23.6 原生 type-stripping）
 * 来源：2026-09-30 真实产物复盘（GEO 仪表盘原型）——同一份产物上闸门给出 1 个假 error
 * （纹理渐变被判成渐变文字）+ 24 条同类噪音（<8px 元件内微调），把唯一的真 error 淹了。
 * 对侧参照实现：Design-Agent@b8bfab1（gate 覆盖一致，行为只能靠两侧各自测试锁住）。
 */
import { runLayoutChecks } from "../../../tools/lib/layout.mjs";

const run = (css) => runLayoutChecks([{ path: "t.html", kind: "html", content: `<style>\n${css}\n</style>` }]);
const gates = (findings, gate) => findings.filter((f) => f.gate === gate);

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

// ---- gate 2：仅「同一条规则块内有 background-clip: text」才算渐变文字 ----
const striped = run(".paid { background-image: repeating-linear-gradient(45deg,#eee 0 4px,#fff 4px 8px); }");
check(gates(striped, "2").length === 1, "gate 2 命中纹理渐变（不放过）");
check(gates(striped, "2").every((f) => f.severity === "warn"), "纹理渐变只是 warn，不再报 error（修复前为 error）");

const plain = run(".hero { background-image: linear-gradient(90deg,#111,#999); }");
check(gates(plain, "2").every((f) => f.severity === "warn"), "裸背景渐变保持 warn");

const gradText = run(".t { background-image: linear-gradient(90deg,#111,#999); -webkit-background-clip: text; color: transparent; }");
const gt = gates(gradText, "2");
check(gt.some((f) => f.severity === "error" && f.message.includes("渐变文字")), "真 clip:text 仍报 error 且文案含「渐变文字」");
// 判据是"同块"，不是"同文件"：跨块的 clip:text 不得给渐变背景升档
// （注意 `background-clip: text` 那一行自身仍被报 error —— 命中 grep 且本块含 clip:text，两侧同码语义）
const crossBlock = run(".bg { background-image: linear-gradient(90deg,#111,#999); }\n.x { background-clip: text; }");
check(
  gates(crossBlock, "2").find((f) => f.location === "t.html:2")?.severity === "warn",
  "跨块的 clip:text 不给渐变背景升档（判据限同一规则块）",
);

// ---- gate 24：< 8px 属元件内微调，豁免；布局级（≥8px）非 4 倍数仍报 ----
const micro = run(".badge { padding: 2px 6px; gap: 3px; margin-top: 5px; }");
// 旧行为实测 = 2 条（2px/6px 合并一条 + 3px）；`margin-top` 不在扫描面内——gate 24 只取
// `padding:` / `gap:` / `margin:` 自身的值片段，`margin-top` 这类展开写法本就不扫。
check(gates(micro, "24").length === 0, "2/3/5/6px 微调不再报 gate 24（修复前 2 条）");

const layout = run(".card { padding: 20px 18px; gap: 14px; }");
const l24 = gates(layout, "24");
const msgs = l24.map((f) => f.message).join(" | ");
check(l24.length > 0, "布局级非 4 倍数仍报 gate 24");
check(/\b18px\b/.test(msgs), "报出 18px（padding 的值片段，非 4 倍数）");
check(/\b14px\b/.test(msgs), "报出 14px（gap 的值片段，非 4 倍数）");
check(!/\b20px\b/.test(msgs), "20px 是 4 倍数，不入 bad 列表");

const ok = run(".card { padding: 16px 24px; gap: 12px; }");
check(gates(ok, "24").length === 0, "4pt 刻度内不误报");

// ---- DR-5：@import 未纳入扫描集时不判「未定义变量」（真机 F1：a.html 单扫误报 --space-*）----
const page = (css) => ({ path: "a.html", kind: "html", content: `<style>\n${css}\n</style>` });
{
  const one = runLayoutChecks([page("@import \"./base.css\"; .x { margin: var(--space-4); }")]);
  check(gates(one, "DR-5").every((f) => f.rule !== "undefined-css-var"), "引用了未扫描的 @import → 不报未定义变量");
  check(gates(one, "DR-5").length === 1, "恰好出一条 info 说明变量不可验");

  const both = runLayoutChecks([
    page("@import \"./base.css\"; .x { margin: var(--space-4); }"),
    { path: "base.css", kind: "css", content: "@import \"/abs/tokens.css?v=3\"; :root { --space-4: 16px; }" },
  ]);
  check(gates(both, "DR-5").some((f) => /tokens\.css/.test(f.message)), "沿 @import 链展开一层，报出扫描集外的 tokens.css");

  const tr = runLayoutChecks([
    page(".x { margin: var(--spce-4); }"),
    { path: "base.css", kind: "css", content: ":root { --spce-4x: 1px; }" },
  ]);
  check(gates(tr, "DR-5").some((f) => /\bundefined-css-var\b/.test(f.rule) && /spce-4/.test(f.message)), "依赖都在扫描集内时，真 typo 照报未定义变量");
}

// ---- DR-4：圆角档位与 value-domain.mjs 同一份枚举（曾经两份，16px 一边放行一边报错）----
{
  const off = run(".a { border-radius: 16px; }");
  check(
    gates(off, "DR-4").some((f) => /档位异常/.test(f.message) && /16px/.test(f.message)),
    "DR-4 沿用封闭枚举：16px 判档位异常（与 tools/check.mjs 同结论）",
  );
  check(gates(run(".a { border-radius: 8px; }\n.b { border-radius: 9999px; }\n.c { border-radius: 50%; }"), "DR-4").length === 0, "DR-4 放行闭合档位 8px / full(9999px) / 50%");

  const viaVar = runLayoutChecks([
    page(":root { --radius-lg: 10px; } .a { border-radius: var(--radius-lg); }"),
  ]);
  check(
    gates(viaVar, "DR-4").some((f) => /var\(--radius-lg\) = 10px/.test(f.message)),
    "DR-4 经 var() 的越界仍报出解析后的当前值（不只看令牌名）",
  );
}

// ---- gate 56：hero 正文词数上限（Gemini §2「首屏文案要短」）----
{
  const hero = (body) => runLayoutChecks([page(`<section class="hero">${body}</section>`)]);
  check(gates(hero("<h1>Ship faster</h1><p>One workflow.</p>"), "56").length === 0, "gate 56 放行短 hero 文案");
  check(
    gates(hero("<h1>T</h1><p>" + "word ".repeat(40) + "</p>"), "56").length === 1,
    "gate 56 报出超过 25 词的 hero 正文",
  );
  // 没有 hero 标记就不判：内容型页面本来就不该有 hero，那是结构问题不是文案问题
  check(
    gates(runLayoutChecks([page("<article><h1>T</h1><p>" + "word ".repeat(40) + "</p></article>")]), "56").length === 0,
    "gate 56 不判无 hero 标记的页面（避免误伤长文正文）",
  );
  // 中文按字折算：一个汉字约等于半个英文词
  check(
    gates(hero("<p>" + "这是一个很长的首屏文案".repeat(8) + "</p>"), "56").length === 1,
    "gate 56 对中文按字折算后仍生效",
  );
  // P0.3：Hero 内交互控件（找桩表单/筛选芯片/导航/选择器/label）文本不计入 25 词上限
  const heroWithControls = [
    "<h1>Find fast chargers</h1><p>Real-time stalls.</p>",
    "<nav><a href='#map'>Map View</a><a href='#list'>List View</a></nav>",
    "<form><label>City<select><option>Shanghai Pudong New Area</option><option>Beijing Chaoyang</option><option>Shenzhen Nanshan</option></select></label>",
    "<button type='button'>Supercharger 250kW</button><button type='button'>Available Now</button><button type='button'>Free Parking</button><button type='submit'>Search Nearby Stations</button></form>",
  ].join("");
  check(
    gates(hero(heroWithControls), "56").length === 0,
    "gate 56 剥离 <form>/<button>/<select>/<nav>/<label> 控件文本后不误报",
  );
  // 嵌套同名/异名容器不提前截断 Hero，且内嵌 preview/CTA 不算叙事文案
  check(
    gates(hero(`<div class="badge">New</div><p>${"word ".repeat(40)}</p>`), "56").length === 1,
    "gate 56 遇内嵌 </div> 不提前截断，仍检出超长正文",
  );
  check(
    gates(runLayoutChecks([page(`<div class="hero"><div class="badge">New</div><h1>Fast</h1><p>Short copy.</p><a class="btn" href="#start">Get Started Today Now</a><div class="specimen-shell"><p>${"word ".repeat(35)}</p></div></div>`)]), "56").length === 0,
    "gate 56 嵌套 div hero 中 CTA 按钮与预览标本卡不计入叙事词数",
  );
}

// ---- gate 51：项目级 CSS 汇总判定（不再孤立扫描 .js 模板字符串导致误报）----
{
  const projOk = runLayoutChecks([
    { path: "styles.css", kind: "css", content: "html, body { overflow-x: clip; } h1, .hero-title { overflow-wrap: anywhere; }" },
    { path: "app.js", kind: "other", content: "const tpl = `<style>h1, .hero { font-size: 32px; }</style><h1>Hi</h1>`; function f({ title, hero }) { return title; }" },
  ]);
  check(gates(projOk, "51").length === 0, "gate 51：同工程 .css 已声明 overflow-wrap: anywhere 时不报 .js");

  const jsOnlyDestructure = runLayoutChecks([
    { path: "utils.js", kind: "other", content: "export function render({ title, hero, display }) { return [title, hero, display]; }" },
  ]);
  check(gates(jsOnlyDestructure, "51").length === 0, "gate 51：纯 JS 解构 { title, hero } 不误报");

  const projMissing = runLayoutChecks([
    { path: "styles.css", kind: "css", content: "h1 { font-size: 32px; }" },
    { path: "app.js", kind: "other", content: "const x = 1;" },
  ]);
  check(gates(projMissing, "51").length === 1, "gate 51：工程确无 overflow-wrap: anywhere 时仍在 CSS 报出");
}

process.exit(failed ? 1 : 0);
