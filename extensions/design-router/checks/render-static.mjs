/**
 * checks/render-static.mjs — design-render 的静态层判定（纯函数，零依赖）
 *
 * 只放**不需要浏览器**就能判的规则：
 *   RND-1 注释定界符自毁   CSS 注释不可嵌套；嵌套或未闭合会让后面的规则静默失效
 *   RND-3 令牌断链         var(--x) 引用但全文档无 --x: 定义；:root 定义但零引用（info）
 *
 * 为什么单独成文件：RND-2/4/6/7 必须在真实渲染里取 getBoundingClientRect / document.fonts，
 * 而这两条只看文本。分开后规则可以在没有浏览器的机器上跑回归（T3 的静态层），
 * 也让"渲染坏 vs 文本坏"在结论里能分清 —— HANDOFF §9 记过：两轮 critic 都没看出注释自毁。
 *
 * 判据编号与档位沿用 tools/lib/types.mjs 的 Finding 结构，便于 T4 直接喂 verdictOf。
 */

// 与 tools/lib/types.mjs 的 loc() 同义；此处本地实现，避免去 import 一份只在这里用到的共享函数
const loc = (file, line) => (line ? `${file}:${line}` : file);

const LINE_START = (text) => {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return starts;
};

const lineAt = (starts, index) => {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= index) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
};

/** 跳过一段字符串（含转义），返回第一个引号之后的位置；未闭合则返回 length */
function skipString(text, i) {
  const quote = text[i];
  let j = i + 1;
  while (j < text.length) {
    if (text[j] === "\\") {
      j += 2;
      continue;
    }
    if (text[j] === quote) return j + 1;
    j++;
  }
  return text.length;
}

/**
 * 单趟状态机：CODE / COMMENT / STRING。
 *
 * 必须单趟且带状态，不能"先剥注释再剥字符串"—— `content:"/*"` 里的 `/*`
 * 和注释里的 `"` 会互相污染（HANDOFF §9 的同类坑：TOK-4 曾因不剥字符串误报裸 hex）。
 *
 * @returns {{comments: {start:number,end:number,closed:boolean}[], strings: {start:number,end:number}[],
 *            nested: {index:number,line:number}[], stray: {index:number,line:number}[]}}
 */
// 输入前提：文本按 CSS 词法扫描（HTML 整页应先剥掉 <script>）。
// 否则 JS 行注释里若出现孤立的 /* 会被当成 CSS 注释开头 —— 这是本函数唯一的已知误判来源，
// 交给 T4 在组装页面文本时处理（它本来就要按"样式相关的部分"取文本）。
export function scanCss(text) {
  const starts = LINE_START(text);
  const comments = [];
  const strings = [];
  const nested = [];
  const stray = [];
  let commentStart = -1;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];

    if (commentStart < 0) {
      if (ch === "/" && text[i + 1] === "*") {
        commentStart = i;
        i += 2;
        continue;
      }
      // 前面没有 /* 的 */：浏览器会跳过下一条规则，是注释提前结束后的典型残骸
      if (ch === "*" && text[i + 1] === "/") {
        stray.push({ index: i, line: lineAt(starts, i) });
        i += 2;
        continue;
      }
      if (ch === '"' || ch === "'") {
        const end = skipString(text, i);
        strings.push({ start: i, end });
        i = end;
        continue;
      }
      i++;
      continue;
    }

    // 注释内：只认 /* 与 */，引号在这里只是普通字符
    if (ch === "*" && text[i + 1] === "/") {
      comments.push({ start: commentStart, end: i + 2, closed: true });
      commentStart = -1;
      i += 2;
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      nested.push({ index: i, line: lineAt(starts, i) });
      i += 2;
      continue;
    }
    i++;
  }
  if (commentStart >= 0) comments.push({ start: commentStart, end: text.length, closed: false });
  return { comments, strings, nested, stray };
}

/** 把若干区间替换成空格（保留换行）—— 行号/列号与原文一致 */
function blankSpans(text, spans) {
  if (!spans.length) return text;
  const chars = text.split("");
  for (const { start, end } of spans) {
    for (let i = start; i < end && i < chars.length; i++) if (chars[i] !== "\n") chars[i] = " ";
  }
  return chars.join("");
}

/**
 * RND-1 · 注释定界符自毁
 *
 * 三种病灶，按可操作性分开报：
 *   1. 嵌套的开注释符       —— 作者以为注释能嵌套；实际第一处闭注释符就结束，之后的内容变成裸 CSS
 *   2. 未闭合的开注释符     —— 其后的规则全被吞（`:root` 被吞是最常见的"改不动的配色"）
 *   3. 孤立的闭注释符       —— 通常就是第 1 条的残骸，所以有嵌套时不再重复报
 *
 * 注意：本文档注释里故意不写那两个定界符本身 —— 写出来就会在这里复现同一种自毁（踩过）。
 */
export function checkCommentSelfDestruct(text, { file = "-" } = {}) {
  const { comments, nested, stray } = scanCss(text);
  const starts = LINE_START(text);
  const out = [];
  const push = (rule, severity, message, line) =>
    out.push({ gate: "RND-1", rule, severity, message, location: loc(file, line) });

  for (const n of nested) {
    push(
      "render-comment-nested",
      "error",
      "CSS 注释不可嵌套：注释内又出现了 /* → 注释在下一个 */ 处提前结束，其后的声明变成裸 CSS（或被吞）→ 删掉内层的 /*，或把内层内容写成不带定界符的说明",
      n.line,
    );
  }

  for (const c of comments) {
    if (c.closed) continue;
    const line = lineAt(starts, c.start);
    const tail = text.slice(c.start);
    const victim = /:root\b/.test(tail)
      ? ":root（整段变量定义被吞，页面会全量回落到默认值）"
      : /[{;]/.test(tail)
        ? "其后的 CSS 规则"
        : "其后的内容";
    push(
      "render-comment-unclosed",
      "error",
      `未闭合的 /* 从第 ${line} 行一直吃到文件末尾 → ${victim} 被吞 → 补上结束的 */，或删掉这段注释`,
      line,
    );
  }

  // 有嵌套时，孤立 */ 就是同一处自毁的残骸，不再重复报（否则一处笔误报两条）
  if (nested.length === 0) {
    for (const s of stray) {
      push(
        "render-comment-stray-close",
        "error",
        "孤立的 */（前面没有配对的 /*）→ 浏览器会跳过紧随的一条规则 → 删掉这个 */，并检查它前面多出来的 /*",
        s.line,
      );
    }
  }

  return out;
}

const VAR_DEF = /(--[A-Za-z0-9_-]+)\s*:/g;
const VAR_USE = /\bvar\(\s*(--[A-Za-z0-9_-]+)\s*(,)?/gi;

/**
 * RND-3 · 令牌断链
 *
 * 定义集合按"只剥注释"扫（`:root` 之外还有 style="--x:1" 这种行内定义）；
 * 引用集合按"剥注释 + 剥字符串"扫（`content:"var(--x)"` 不是引用）。
 * 两者口径不同是刻意的 —— 统一口径必然一边误报一边漏报。
 *
 * 不能报的两类合法写法：
 *   var(--x, #fff)   有回退，变量缺失时仍能算出值
 *   var(--x) 有定义  正常
 */
export function checkTokenLinks(text, { file = "-" } = {}) {
  const scan = scanCss(text);
  const starts = LINE_START(text);
  const noComments = blankSpans(text, scan.comments);
  const noStrings = blankSpans(noComments, scan.strings);
  const out = [];
  const push = (rule, severity, message, line) =>
    out.push({ gate: "RND-3", rule, severity, message, location: loc(file, line) });

  // 定义：全文任意位置（:root / 选择器 / style 属性）
  const defined = new Set();
  for (const m of noComments.matchAll(VAR_DEF)) defined.add(m[1]);

  // 引用：剥掉字符串后才算数
  const used = new Set();
  const seen = new Set();
  for (const m of noStrings.matchAll(VAR_USE)) {
    const name = m[1];
    const hasFallback = Boolean(m[2]);
    used.add(name);
    if (defined.has(name) || hasFallback) continue;
    // 同一个未定义变量只报一次（多行重复引用是同一个修法）
    if (seen.has(name)) continue;
    seen.add(name);
    push(
      "render-var-undefined",
      "error",
      `var(${name}) 引用但全文没有 ${name}: 定义，也没给回退 → 这条声明整条失效（浏览器直接丢弃）→ 补上 ${name} 的定义，或写成 var(${name}, <回退值>)`,
      lineAt(starts, m.index ?? 0),
    );
  }

  // :root 定义但零引用 → 冗余（info，不拦）
  const rootDefs = new Map();
  for (const m of noComments.matchAll(/:root\s*\{([^{}]*)\}/g)) {
    // 块内容的绝对起点 = 匹配起点 + "{" 的位置 + 1；直接用匹配起点会把行号报到 :root 那一行
    const blockStart = (m.index ?? 0) + m[0].indexOf("{") + 1;
    for (const d of m[1].matchAll(VAR_DEF)) {
      const name = d[1];
      if (!rootDefs.has(name)) rootDefs.set(name, lineAt(starts, blockStart + d.index));
    }
  }
  for (const [name, line] of rootDefs) {
    if (used.has(name)) continue;
    push("render-var-unused", "info", `${name} 在 :root 里定义但全文零引用 → 死令牌（换桶时容易带着走）→ 删掉它，或真的用起来`, line);
  }

  return out;
}

/** RND-1 + RND-3 一次跑完（T4 的 render 流程会直接调这个） */
export function renderStaticFindings(text, { file = "-" } = {}) {
  return [...checkCommentSelfDestruct(text, { file }), ...checkTokenLinks(text, { file })];
}
