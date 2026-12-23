/**
 * tools/lib/layout.mjs — 布局/视觉纪律检查
 *
 * 覆盖 hallmark gate 2 / 10 / 14 / 24 / 34 / 50 / 51 + design-mode 环节4 圆角/渐变扫描。
 * 全部为文本可判定；渲染类（gate 6/35/36/44/45）不在本模块。
 */
                                                     
import { loc, grepLines, pageText, collectCssVars, propValueSpan, resolveVar, isSrOnlyIdiom } from "./types.mjs";
import { extractCss, parseCss, kfSteps, ACCORDION_SEL } from "./motion.mjs";
import { RADIUS_PX, RADIUS_STEPS } from "./value-domain.mjs";

const SPACING_OK = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 56, 64, 72, 80, 96, 128, 160, 192];
// 4pt 刻度只管**布局级**间距；< 8px 属元件内微调（徽标内边距、光学对齐、hairline 配套），不判违规。
// 早期版本把 2/3/5/6px 也报 warn —— 2026-09-30 真实产物上一次跑出 24 条同类噪音，把唯一的 error 淹了。
const MICRO_SPACING_MAX = 8;
// 档位不在这里手写：唯一真源是 value-domain.mjs（ADR-0002 的封闭枚举）。
// 曾经这份集合写 0/2/4/8/12/16/24/32/999，与 value-domain 漂移，导致 design_audit
// 放行 16px 而 tools/check.mjs 报越界——同一份产物两个结论。
const RADIUS_OK = new Set(RADIUS_PX);

/** 去查询串/片段与 ./ 前缀，供跨文件比较 */
const bare = (t        ) => (t.split(/[?#]/)[0] || "").replace(/^\.\//, "");
const base = (t        ) => t.split("/").pop() || t;

/**
 * 本次扫描看不到的样式依赖。
 * 起因：令牌常写在 @import 进来的 base/tokens.css 里，单文件或部分目录扫描时解析不到，
 * 会把 `var(--space-4)` 误判成「未定义」（真机 F1）。
 * 只算 @import——`<link>` 已由 readLinkedCss 读入合并，算进来会把真实的未定义变量一起吞掉。
 * 沿扫描集内的 @import 展开一层：覆盖 a.html → base.css → @import tokens.css。
 */
function outsideOf(c        , scanned             , byBase                     )           {
  const out = new Set        ();
  const walk = (src        , depth        ) => {
    for (const m of src.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/gi)) {
      const ref = bare(m[1]);
      if (!ref || /^(https?:)?\/\//i.test(ref) || ref.startsWith("data:")) continue;
      const b = base(ref);
      if (!scanned.has(b)) out.add(ref);
      else if (depth > 0) {
        const inner = byBase.get(b);
        if (inner) walk(inner, depth - 1);
      }
    }
  };
  walk(c, 1);
  return [...out];
}

export function runLayoutChecks(files             )            {
  const findings            = [];
  const isPage = files.some((f) => f.kind === "html" || /\.html?$/.test(f.path));
  const isCssFile = (f) => f.kind === "css" || /\.(css|scss|less)$/i.test(f.path);
  const projectCss = files.filter(isCssFile).map((f) => f.content).join("\n");
  const allCssText = [
    projectCss,
    ...files.filter((f) => f.kind === "html").map((f) => extractCss(pageText(f), f.path, f.kind) ?? ""),
  ].join("\n");
  const vars = collectCssVars(files);
  // 扫单文件时看不到 @import / <link> 进来的样式：链式令牌会被误判成「未定义」（真机 F1 报告：
  // a.html 单扫报 --space-* 未定义，浏览器实测正常）。依赖未纳入扫描集 → 不判变量，避免假警报。
  const scanned = new Set(files.map((f) => base(bare(f.path))));
  const byBase = new Map(files.map((f) => [base(bare(f.path)), f.content]));
  const reportedOutside = new Set        ();

  for (const f of files) {
    const c = f.content;

    // ---- gate 2: 渐变（含 gradient-text）----
    // 渐变文字的判据只有一条：**同一条规则块内**出现 background-clip: text（含 -webkit- 前缀）。
    // 早期版本把「background-image: <渐变>」也算成渐变文字并报 error，于是把斜纹/纹理背景误报成
    // 渐变文字（2026-09-30 真实产物复盘：一处 repeating-linear-gradient 纹理被判 error）。
    // 纹理/背景渐变保留 warn（需约束集背书），只有 clip:text 惯用法才是 error。
    // 已知代价（与 DSH 同码）：块定位是**文本层面**的（不看声明语法）——单行写多条规则（minified）
    // 或 `@media {` 会把块边界放宽到整行/整个媒体块，可能多算。可接受：宁可多报 warn，不可放过真 clip:text。
    const cssLines = c.split("\n");
    const ruleBlockAt = (ln        ) => {
      let s = ln - 1;
      let e = ln - 1;
      while (s > 0 && !cssLines[s].includes("{")) s--;
      while (e < cssLines.length - 1 && !cssLines[e].includes("}")) e++;
      return cssLines.slice(s, e + 1).join("\n");
    };
    for (const ln of grepLines(c, /(linear|radial|conic)-gradient|background-clip\s*:\s*text/i)) {
      const isText = /(-webkit-)?background-clip\s*:\s*text/i.test(ruleBlockAt(ln));
      findings.push({
        gate: "2",
        rule: "gradient",
        severity: isText ? "error" : "warn",
        message: isText
          ? "渐变文字（background-clip: text + gradient）。任何流派都禁止渐变文字。"
          : "检测到渐变（背景或纹理）。背景/纹理渐变需有约束集背书；渐变文字另有判定。",
        location: loc(f.path, ln),
      });
    }

    // ---- gate 10: transition: all ----
    for (const ln of grepLines(c, /transition\s*:\s*all|transition-all/i)) {
      findings.push({
        gate: "10",
        rule: "transition-all",
        severity: "warn",
        message: "transition: all / transition-all。必须指定具体属性（如 transition: color .2s）。",
        location: loc(f.path, ln),
      });
    }

    // ---- gate 14: 动画布局属性 ----
    // 走 motion.ts 的 CSS 解析（而非裸正则），掉两个漏报：
    //   ① 只认 `transition-property:`，漏掉 `transition: width .2s` 简写
    //   ② `@keyframes ... \{([^}]*)\}` 只吃到第一帧，`to` 帧里的布局属性全漏
    // 另加 craft 段豁免：height 用于 accordion 是允许的。`(?<!border-)` 防 `border-left-color` 误报。
    {
      const css14 = extractCss(c, f.path, f.kind);
      if (css14) {
        const { rules: rs14, keyframes: kf14 } = parseCss(css14);
        const LAYOUT_PROPS = /(?<!border-)\b(width|height|top|left|margin|padding)\b/i;
        const push14 = (what        , line        ) =>
          findings.push({
            gate: "14",
            rule: "animate-layout-prop",
            severity: "warn",
            message: `${what}（width/height/top/left/margin/padding 触发 layout 与整层 repaint）。改动画 transform/opacity（clip-path 可豁免）。`,
            location: loc(f.path, line),
          });
        for (const r of rs14) {
          const decl =
            (r.decls.match(/(?:^|[;{\s])transition\s*:\s*([^;}]+)/i)?.[1] ?? "") +
            " " +
            (r.decls.match(/transition-property\s*:\s*([^;}]+)/i)?.[1] ?? "");
          const hit = decl.match(LAYOUT_PROPS);
          if (!hit) continue;
          if (hit[1].toLowerCase() === "height" && ACCORDION_SEL.test(r.selector)) continue; // height 仅 accordion
          push14(`<${r.selector}> 过渡动画布局属性 ${hit[1]}`, r.line);
        }
        for (const kf of kf14) {
          const hit = kfSteps(kf.body).map((s) => s.decls).join(" ").match(LAYOUT_PROPS);
          if (!hit) continue;
          if (hit[1].toLowerCase() === "height" && ACCORDION_SEL.test(kf.name)) continue;
          push14(`动画 <${kf.name}> 帧内动画布局属性 ${hit[1]}`, kf.line);
        }
      }
    }

    // ---- gate 24: 非 4pt 间距 ----
    // 只判定 padding / gap / margin **自身的值片段**（原先按整行抓所有 Npx，会把同一行
    // border:1px 的 1px 算成间距违规）；sr-only 惯用法（width/height:1px + 隐藏）整行豁免。
    for (const prop of ["padding", "gap", "margin"]) {
      for (const ln of grepLines(c, new RegExp(`(?:^|[;{\\s])${prop}\\s*:`, "i"))) {
        const line = c.split("\n")[ln - 1];
        if (isSrOnlyIdiom(line)) continue;
        const span = propValueSpan(line, prop);
        if (!span) continue;
        const vals = span.match(/(\d{1,3})px/g);
        if (!vals) continue;
        const bad = vals.filter((v) => {
          const n = parseInt(v);
          return n !== 0 && n >= MICRO_SPACING_MAX && !SPACING_OK.includes(n);
        });
        if (bad.length) {
          findings.push({
            gate: "24",
            rule: "off-scale-spacing",
            severity: "warn",
            message: `间距值不在 4pt 刻度上：${bad.join(", ")}（--space-* 令牌或多 4 倍数）。`,
            location: loc(f.path, ln),
          });
        }
      }
    }

    // ---- gate 34: 缺 overflow-x: clip（页面级，含外链样式表与同工程 CSS）----
    if (f.kind === "html" && !/overflow-x\s*:\s*clip/i.test(`${pageText(f)}\n${projectCss}`)) {
      findings.push({
        gate: "34",
        rule: "missing-overflow-x-clip",
        severity: "error",
        message: "页面未见 overflow-x: clip（html 和 body 都要，用 clip 不用 hidden）。320-1920px 无水平滚动是硬要求。",
        location: loc(f.path),
      });
    }

    // ---- gate 50: grid 1fr 无 minmax 且含图片 ----
    if (f.kind !== "html" && /<img|<picture/i.test(c)) {
      for (const ln of grepLines(c, /grid-template-columns\s*:[^;]*\b1fr\b/i)) {
        const line = c.split("\n")[ln - 1];
        if (!/minmax\(0\s*,\s*1fr\)/.test(line)) {
          findings.push({
            gate: "50",
            rule: "grid-track-plain-1fr",
            severity: "warn",
            message: "含图片的 grid 轨道用了裸 1fr（应 minmax(0, 1fr)），手机上会被图片固有宽度撑破。",
            location: loc(f.path, ln),
          });
        }
      }
    }

    // ---- gate 51: display 标题缺 overflow-wrap（页面/工程级，含外链与同工程样式表）----
    const pageC = f.kind === "html" ? pageText(f) : c;
    const isHtmlOrCss = f.kind === "html" || isCssFile(f);
    const extractedOtherCss = isHtmlOrCss ? "" : (extractCss(c, f.path, f.kind) ?? "");
    const hasDisplayHead = isHtmlOrCss
      ? /(h1|hero|display|title)[\w-]*\s*[,{]/i.test(pageC)
      : /(h1|hero|display|title)[\w-]*\s*[,{]/i.test(extractedOtherCss) ||
        /<h1\b|<[^>]*\b(?:class|className)\s*=\s*["'][^"']*(?:hero|display|title)/i.test(c);
    const wrapScope = f.kind === "html" ? `${pageC}\n${projectCss}` : `${pageC}\n${allCssText}`;
    if (hasDisplayHead && !/overflow-wrap\s*:\s*anywhere/i.test(wrapScope)) {
      findings.push({
        gate: "51",
        rule: "missing-overflow-wrap",
        severity: "warn",
        message: "存在 display 级标题但未见 overflow-wrap: anywhere（长词/连字符会溢出视口）。",
        location: loc(f.path),
      });
    }

    // ---- DR 环节4: 圆角档位扫描 ----
    for (const ln of grepLines(c, /border-radius\s*:\s*([^;]+)/i)) {
      const line = c.split("\n")[ln - 1];
      const m = line.match(/border-radius\s*:\s*([^;]+)/i);
      if (!m) continue;
      const vals = m[1].split(/\s+/).map((v) => v.trim());
      const bad = [];
      for (const v of vals) {
        if (v.endsWith("%")) continue;
        // 解析一层 var(--x)：token 引用是约束集要求，不对令牌本身判档位异常；
        // 解析不出（链式 var / 无 fallback）则跳过，不误报。
        const resolved = v.includes("var(") ? resolveVar(v, vars) : v;
        if (resolved === null) continue;
        const n = parseFloat(resolved);
        if (Number.isNaN(n)) continue;
        if (RADIUS_OK.has(n)) continue;
        bad.push(resolved === v ? v : `${v} = ${resolved}`);
      }
      if (bad.length) {
        findings.push({
          gate: "DR-4",
          rule: "radius-off-scale",
          severity: "info",
          message: `border-radius 档位异常：${bad.join(", ")}（允许 ${RADIUS_STEPS.join(" / ")}）。`,
          location: loc(f.path, ln),
        });
      }
    }

    // ---- DR-5: 注释定界符自毁 / 未定义的 CSS 变量（渲染核对才能发现的静态盲区）----
    // 实测教训：注释里再写一个 `/*` 会让第一个 `*/` 提前闭合，把后面的 `:root` 一起吞掉，
    // 全页令牌失效（标题回退 Times、按钮透明），而所有文本类检查都看不出来。
    if (f.kind === "html" || f.kind === "css") {
      const raw = f.raw ?? c;
      const opens = (raw.match(/\/\*/g) ?? []).length;
      const closes = (raw.match(/\*\//g) ?? []).length;
      if (opens > closes) {
        findings.push({
          gate: "DR-5",
          rule: "comment-unterminated",
          severity: "error",
          message: `CSS 注释定界符未闭合（/* ${opens} 个 vs */ ${closes} 个）：注释会一直吃到文件尾，其后的 :root 与规则全部失效——渲染核对才能发现，静态扫描看不见。`,
          location: loc(f.path),
        });
      }
    }
    // 用 pageText：html 的 <link> 样式已被 readLinkedCss 读入合并，其内部的 @import 才要继续追
    const outside = outsideOf(pageText(f), scanned, byBase);
    const key = outside.join(",");
    if (outside.length && !reportedOutside.has(key)) {
      reportedOutside.add(key);
      findings.push({
        gate: "DR-5",
        rule: "vars-unverifiable-import",
        severity: "info",
        message: `引用了未纳入本次扫描的样式（${outside.join(", ")}）：其中定义的 CSS 变量不在扫描集内，故不判「未定义变量」（避免假警报）。要看全量就把这些文件一起作为目标。`,
        location: loc(f.path),
      });
    }
    // ---- gate 56: hero 正文过长（Gemini §2「首屏文案要短」，纯文本可判）----
    // 只认显式 hero 标记：class/id 含 hero/banner/masthead 的元素（或其直接子级段落）。
    // 没有 hero 标记就不判——内容型页面本来就不该有 hero，那种情况是结构问题，不在这里管。
    // shortcut: 属性值里含 '>' 的极端写法（如 data-x="a>b" 后接 class="hero"）会匹配不到；
    //           真实页面极少这么写，等真出现漏报再换解析器。
    {
      const findClosing = (html, innerStart, tag, maxLen = 8000) => {
        const scanEnd = Math.min(html.length, innerStart + maxLen);
        const tagRe = new RegExp(`<(\\/)?${tag}\\b[^>]*>`, "gi");
        tagRe.lastIndex = innerStart;
        let depth = 1;
        let m;
        while ((m = tagRe.exec(html)) && m.index < scanEnd) {
          if (m[1]) {
            depth--;
            if (depth === 0) return m.index;
          } else if (!m[0].endsWith("/>")) {
            depth++;
          }
        }
        return -1;
      };
      const raw = f.content || "";
      const start = /<(section|div|header)\b[^>]*(?:class|id)\s*=\s*["'][^"']*(?:hero|banner|masthead)[^"']*["'][^>]*>/i.exec(raw);
      let heroInner = null;
      if (start) {
        const tag = start[1].toLowerCase();
        const innerStart = start.index + start[0].length;
        const closeIdx = findClosing(raw, innerStart, tag);
        heroInner = closeIdx >= 0 ? raw.slice(innerStart, closeIdx) : raw.slice(innerStart, Math.min(raw.length, innerStart + 8000));
      }
      if (heroInner !== null) {
        // 剥离交互控件、CTA 按钮链接、内嵌标本/预览组件与非可见块，只统计 Hero 叙事正文词数
        let cleaned = heroInner;
        const PREVIEW_TAG = /<(div|aside|section|figure)\b[^>]*(?:specimen|mockup|preview|widget)[^>]*>/i;
        for (;;) {
          const pm = PREVIEW_TAG.exec(cleaned);
          if (!pm) break;
          const innerAt = pm.index + pm[0].length;
          const closeAt = findClosing(cleaned, innerAt, pm[1].toLowerCase(), 8000);
          if (closeAt < 0) break;
          const closeEnd = cleaned.indexOf(">", closeAt);
          cleaned = cleaned.slice(0, pm.index) + " " + cleaned.slice(closeEnd >= 0 ? closeEnd + 1 : closeAt);
        }
        const STRIP_CONTROLS = /<(style|script|svg|form|nav|button|select|label|textarea|datalist|figure)\b[^>]*>[\s\S]*?<\/\1>|<a\b[^>]*class\s*=\s*["'][^"']*(?:btn|button|cta)[^"']*["'][^>]*>[\s\S]*?<\/a>/gi;
        let prev;
        do {
          prev = cleaned;
          cleaned = cleaned.replace(STRIP_CONTROLS, " ");
        } while (cleaned !== prev);
        const body = cleaned
          .replace(/<[^>]+>/g, " ")
          .replace(/&[a-z#0-9]+;/gi, " ");
        const words = body.trim().split(/\s+/).filter(Boolean);
        // 中文按字算：一个汉字约等于一个英文词的信息量
        const cjk = (body.match(/[\u4e00-\u9fff]/g) || []).length;
        const effective = words.length + Math.floor(cjk / 2);
        if (effective > 25) {
          findings.push({
            gate: "56",
            rule: "hero-copy-too-long",
            severity: "warn",
            message: `hero 区正文约 ${effective} 词（含中文折算），超过 25 词上限。首屏文案一长，显示字号就撑不起来，"大字号做视觉"这条路被堵死。压到 1–2 行短句，其余下沉到下面的 section。`,
            location: loc(f.path, 1),
          });
        }
      }
    }

    if (!outside.length)
    for (const ln of grepLines(c, /var\(\s*--[a-z0-9-]+/i)) {
      const vLine = c.split("\n")[ln - 1];
      for (const m of vLine.matchAll(/var\(\s*--([a-z0-9-]+)\s*(,)?/gi)) {
        const name = m[1].toLowerCase();
        if (vars.has(name) || m[2]) continue;
        findings.push({
          gate: "DR-5",
          rule: "undefined-css-var",
          severity: "warn",
          message: `引用了未定义的 CSS 变量 --${name}（且无 fallback）：该条声明会整条失效，渲染结果与代码意图不一致。`,
          location: loc(f.path, ln),
        });
      }
    }
  }

  return findings;
}
