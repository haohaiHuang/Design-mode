/**
 * checks/render-static.test.mjs — RND-1 注释定界符自毁 / RND-3 令牌断链（零依赖）
 *
 * 运行: node checks/render-static.test.mjs
 *
 * 为什么单独测：这两条是 design-render 里唯一**不需要浏览器**就能判的部分。
 * 它们的假阴/假阳都很难被肉眼发现 —— 注释自毁会让整段 `:root` 静默失效而页面
 * 只是"配色不对"，断链会让一条声明整条失效而 DevTools 只在补全里提一句。
 * 每条规则都配了"合法写法不报"的反例，防止把正常写法判成 error。
 */
import { checkCommentSelfDestruct, checkTokenLinks, renderStaticFindings } from "./render-static.mjs";

let failed = false;
let total = 0;
const check = (cond, name, detail) => {
  total++;
  console.log(`${cond ? "✅" : "❌"} ${name}${cond || !detail ? "" : `\n     ${detail}`}`);
  if (!cond) failed = true;
};

const ids = (list) => list.map((f) => f.rule);
const lines = (list) => list.map((f) => Number(f.location.split(":")[1]));
const has = (list, rule) => list.some((f) => f.rule === rule);

// ─────────────────────────── RND-1 · 注释定界符自毁 ───────────────────────────

// 反例①：正常注释 + 规则，一条都不该报
const OK_PLAIN = ["/* 说明：主色与留白 */", ":root { --bg: #fff; --space-1: 4px }", ".btn { padding: var(--space-1) }"].join("\n");
check(ids(checkCommentSelfDestruct(OK_PLAIN)).length === 0, "RND-1 正常注释与规则：0 报错");

// 反例②：字符串里的 "/*" 不是注释（TOK-4 同款坑，必须剥字符串）
const OK_STRING_OPEN = '.a::before { content: "/*"; color: red }';
check(ids(checkCommentSelfDestruct(OK_STRING_OPEN)).length === 0, 'RND-1 content:"/*" 字符串不算注释');

// 反例③：字符串里的 "*/" 也不是注释结束符
const OK_STRING_CLOSE = ".a::before { content: '*/ 分隔'; color: red }";
check(ids(checkCommentSelfDestruct(OK_STRING_CLOSE)).length === 0, "RND-1 content:'*/' 字符串不算孤立闭合");

// 反例④：注释里出现引号/撇号，不能把后面的 */ 当字符串吞掉
const OK_QUOTE_IN_COMMENT = ["/* 别写成 “开始” 或 it's 这种 */", ".a { color: red }"].join("\n");
check(ids(checkCommentSelfDestruct(OK_QUOTE_IN_COMMENT)).length === 0, "RND-1 注释内的引号/撇号不影响配对");

// 反例⑤：转义引号
const OK_ESCAPED = '.a::after { content: "\\"/*\\"" }';
check(ids(checkCommentSelfDestruct(OK_ESCAPED)).length === 0, "RND-1 字符串里的转义引号不破坏状态机");

// 真案①：注释内嵌套 /*（CSS 注释不可嵌套）→ 注释提前结束，其后内容变成裸 CSS
const BAD_NESTED = ["/* 页面说明", "   /* 内层补充", "   --bg: #000;", "*/", ":root { --fg: #fff }"].join("\n");
{
  const found = checkCommentSelfDestruct(BAD_NESTED);
  check(has(found, "render-comment-nested"), "RND-1 嵌套 /* → render-comment-nested", ids(found).join(","));
  check(found.every((f) => f.gate === "RND-1" && f.severity === "error"), "RND-1 嵌套判 error");
  check(lines(found).includes(2), `RND-1 位置指向内层 /* 所在行（实际 ${lines(found)}）`);
  check(/提前结束|嵌套/.test(found.find((f) => f.rule === "render-comment-nested")?.message ?? ""), "RND-1 说清现象：嵌套导致注释提前结束");
  check(/删|改/.test(found.find((f) => f.rule === "render-comment-nested")?.message ?? ""), "RND-1 消息给出修法（删内层 /* 或改写法）");
}

// 真案②：未闭合注释，把后面的 :root 整段吞掉
const BAD_SWALLOW_ROOT = [":root { --bg: #fff }", "/* 设计说明", "   :root { --bg: #000; --accent: red }", ".btn { color: var(--accent) }"].join("\n");
{
  const found = checkCommentSelfDestruct(BAD_SWALLOW_ROOT);
  check(has(found, "render-comment-unclosed"), "RND-1 未闭合注释 → render-comment-unclosed", ids(found).join(","));
  const f = found.find((x) => x.rule === "render-comment-unclosed");
  check(/吞/.test(f?.message ?? ""), "RND-1 说清后果：其后内容被吞");
  check(lines(found).includes(2), `RND-1 位置指向未闭合的 /*（实际 ${lines(found)}）`);
}

// 真案③：孤立 */（前面没有配对的开头）—— 注释提前结束后的残骸
const BAD_STRAY = [".a { color: red }", "*/", ".b { color: blue }"].join("\n");
{
  const found = checkCommentSelfDestruct(BAD_STRAY);
  check(has(found, "render-comment-stray-close"), "RND-1 孤立 */ → render-comment-stray-close", ids(found).join(","));
}

// 去重：嵌套 + 其后残骸只报一次（都是同一个原因，别让调用方以为有两处要改）
const BAD_NESTED_PLUS_RESIDUE = ["/* 说明", "   /* 内层", "*/", ".btn { color: red }", "*/"].join("\n");
{
  const found = checkCommentSelfDestruct(BAD_NESTED_PLUS_RESIDUE);
  check(found.length === 1 && found[0].rule === "render-comment-nested", `RND-1 嵌套 + 残骸只报嵌套一条（实际 ${ids(found)}）`);
}

// ─────────────────────────── RND-3 · 令牌断链 ───────────────────────────

// 只定义会被引用的变量：:root 里的死令牌会（正确地）触发 render-var-unused，
// 用它当 fixture 会把「回退不报」的断言带偏。
const ROOT_OK = ":root { --fg: #111 }";

// 反例①②：有定义 → 不报；无定义但有回退 → 不报（回退是合法写法）
check(ids(checkTokenLinks(`${ROOT_OK} .a { color: var(--fg) }`)).length === 0, "RND-3 有定义 → 不报");
check(ids(checkTokenLinks(".a { color: var(--brand, #006FE6) }")).length === 0, "RND-3 var(--x,#fff) 回退 → 不报");
check(ids(checkTokenLinks(".a { color: var(--brand ,  #006FE6 ) }")).length === 0, "RND-3 回退值带空格 → 仍不报");

// 真案④：引用但全文档无定义
{
  const found = checkTokenLinks(`${ROOT_OK} .a { color: var(--brand) }`);
  const f = found.find((x) => x.rule === "render-var-undefined");
  check(has(found, "render-var-undefined"), "RND-3 var(--x) 无定义 → render-var-undefined", ids(found).join(","));
  check(f?.severity === "error", "RND-3 断链判 error");
  check(/--brand/.test(f?.message ?? ""), "RND-3 消息点名变量 --brand");
  check(/回退|定义/.test(f?.message ?? ""), "RND-3 消息给出修法（补回退或补定义）");
}

// 真案⑤：:root 定义但零引用 → info（不拦，只提示冗余）
{
  const found = checkTokenLinks(":root { --unused: 4px; --fg: #111 } .a { color: var(--fg) }");
  const f = found.find((x) => x.rule === "render-var-unused");
  check(has(found, "render-var-unused"), "RND-3 :root 变量零引用 → render-var-unused", ids(found).join(","));
  check(f?.severity === "info", "RND-3 零引用判 info（不拦）");
  check(/--unused/.test(f?.message ?? ""), "RND-3 零引用点名 --unused");
}

// 多行 :root 的行号：必须指向变量所在行，不是 :root 那一行
{
  const found = checkTokenLinks([":root {", "  --unused: 4px;", "  --fg: #111", "}", ".a { color: var(--fg) }"].join("\n"));
  const f = found.find((x) => x.rule === "render-var-unused");
  check(f?.location.endsWith(":2"), `RND-3 多行 :root 的行号指向变量行（实际 ${f?.location}）`);
}

// 反例③：字符串里写 var(--x) 不算引用（否则会把真的零引用洗成"有引用"）
{
  const found = checkTokenLinks(':root { --x: 1px } .a::before { content: "var(--x)" }');
  check(ids(found).filter((r) => r === "render-var-undefined").length === 0, "RND-3 字符串里的 var() 不算引用（不断链）");
  check(has(found, "render-var-unused"), "RND-3 字符串里的 var() 不掩盖零引用", ids(found).join(","));
}

// 反例④：注释里写的 var(--gone) 不算引用，也就不该报「断链」
{
  const found = checkTokenLinks(":root { --x: 1px } /* 旧写法 .a{color:var(--gone)} */ .b { color: red }");
  check(!has(found, "render-var-undefined"), "RND-3 注释里的 var(--gone) 不产生断链", ids(found).join(","));
  check(has(found, "render-var-unused"), "RND-3 注释里的 var() 也不掩盖 --x 零引用", ids(found).join(","));
}

// 反例⑤：sr-only 惯用法（1px + clip）不得被静态规则误伤
// 1px 的豁免在 TOK-4（types.isSrOnlyIdiom）里；这里断言的是静态两条规则对这种惯用法保持沉默
const SR_ONLY =
  ".sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0 }";
{
  const found = renderStaticFindings(SR_ONLY, { file: "sr-only.css" });
  check(found.length === 0, `sr-only 1px 惯用法 0 报错（实际 ${ids(found)}）`);
}

// 干净页面整档：0 finding + 两类规则都能跑
{
  const clean = [
    "/* design-assets · bucket: minimal · source: refero/linear */",
    ":root { --bg: #fff; --fg: #111; --accent: #006FE6; --space-1: 4px }",
    "body { background: var(--bg) }",
    ".btn { padding: var(--space-1); color: var(--fg); background: var(--accent, #006FE6) }",
    ".sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0) }",
  ].join("\n");
  check(renderStaticFindings(clean, { file: "clean.html" }).length === 0, "干净文件：RND-1/RND-3 合计 0 finding");
}

// 契约：finding 结构必须与 design_audit 同形（T4 要直接喂给 verdictOf）
{
  const found = renderStaticFindings(':root{} .a{color:var(--nope)}', { file: "x.css" });
  const f = found[0];
  check(
    f && ["gate", "rule", "severity", "message", "location"].every((k) => k in f),
    "finding 结构与 types.ts 的 Finding 同形",
  );
  check(f?.location === "x.css:1", `location 带文件名与行号（实际 ${f?.location}）`);
  check(total >= 20, "断言数量不少于 20 条");
}

process.exit(failed ? 1 : 0);
