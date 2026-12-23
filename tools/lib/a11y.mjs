/**
 * tools/lib/a11y.mjs — 可访问性纪律检查
 *
 * 覆盖 hallmark gate 26 / 27 / 33 / 39（文本可判定子集）+ DR-A3 ~ DR-A8
 *   （jakub escalation trigger 1 / 3 的机器可判定部分 + craft 段 a11y 项）。
 *   DR-A5 hover 显现未限定输入设备 / DR-A7 无 skip link / DR-A8 正数 tabindex。
 *   DR-A6（hit-area < 24px）**故意不做机器 gate**：需基础样式层叠求解（size + 2×padding），
 *   静态判不准，归 craft 段 🟡 模型判。
 * gate 40-41 对比度在 contrast.ts 单独算。
 */
                                                     
import { loc, grepLines, pageText } from "./types.mjs";
import { extractCss, parseCss } from "./motion.mjs";

/**
 * 取所有开标签的属性文本（元素级判定的底座）。
 * 逐字符扫描并跟踪引号与 `{}` 深度：故 JSX 的 `onClick={() => go()}` 里那个 `>`
 * 不会截断属性文本，属性值里的 `>` 也不会被当成标签结束。
 */
function openTags(content        , tagNames        )                                    {
  const out                                    = [];
  const re = new RegExp(`<(${tagNames})\\b`, "gi");
  for (const m of content.matchAll(re)) {
    let i = m.index  + m[0].length;
    let depth = 0;
    let quote                = null;
    for (; i < content.length; i++) {
      const ch = content[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "{") depth++;
      else if (ch === "}") depth = Math.max(0, depth - 1);
      else if (ch === ">" && depth === 0) break;
    }
    out.push({
      attrs: content.slice(m.index  + m[0].length, i),
      line: content.slice(0, m.index ).split("\n").length,
    });
  }
  return out;
}

export function runA11yChecks(files             )            {
  const findings            = [];
  const isCssFile = (f) => f.kind === "css" || /\.(css|scss|less)$/i.test(f.path);
  const projectCss = files.filter(isCssFile).map((f) => f.content).join("\n");
  const allCssText = [
    projectCss,
    ...files.filter((f) => f.kind === "html").map((f) => extractCss(pageText(f), f.path, f.kind) ?? ""),
  ].join("\n");

  for (const f of files) {
    const c = f.content;
    const scopeText = f.kind === "html" ? `${pageText(f)}\n${projectCss}` : `${pageText(f)}\n${allCssText}`;
    const hasInteractive = /<(button|a\b|input|select|textarea|summary|label\b)/i.test(c);

    // ---- gate 26: 交互元素缺 :focus-visible（启发式：有交互元素但无任何 focus-visible 规则；
    //      页面级与工程级 CSS 汇总判定，支持拆分样式表）----
    if (hasInteractive && !/:focus-visible/.test(scopeText)) {
      findings.push({
        gate: "26",
        rule: "missing-focus-visible",
        severity: "error",
        message: "页面含交互元素但无任何 :focus-visible 规则。键盘用户需要即时焦点指示。",
        location: loc(f.path),
      });
    }

    // ---- gate 27: 动效缺 prefers-reduced-motion（工程级 CSS 汇总判定，支持拆分样式表）----
    const hasMotion = /@keyframes|animation\s*:|transition\s*:/.test(c);
    if (hasMotion && !/prefers-reduced-motion/.test(scopeText)) {
      findings.push({
        gate: "27",
        rule: "missing-reduced-motion",
        severity: "error",
        message: "存在 animation/transition 但无 @media (prefers-reduced-motion: reduce) 回退。每个动效都要有 reduced-motion 版本。",
        location: loc(f.path),
      });
    }

    // ---- gate 33: svg 缺 aria（元素级扫描，支持跨行 <svg\n aria-hidden="true">）----
    for (const tag of openTags(c, "svg")) {
      if (!/aria-label|aria-hidden|role=["']img["']/i.test(tag.attrs)) {
        findings.push({
          gate: "33",
          rule: "svg-missing-aria",
          severity: "warn",
          message: "<svg> 缺 aria-label 或 aria-hidden=\"true\"。装饰性 SVG 必须显式隐藏或命名。",
          location: loc(f.path, tag.line),
        });
      }
    }

    // ---- gate 39: input 态（启发式子集）----
    const hasInput = /<(input|textarea|select)\b/i.test(c);
    if (hasInput) {
      // 39a: 焦点环用 border 而非 outline
      const focusUsesBorder = /:focus[^}]{0,200}?border\s*:/i.test(c) && !/:focus[^}]{0,200}?outline\s*:/.test(c);
      if (focusUsesBorder) {
        findings.push({
          gate: "39",
          rule: "focus-ring-from-border",
          severity: "warn",
          message: "焦点态通过 border 实现（应 outline: 2px solid var(--color-focus) + outline-offset），border 变化会移动布局。",
          location: loc(f.path),
        });
      }
      // 39b: disabled 只靠 opacity
      const disablesByOpacityOnly = /:disabled[^{]*\{[^}]*opacity\s*:/i.test(c) && !/:(disabled|disabled)[^{]*\{[^}]*(cursor\s*:\s*not-allowed|aria-disabled)/i.test(c);
      if (disablesByOpacityOnly) {
        findings.push({
          gate: "39",
          rule: "disabled-opacity-only",
          severity: "warn",
          message: "disabled 仅靠 opacity。需要三通道：opacity + cursor: not-allowed + disabled 属性。",
          location: loc(f.path),
        });
      }
    }

    // ---- gate DR-A3: 交互控件无 accessible name（jakub escalation trigger 1）----
    // 有界匹配 [\s\S]{0,600}? 防回溯与跨元素误配。JSX 内插文本（{t('close')}）去标签后仍非空 → 不报。
    for (const m of c.matchAll(/<(button|a)\b([^>]*)>([\s\S]{0,600}?)<\/\1\s*>/gi)) {
      const [, tag, attrs, inner] = m;
      if (tag.toLowerCase() === "a" && !/\bhref\s*=/.test(attrs)) continue; // 无 href 的 <a> 不是控件
      // 必须是非空值：title="" / aria-label="" 不算命名。引号值或 JSX 表达式（{t('close')}）均可。
      if (/\b(aria-label|aria-labelledby|title)\s*=\s*(\{[^}]+\}|["'][^"']+["'])/.test(attrs)) continue;
      if (/\bhidden\b|aria-hidden\s*=\s*"true"/.test(attrs)) continue;
      if (inner.replace(/<[^>]*>/g, "").replace(/&nbsp;|\s/g, "")) continue; // 有可见文本
      if (/<img\b[^>]*\balt\s*=\s*["'][^"']+["']/i.test(inner)) continue; // <img alt="Close">
      if (/<svg\b[^>]*aria-label\s*=/i.test(inner)) continue;
      findings.push({
        gate: "DR-A3",
        rule: "control-missing-accessible-name",
        severity: "error",
        message: `<${tag}> 无 accessible name（内部无文本、无 aria-label/title/命名图片）。图标按钮必须命名，否则屏幕阅读器只读 “button”。`,
        location: loc(f.path),
      });
    }

    // ---- gate DR-A4: 非原生元素绑定点击，且无 role/tabindex → 键盘不可达（jakub trigger 3）----
    // **元素级**判定：按开标签逐个取属性文本后判定（2026-09-30 起）。
    // 旧版按行扫：命中行里只要出现 role/tabindex 就整行 continue，于是 minified 的单行 HTML 会整片漏报。
    // 有 role 或 tabindex 的降级为「可键盘到达」（另属 craft 🔴），此处只拦真正指针独占的情形。
    // 事件绑定判定：不能用 `\b` 前缀——`@` 是非词字符，`\b@click` 永远不成立（Vue 模板会整片漏报）；
    // 反向用否定式后顾排除 `data-onclick`（那是数据属性，不是事件绑定）。
    const CLICK_ATTR = /(?<![-\w])(?:@click|onclick)\s*=/i;
    // role/tabindex 判定：同理排除 `data-tabindex="x"`（那不是可键盘到达的凭据）。
    const KEYBOARD_ATTR = /(?<![-\w])(?:role\s*=|tabindex\b)/i;
    for (const tag of openTags(c, "div|span|li|td")) {
      if (!CLICK_ATTR.test(tag.attrs)) continue;
      if (KEYBOARD_ATTR.test(tag.attrs)) continue;
      findings.push({
        gate: "DR-A4",
        rule: "non-native-interactive",
        severity: "error",
        message: "非原生元素绑定了点击事件但无 role/tabindex —— 键盘与屏幕阅读器完全不可达，且不支持 Cmd/Ctrl/中键。用 <button>（动作）或 <a href>（导航）。",
        location: loc(f.path, tag.line),
      });
    }

    // ---- gate DR-A8: 正数 tabindex（craft 段：tabindex 只用 0/-1）----
    // 正数 tabindex 把元素提到 DOM 顺序之外，键盘顺序随数字大小漂移，几乎无合法用法。
    for (const ln of grepLines(c, /tabindex\s*=\s*["'{]?\s*[1-9]/i)) {
      findings.push({
        gate: "DR-A8",
        rule: "positive-tabindex",
        severity: "error",
        message: `正数 tabindex（第 ${ln} 行）。它把元素提到 DOM 顺序之外，键盘 Tab 顺序会按数字大小漂移。只用 tabindex="0"（可聚焦）或 "-1"（程序聚焦）。`,
        location: loc(f.path, ln),
      });
    }

    // ---- gate DR-A7: 有 <nav> 但无 skip link（WCAG 2.4.1 bypass blocks）----
    if (/<nav\b|role\s*=\s*["']navigation/i.test(c)) {
      const hasSkip =
        /skip[-_ ]?to[-_ ]?(?:content|main)|skip[-_ ]?link|\.skip[-_]|href\s*=\s*["']#(?:main|content|maincontent)\b/i.test(c);
      if (!hasSkip) {
        findings.push({
          gate: "DR-A7",
          rule: "missing-skip-link",
          severity: "warn",
          message: "页面有 <nav> 但无 skip-to-content 链接。键盘用户每次跳转都要重新 Tab 过整个导航。",
          location: loc(f.path),
        });
      }
    }

    // ---- gate DR-A5: :hover 改变可见性/几何但未限定输入设备 ----
    // 只拦「靠 hover 显现」的规则（改 opacity/visibility/display/transform/尺寸）；
    // 纯变色/加下划线的 hover 在触屏上不触发也无害，不报（否则满屏噪音）。
    const cssA5 = extractCss(c, f.path, f.kind);
    if (cssA5) {
      const HOVER_REVEAL = /(?:^|[;{\s])(opacity|visibility|display|transform|height|max-height|width|max-width)\s*:/i;
      const bare = parseCss(cssA5).rules.filter(
        (r) => /:hover/.test(r.selector) && HOVER_REVEAL.test(r.decls) && !r.at.some((a) => /hover\s*:\s*(hover|none)/i.test(a)),
      );
      if (bare.length) {
        findings.push({
          gate: "DR-A5",
          rule: "hover-reveal-without-hover-media",
          severity: "warn",
          message: `${bare.length} 条 :hover 规则改变了可见性/几何（${bare.slice(0, 3).map((r) => r.selector).join("、")}${bare.length > 3 ? " …" : ""}）但未包 @media (hover: hover)。触屏上这些悬停态会粘住且无法取消。`,
          location: loc(f.path, bare[0].line),
        });
      }
    }
  }

  return findings;
}
