/**
 * checks/design-render.test.mjs — design-render 的纯逻辑层（零依赖、**不需要浏览器**）
 *
 * 运行: node checks/design-render.test.mjs
 *
 * 为什么把判定拆成纯函数：RND-2/4/6/7 的真值来自 getBoundingClientRect / document.fonts，
 * 但"什么算缺陷"不该只有开机才可测。浏览器一侧只负责采集快照（元素的 right、祖先的
 * overflowX/scrollWidth、字体宽度），这里根据快照判档 —— 于是 clip 与 scroll-ok 的
 * 差异能在无浏览器机器上回归，真浏览器结论另由 `design-render.mjs --selftest` 钉。
 *
 * verdict 不另造词表：直接 import checks/types.ts 的 verdictOf 做等式比对。
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import {
  SIZES,
  RULES,
  MIN_COLORS,
  parseArgs,
  extractStyleText,
  checkOverflow,
  checkViewport,
  checkCjk,
  checkFirstScreen,
  checkComputedStyles,
  checkComputedDomain,
  checkNumericTruncation,
  checkShortButtonWrap,
  checkEsmFileHint,
  checkScreenshot,
  checkPageIdentity,
  analyzeSnapshot,
  summarize,
  verdictFor,
  exitCodeFor,
  slugOf,
  defaultOutDir,
  buildReport,
} from "../scripts/design-render.mjs";
import { pageIdentity } from "../../../tools/lib/evidence.mjs";
import { renderStaticFindings } from "./render-static.mjs";
import { verdictOf } from "../../../tools/lib/types.mjs";

let failed = false;
let total = 0;
const check = (cond, name, detail) => {
  total++;
  console.log(`${cond ? "✅" : "❌"} ${name}${cond || !detail ? "" : `\n     ${detail}`}`);
  if (!cond) failed = true;
};

const ids = (list) => list.map((f) => f.rule);
const gates = (list) => [...new Set(list.map((f) => f.gate))].sort();
const has = (list, rule) => list.some((f) => f.rule === rule);
const bySev = (list, severity) => list.filter((f) => f.severity === severity);
const finding = (severity, gate = "RND-2") => ({ gate, rule: "x", severity, message: "m", location: "l" });
const fixture = (name) => readFileSync(join(import.meta.dirname, "..", "fixtures", name), "utf8");

// ─────────────────────────── 参数解析 ───────────────────────────
{
  const d = parseArgs(["page.html"]);
  check(d.target === "page.html", "parseArgs 取到目标");
  check(JSON.stringify(d.sizes) === JSON.stringify(["desktop", "mobile"]), "parseArgs 默认 desktop,mobile", JSON.stringify(d.sizes));
  check(d.minColors === MIN_COLORS && d.json === false && d.out === null, "parseArgs 默认 minColors=8 / 非 json / out=null");

  const one = parseArgs(["--size", "mobile", "page.html"]);
  check(JSON.stringify(one.sizes) === JSON.stringify(["mobile"]), "--size mobile 只跑一个视口");
  const two = parseArgs(["page.html", "--size", "desktop,mobile"]);
  check(two.sizes.length === 2, "--size desktop,mobile 解析两个视口");
  const three = parseArgs(["page.html", "--size", "desktop,tablet,mobile"]);
  check(JSON.stringify(three.sizes) === JSON.stringify(["desktop", "tablet", "mobile"]), "--size desktop,tablet,mobile 解析三个视口", JSON.stringify(three.sizes));
  const dup = parseArgs(["--size", "mobile,mobile", "page.html"]);
  check(dup.sizes.length === 1, "--size 重复项去重");

  const full = parseArgs(["page.html", "--json", "--out", "shots", "--min-colors", "12"]);
  check(full.json === true && full.out === "shots" && full.minColors === 12, "--json / --out / --min-colors 解析正确");

  let threw = null;
  try {
    parseArgs(["--size", "watch", "page.html"]);
  } catch (e) {
    threw = e;
  }
  check(
    /desktop/.test(threw?.message ?? "") && /tablet/.test(threw?.message ?? "") && /mobile/.test(threw?.message ?? ""),
    "未知 --size 报错并列出可用值（desktop / tablet / mobile）",
    threw?.message,
  );

  threw = null;
  try {
    parseArgs(["page.html", "--wat"]);
  } catch (e) {
    threw = e;
  }
  check(/未知参数/.test(threw?.message ?? ""), "未知参数直接报错（不静默忽略）", threw?.message);

  threw = null;
  try {
    parseArgs(["--json"]);
  } catch (e) {
    threw = e;
  }
  check(/目标|file|url/i.test(threw?.message ?? ""), "缺目标报错", threw?.message);

  threw = null;
  try {
    parseArgs(["page.html", "--min-colors", "abc"]);
  } catch (e) {
    threw = e;
  }
  check(/min-colors/.test(threw?.message ?? ""), "非法 --min-colors 报错", threw?.message);

  check(parseArgs([]).help === true, "无参数 → 打印用法（help）");
  check(parseArgs(["--help"]).help === true, "--help → 打印用法");
}

// ─────────────────────────── 静态层文本提取 ───────────────────────────
{
  const html = [
    '<script>const s = "/* 这行是 JS 字符串，不是 CSS 注释 */";</script>',
    "<style>",
    "  :root { --fg: #111 }",
    "  .a { color: var(--fg) }",
    "</style>",
    '<p style="color:var(--brand)">正文里的 var(--nope) 不算引用</p>',
  ].join("\n");
  const text = extractStyleText(html);
  check(text.includes(":root") && text.includes("--fg"), "extractStyleText 保留 <style> 内容");
  check(!text.includes("这行是 JS 字符串"), "extractStyleText 剥掉 <script> 内容（避免 JS 注释误判）");
  check(text.split("\n").length === html.split("\n").length, "extractStyleText 行数不变（行号可定位）");
  check(!text.includes("不算引用"), "extractStyleText 剥掉正文文本");

  const found = renderStaticFindings(text, { file: "x.html" });
  check(has(found, "render-var-undefined"), "行内 style 属性里的 var(--brand) 仍参与断链", ids(found).join(","));
  check(!found.some((f) => f.message.includes("--nope")), "正文里的 var(--nope) 不产生断链");

  const broken = ["<style>", ":root{}", "/* 说明", "  /* 内层 */", ".a{}", "</style>"].join("\n");
  const brokenFound = renderStaticFindings(extractStyleText(broken), { file: "b.html" });
  check(
    brokenFound.some((f) => f.rule === "render-comment-nested" && f.location === "b.html:4"),
    "提取后 RND-1 行号仍指向原文件第 4 行（内层注释）",
    JSON.stringify(brokenFound.map((f) => f.location)),
  );

  const scriptOnly = extractStyleText('<script>let s = "/*"</script><div>正文</div>');
  check(renderStaticFindings(scriptOnly, { file: "s.html" }).length === 0, "纯 JS 里的 /* 不误报 RND-1");
}

// ─────────────────────────── RND-2 · 逐元素溢出（含豁免） ───────────────────────────
const clipAncestor = {
  selector: "#clip",
  overflowX: "clip",
  overflowY: "visible",
  scrollWidth: 1800,
  clientWidth: 338,
  scrollHeight: 56,
  clientHeight: 56,
};
const bodyAncestor = {
  selector: "body",
  overflowX: "visible",
  overflowY: "visible",
  scrollWidth: 375,
  clientWidth: 375,
  scrollHeight: 812,
  clientHeight: 812,
};
const overflowEl = {
  selector: "#wide",
  tag: "div",
  right: 1816,
  width: 1800,
  overflowBy: 1441,
  ancestors: [clipAncestor, bodyAncestor],
};
{
  const found = checkOverflow([overflowEl], { width: 375, file: "clip.html", size: "mobile" });
  check(found.length === 1 && has(found, "render-overflow-element"), "clip.html：overflow-x:clip 掩盖的溢出 → RND-2", ids(found).join(","));
  check(found[0]?.severity === "error" && found[0]?.gate === "RND-2", "RND-2 判 error");
  check(/clip/.test(found[0]?.message ?? "") && /不豁免/.test(found[0]?.message ?? ""), "RND-2 说明 clip 不豁免", found[0]?.message);
  check(/1816/.test(found[0]?.message ?? "") && /375/.test(found[0]?.message ?? ""), "RND-2 报出元素右边界与视口宽");
  check(/max-width|滚动|换行/.test(found[0]?.message ?? ""), "RND-2 给出修法");

  const scrollable = {
    selector: "#row",
    right: 1816,
    width: 1800,
    overflowBy: 1441,
    ancestors: [
      { selector: "#scroller", overflowX: "auto", overflowY: "auto", scrollWidth: 1800, clientWidth: 338, scrollHeight: 48, clientHeight: 72 },
      bodyAncestor,
    ],
  };
  check(checkOverflow([scrollable], { width: 375, file: "scroll-ok.html", size: "mobile" }).length === 0, "可滚动容器内可达 → 不报");

  const notScrollable = {
    ...scrollable,
    ancestors: [
      { selector: "#scroller", overflowX: "auto", overflowY: "auto", scrollWidth: 300, clientWidth: 338, scrollHeight: 48, clientHeight: 72 },
      bodyAncestor,
    ],
  };
  check(checkOverflow([notScrollable], { width: 375, file: "x.html", size: "mobile" }).length === 1, "overflow:auto 但实际不滚动（scrollWidth≤clientWidth）→ 仍报");

  const hidden = {
    ...overflowEl,
    ancestors: [
      { selector: "#mask", overflowX: "hidden", overflowY: "hidden", scrollWidth: 1800, clientWidth: 338, scrollHeight: 56, clientHeight: 56 },
      bodyAncestor,
    ],
  };
  check(checkOverflow([hidden], { width: 375, file: "x.html", size: "mobile" }).length === 1, "overflow:hidden 不可滚 → 仍报");

  const mixed = { ...overflowEl, ancestors: [clipAncestor, scrollable.ancestors[0], bodyAncestor] };
  check(checkOverflow([mixed], { width: 375, file: "x.html", size: "mobile" }).length === 0, "任一祖先可滚动即豁免（clip 在更内层也不掩盖）");
  check(checkOverflow([], { width: 375 }).length === 0, "无溢出候选 → 0 报");
}

// ─────────────────────────── RND-6 · 视口断言 ───────────────────────────
{
  const bad = checkViewport({ innerWidth: 500 }, { width: 375, file: "a.html", size: "mobile" });
  check(bad.length === 1 && bad[0].rule === "render-viewport-mismatch", "innerWidth=500 ≠ 375 → RND-6", ids(bad).join(","));
  check(bad[0].severity === "error" && /500/.test(bad[0].message) && /375/.test(bad[0].message), "RND-6 报出实际值与目标值");
  check(/伪影/.test(bad[0].message) && /Emulation|通道/.test(bad[0].message), "RND-6 说明是通道伪影并指向换通道");
  check(checkViewport({ innerWidth: 375 }, { width: 375, file: "a.html", size: "mobile" }).length === 0, "innerWidth 相等 → 不报");
}

// ─────────────────────────── RND-4 · CJK 字形回退 ───────────────────────────
const reference = { cjk: 40, latin: 26.28 };
const stack = (source, families) => ({ source, families });
{
  const fellBack = checkCjk(
    { hasCjk: true, reference, stacks: [stack("body", [
      { family: "Inter", cjk: 40, latin: 27.61, check: true },
      { family: "sans-serif", cjk: 40, latin: 26.28, check: true },
    ])] },
    { file: "a.html", size: "mobile" },
  );
  check(fellBack.length === 1 && fellBack[0].rule === "render-cjk-fallback", "Inter 中文宽度=系统回退 → RND-4 warn", ids(fellBack).join(","));
  check(fellBack[0].severity === "warn" && /Inter/.test(fellBack[0].message), "RND-4 点名 Inter");
  check(/PingFang|Noto Sans SC/.test(fellBack[0].message), "RND-4 给出补 CJK 族的修法");

  const paired = checkCjk(
    { hasCjk: true, reference, stacks: [stack("body", [
      { family: "Inter", cjk: 40, latin: 27.61, check: true },
      { family: "PingFang SC", cjk: 40, latin: 26.28, check: true },
      { family: "sans-serif", cjk: 40, latin: 26.28, check: true },
    ])] },
    { file: "a.html", size: "mobile" },
  );
  check(paired.length === 0, "Inter + PingFang 的正常配对不误报（栈里有 CJK 族）");

  const cjkStack = checkCjk(
    { hasCjk: true, reference, stacks: [stack("body", [{ family: "PingFang SC", cjk: 40, latin: 26.28, check: true }])] },
    { file: "a.html", size: "mobile" },
  );
  check(cjkStack.length === 0, "声明的就是 CJK 族 → 不报");

  const distinct = checkCjk(
    { hasCjk: true, reference, stacks: [stack("body", [{ family: "Hiragino Sans GB", cjk: 30, latin: 30, check: true }])] },
    { file: "a.html", size: "mobile" },
  );
  check(distinct.length === 0, "中文宽度与回退不同 → 说明有自己的字形，不报");

  const notLoaded = checkCjk(
    { hasCjk: true, reference, stacks: [stack("h1", [{ family: "BrandSans", cjk: 30, latin: 20, check: false }])] },
    { file: "a.html", size: "mobile" },
  );
  check(notLoaded.length === 1 && /未加载|无字形|回退/.test(notLoaded[0].message), "document.fonts.check=false → RND-4 warn", notLoaded[0]?.message);

  const genericOnly = checkCjk(
    { hasCjk: true, reference, stacks: [stack("body", [
      { family: "system-ui", cjk: 40, latin: 25.78, check: true },
      { family: "sans-serif", cjk: 40, latin: 26.28, check: true },
    ])] },
    { file: "a.html", size: "mobile" },
  );
  check(genericOnly.length === 0, "只有通用族（system-ui/sans-serif）→ 不报（无具体字体可换）");

  const noCjk = checkCjk(
    { hasCjk: false, reference, stacks: [stack("body", [{ family: "Inter", cjk: 40, latin: 27.61, check: true }])] },
    { file: "a.html", size: "mobile" },
  );
  check(noCjk.length === 0, "页面没有中文文本 → RND-4 不适用");

  const duplicate = checkCjk(
    { hasCjk: true, reference, stacks: [
      stack("body", [{ family: "Inter", cjk: 40, latin: 27.61, check: true }]),
      stack("h1", [{ family: "Inter", cjk: 40, latin: 27.61, check: true }]),
    ] },
    { file: "a.html", size: "mobile" },
  );
  check(duplicate.length === 1, "body 与 h1 同一字体栈只报一次");
}

// ─────────────────────────── RND-7 · 首屏透明态 ───────────────────────────
{
  const hiddenEl = { selector: ".hero", reason: "opacity", top: 10, bottom: 40, opacity: "0", visibility: "visible", hasEntrance: false };
  const found = checkFirstScreen([hiddenEl], { innerHeight: 812, file: "a.html", size: "mobile" });
  check(found.length === 1 && found[0].rule === "render-firstscreen-hidden", "首屏 opacity:0 且无动画证据 → RND-7 warn", ids(found).join(","));
  check(found[0].severity === "warn" && /\.hero/.test(found[0].message), "RND-7 点名元素");
  check(/动画|过渡|transition|animation/.test(found[0].message), "RND-7 指出缺入场证据");
  check(checkFirstScreen([{ ...hiddenEl, hasEntrance: true }], { innerHeight: 812 }).length === 0, "有入场动画/过渡证据 → 不报");
  check(checkFirstScreen([{ ...hiddenEl, top: 2000, bottom: 2030 }], { innerHeight: 812 }).length === 0, "首屏之外 → 不报");
  check(checkFirstScreen([{ ...hiddenEl, top: 812, bottom: 850 }], { innerHeight: 812 }).length === 0, "top 恰在首屏底边 → 不报（边界）");
  const vis = checkFirstScreen([{ ...hiddenEl, reason: "visibility", opacity: "1", visibility: "hidden" }], { innerHeight: 812 });
  check(vis.length === 1 && /visibility/.test(vis[0].message), "visibility:hidden 也报，并区分原因");
}

// ─────────────────────────── RND-8 · 计算样式快照 ───────────────────────────
{
  const styles = [
    { selector: "body", found: "body", fontSize: "16px", lineHeight: "24px", color: "rgb(22, 27, 34)", fontFamily: '"PingFang SC", sans-serif', borderRadius: "0px", width: 375, height: 812 },
    { selector: "h1", found: "h1", fontSize: "28px", lineHeight: "35px", color: "rgb(22, 27, 34)", fontFamily: '"PingFang SC", sans-serif', borderRadius: "0px", width: 343, height: 70 },
    { selector: ".btn", found: ".btn", fontSize: "14px", lineHeight: "21px", color: "rgb(255, 255, 255)", fontFamily: '"PingFang SC", sans-serif', borderRadius: "10px", width: 88, height: 37 },
    { selector: ".card", found: ".card", fontSize: "16px", lineHeight: "24px", color: "rgb(91, 100, 112)", fontFamily: '"PingFang SC", sans-serif', borderRadius: "10px", width: 340, height: 84 },
  ];
  const found = checkComputedStyles(styles, { file: "a.html", size: "mobile" });
  check(found.length === 4, "RND-8 为 body/h1/.btn/.card 各出 1 条");
  check(found.every((f) => f.gate === "RND-8" && f.severity === "info"), "RND-8 全是 info（不拦）");
  check(/font-size 16px/.test(found[0]?.message ?? "") && /line-height 24px/.test(found[0]?.message ?? ""), "RND-8 带 font-size / line-height");
  check(/font-family/.test(found[2]?.message ?? "") && /radius 10px/.test(found[2]?.message ?? "") && /88×37/.test(found[2]?.message ?? ""), "RND-8 带字体 / 圆角 / 尺寸");
  check(checkComputedStyles([], { file: "a.html", size: "mobile" }).length === 0, "没有可采样元素 → 0 条");
}

// ─────────────────────────── RND-10 · 计算样式值域抽检 ───────────────────────────
{
  // 越界命中的典型案例（Tailwind 任意值 / 浏览器默认 ease）
  const badSamples = [
    { selector: "p.text-[17px]", fontSize: "17px", borderRadius: "0px", transitionDuration: "0s", transitionTimingFunction: "ease", width: 200, height: 24 },
    { selector: "button.rounded-[7px]", fontSize: "14px", borderRadius: "7px", transitionDuration: "0s", transitionTimingFunction: "ease", width: 120, height: 40 },
    { selector: "a.dur-bad", fontSize: "14px", borderRadius: "0px", transitionDuration: "0.45s", transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)", width: 80, height: 24 },
    { selector: "button.ease-default", fontSize: "14px", borderRadius: "8px", transitionDuration: "0.2s", transitionTimingFunction: "ease", width: 100, height: 36 },
  ];
  const hits = checkComputedDomain(badSamples, { file: "app.html", size: "desktop" });
  check(hits.length === 4, `RND-10 命中 4 条计算样式越界（实际 ${hits.length}）`);
  check(hits.every((f) => f.gate === "RND-10" && f.rule === "render-computed-domain" && f.severity === "warn"), "RND-10 全为 warn 档");
  check(/p\.text-\[17px\]\s*→.*17px/.test(hits[0]?.message ?? ""), "RND-10 报出 selector → 17px 字号越界", hits[0]?.message);
  check(/button\.rounded-\[7px\]\s*→.*7px/.test(hits[1]?.message ?? ""), "RND-10 报出 selector → 7px 圆角越界", hits[1]?.message);
  check(/a\.dur-bad\s*→.*450ms/.test(hits[2]?.message ?? ""), "RND-10 报出 selector → 450ms 时长越界", hits[2]?.message);
  check(/button\.ease-default\s*→.*ease/.test(hits[3]?.message ?? ""), "RND-10 对非零过渡时长的默认 ease 报错", hits[3]?.message);

  // 合法反例（精准豁免，零误报）
  const validSamples = [
    { selector: "body", fontSize: "16px", borderRadius: "0px", transitionDuration: "0s", transitionTimingFunction: "ease", width: 1440, height: 900 },
    { selector: "h1", fontSize: "31px", borderRadius: "0px", transitionDuration: "0ms", transitionTimingFunction: "ease", width: 600, height: 40 },
    { selector: "p", fontSize: "13.5px", borderRadius: "0px", transitionDuration: "0s", transitionTimingFunction: "ease", transitionProperty: "none", width: 500, height: 24 },
    { selector: ".pill", fontSize: "14px", borderRadius: "50%", transitionDuration: "0.12s", transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)", width: 40, height: 40 },
    { selector: ".pill-full", fontSize: "14px", borderRadius: "9999px", transitionDuration: "0.2s", transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)", width: 120, height: 36 },
    { selector: ".pill-tw4", fontSize: "14px", borderRadius: "3.40282e+38px", transitionDuration: "0.32s", transitionTimingFunction: "cubic-bezier(0.65, 0, 0.35, 1)", width: 120, height: 36 },
    { selector: ".pill-half-h", fontSize: "14px", borderRadius: "20px", transitionDuration: "0s", transitionTimingFunction: "ease", width: 120, height: 40 },
    { selector: ".card", fontSize: "16px", borderRadius: "12px 0px 0px 12px", transitionDuration: "0.12s, 0.2s", transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)", width: 320, height: 180 },
  ];
  const cleanHits = checkComputedDomain(validSamples, { file: "app.html", size: "desktop" });
  check(cleanHits.length === 0, "RND-10 对合法字号/圆角/50%/9999px/大胶囊/0s 过渡零误报", JSON.stringify(cleanHits));

  // analyzeSnapshot 集成测试
  const snapWithDomain = {
    innerWidth: 1024,
    innerHeight: 768,
    overflow: [],
    hidden: [],
    fonts: { hasCjk: false, reference: { cjk: 40 }, stacks: [] },
    styles: [],
    domainSamples: [{ selector: "h2", fontSize: "17px", borderRadius: "0px", transitionDuration: "0s", transitionTimingFunction: "ease", width: 400, height: 30 }],
  };
  const agg = analyzeSnapshot(snapWithDomain, { width: 1024, file: "t.html", size: "tablet", colors: 20 });
  check(agg.some((f) => f.gate === "RND-10"), "analyzeSnapshot 集成 RND-10 计算样式值域校验");
}

// ─────────────────────────── RND-11 · 移动端数值截断 / 短按钮折行 / ESM file:// ───────────────────────────
{
  const kpiBad = [
    { selector: ".kpi-val", className: "kpi-val", text: "4.81M / 18.2%", textOverflow: "ellipsis", scrollWidth: 132, clientWidth: 86, fontVariantNumeric: "tabular-nums" },
    { selector: "span", className: "", text: "$12,480.00", textOverflow: "ellipsis", scrollWidth: 110, clientWidth: 72, fontVariantNumeric: "normal" },
  ];
  const truncHits = checkNumericTruncation(kpiBad, { file: "dash.html", size: "mobile" });
  check(truncHits.length === 2, `RND-11 检出 2 条 KPI/数字 ellipsis 截断风险（实际 ${truncHits.length}）`);
  check(truncHits.every((f) => f.gate === "RND-11" && f.rule === "render-numeric-truncation" && f.severity === "warn"), "RND-11 数值截断为 warn 档");

  const truncClean = checkNumericTruncation([
    { selector: "h3.card-title", className: "card-title", text: "2026 年度设计趋势总结与最佳实践长标题", textOverflow: "ellipsis", scrollWidth: 320, clientWidth: 180, fontVariantNumeric: "normal" },
    { selector: ".kpi-val", className: "kpi-val", text: "4.81M / 18.2%", textOverflow: "ellipsis", scrollWidth: 86, clientWidth: 86, fontVariantNumeric: "tabular-nums" },
    { selector: ".metric", className: "metric", text: "98.4%", textOverflow: "clip", scrollWidth: 100, clientWidth: 60, fontVariantNumeric: "tabular-nums" },
  ]);
  check(truncClean.length === 0, "RND-11 对长文字标题有意 ellipsis 与未溢出数字零误报", JSON.stringify(truncClean));

  const btnHits = checkShortButtonWrap(
    [
      { selector: "header button.cta", text: "立即预约", height: 52, contentHeight: 40, lineHeight: 20, whiteSpace: "normal", flexDirection: "row", hasBr: false },
      { selector: "nav a.action", text: "Sign Out", height: 48, lineHeight: 20, whiteSpace: "normal", flexDirection: "row", hasBr: false },
    ],
    { file: "app.html", size: "mobile" },
  );
  check(btnHits.length === 2, `RND-11 检出 2 条顶栏短按钮折行（实际 ${btnHits.length}）`);
  check(btnHits.every((f) => f.gate === "RND-11" && f.rule === "render-button-wrap" && f.severity === "warn" && /white-space:\s*nowrap/.test(f.message)), "RND-11 短按钮折行提示补充 nowrap + flex-shrink: 0");

  const btnClean = checkShortButtonWrap([
    { selector: "header button.cta", text: "立即预约", height: 40, contentHeight: 20, lineHeight: 20, whiteSpace: "normal", flexDirection: "row", hasBr: false },
    { selector: "header button.nowrap", text: "立即预约", height: 44, contentHeight: 40, lineHeight: 20, whiteSpace: "nowrap", flexDirection: "row", hasBr: false },
    { selector: "nav a.tab", text: "首页", height: 48, contentHeight: 44, lineHeight: 18, whiteSpace: "normal", flexDirection: "column", hasBr: false },
    { selector: "header a.long", text: "这是一个超过八个字的长链接文案", height: 48, contentHeight: 40, lineHeight: 20, whiteSpace: "normal", flexDirection: "row", hasBr: false },
  ]);
  check(btnClean.length === 0, "RND-11 对单行带 padding 按钮 / nowrap / column 纵向 tab / >8 字链接零误报", JSON.stringify(btnClean));

  const esmHit = checkEsmFileHint({ isFileUrl: true, hasModuleScript: true, elementsChecked: 5, textHead: "" }, { file: "index.html", size: "desktop" });
  check(
    esmHit.length === 1 && esmHit[0].rule === "render-esm-file-empty" && esmHit[0].message.includes("ES Module 页面请通过本地 HTTP 服务核对，或预置首屏静态内容"),
    "RND-11 对 file:// + <script type=module> 空渲染补充 HTTP/预置静态内容提示",
  );
  check(
    checkEsmFileHint({ isFileUrl: false, hasModuleScript: true, elementsChecked: 5, textHead: "" }).length === 0 &&
    checkEsmFileHint({ isFileUrl: true, hasModuleScript: true, elementsChecked: 40, textHead: "已预置的首屏内容" }).length === 0,
    "RND-11 对 http:// 目标与已预置首屏静态内容的 file:// 页面零误报",
  );

  const agg11 = analyzeSnapshot(
    {
      innerWidth: 375,
      innerHeight: 812,
      elementsChecked: 4,
      textHead: "",
      overflow: [],
      hidden: [],
      fonts: { hasCjk: false, reference: { cjk: 40 }, stacks: [] },
      styles: [],
      truncations: kpiBad.slice(0, 1),
      wrappedButtons: [{ selector: "header button", text: "新建", contentHeight: 40, lineHeight: 20, whiteSpace: "normal" }],
    },
    { width: 375, file: "index.html", size: "mobile", colors: 20, isFileUrl: true, hasModuleScript: true },
  );
  check(agg11.filter((f) => f.gate === "RND-11").length === 3, "analyzeSnapshot 集成 RND-11 截断 + 折行 + ESM 提示");
}

// ─────────────────────────── RND-5 · 截图非空 ───────────────────────────
{
  const blank = checkScreenshot({ colors: 1 }, { minColors: 8, file: "a.html", size: "mobile", shot: "/tmp/m.png" });
  check(blank.length === 1 && blank[0].rule === "render-shot-blank", "纯色截图 1 色 → RND-5 error", ids(blank).join(","));
  check(blank[0].severity === "error" && /1 种颜色/.test(blank[0].message) && /阈值/.test(blank[0].message), "RND-5 报出颜色数与阈值");
  check(checkScreenshot({ colors: 8 }, { minColors: 8 }).length === 1, "颜色数等于阈值也报（判据是严格大于）");
  check(checkScreenshot({ colors: 9 }, { minColors: 8 }).length === 0, "颜色数大于阈值 → 不报");
  check(checkScreenshot({ colors: 42 }, { minColors: 8 }).length === 0, "正常截图 → 不报");
}

// ─────────────────────────── RND-9 · 页面身份（拦截页/迁移页） ───────────────────────────
// 规则本体只有 checks/evidence.mjs 的 pageIdentity 一份；这里只测装配层 checkPageIdentity。
const collapse = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

/** 从 fixture 提取页面身份区（与浏览器采集的 title / textHead 同形），无浏览器也能回归 */
const pageSnapshotOf = (name) => {
  const html = fixture(name);
  const title = collapse(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const body = collapse(
    html
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&"),
  );
  return { title, textHead: body.slice(0, 240), textLength: body.length };
};

{
  const cloudflare = pageSnapshotOf("fake-cloudflare.html");
  const found = checkPageIdentity(pageIdentity(cloudflare), { file: "fake-cloudflare.html", size: "mobile" });
  check(found.length === 1 && found[0].gate === "RND-9", "fake-cloudflare.html：拦截页 → RND-9", ids(found).join(","));
  check(found[0]?.rule === "render-page-identity-fake" && found[0]?.severity === "error", "RND-9 判 error（只有 error 才拦得住）");
  check(/blocked/i.test(found[0]?.message ?? ""), "RND-9 写明命中的措辞", found[0]?.message);
  check(/Cloudflare|Attention Required/.test(found[0]?.message ?? ""), "RND-9 带标题/来源，能定位到哪类假页面", found[0]?.message);
  check(/未截图|不截图/.test(found[0]?.message ?? ""), "RND-9 明说没有截图", found[0]?.message);
  check(found[0]?.location?.includes("fake-cloudflare.html") && found[0]?.location?.includes("@mobile"), "RND-9 location 带文件与视口", found[0]?.location);
  check(verdictFor(found) === verdictOf({ error: 1, warn: 0, info: 0 }), "命中假页面 → BLOCK（走 verdictOf，不另造词）");
  check(verdictFor(found).startsWith("BLOCK") && exitCodeFor(found) === 1, "命中假页面 → BLOCK + exit 1");
}

{
  const moved = pageSnapshotOf("fake-moved.html");
  const found = checkPageIdentity(pageIdentity(moved), { file: "fake-moved.html", size: "desktop" });
  check(found.length === 1 && /moved to a new home/i.test(found[0].message), "fake-moved.html：迁移页 → RND-9，命中具体措辞", found[0]?.message);
  check(/站点迁移提示页/.test(found[0]?.message ?? ""), "RND-9 说明是迁移页（不是泛称假页面）", found[0]?.message);
  check(verdictFor(found).startsWith("BLOCK") && exitCodeFor(found) === 1, "迁移页同样 BLOCK + exit 1");
}

{
  // 反例一：仓库里四个真实 fixture 的身份区都不该触发 RND-9
  const clean = ["clip.html", "scroll-ok.html", "sr-only.html", "comment-broken.html"];
  for (const name of clean) {
    const identity = pageIdentity(pageSnapshotOf(name));
    const found = checkPageIdentity(identity, { file: name, size: "mobile" });
    check(identity.fake === false && found.length === 0, `${name}：真实 fixture 不误报 RND-9`, identity.reason ?? JSON.stringify(found));
  }

  // 反例二：合成快照 —— 正常文章里出现 blocked / moved 这些词，不是整页提示
  const normal = {
    title: "Rate limits and storage policy",
    textHead: "Requests get blocked when you exceed the quota. Files are moved to cold storage after 30 days, and the legacy API was moved to v2 last spring.",
    textLength: 2400,
  };
  check(pageIdentity(normal).fake === false, "正常页面正文含 blocked / moved 词 → 不判假（单词不误报）");
  check(checkPageIdentity(pageIdentity(normal), { file: "normal.html", size: "mobile" }).length === 0, "RND-9 对正常正文 0 条");

  const deep = {
    title: "Design notes",
    textHead: `${"这是一段正常的设计笔记正文，讲留白、字阶与栅格。".repeat(12)} The old docs have moved to a new home.`,
    textLength: 900,
  };
  check(checkPageIdentity(pageIdentity(deep)).length === 0, "身份区（前 200 字）之外的 moved 不算页面身份");

  check(checkPageIdentity(pageIdentity({ title: "Just a moment...", textHead: "", textLength: 0 })).length === 1, "只有标题命中（Just a moment...）也算 RND-9");
  check(checkPageIdentity(pageIdentity({ title: "Design notes", textHead: "正常正文", textLength: 12 })).length === 0, "正常页面 → 0 条");
}

// ─────────────────────────── 快照聚合 + verdict 词表 ───────────────────────────
{
  const snap = {
    innerWidth: 500,
    innerHeight: 812,
    elementsChecked: 3,
    overflow: [overflowEl],
    hidden: [{ selector: ".hero", reason: "opacity", top: 10, bottom: 40, opacity: "0", visibility: "visible", hasEntrance: false }],
    fonts: {
      hasCjk: true,
      reference,
      stacks: [stack("body", [
        { family: "Inter", cjk: 40, latin: 27.61, check: true },
        { family: "sans-serif", cjk: 40, latin: 26.28, check: true },
      ])],
    },
    styles: [{ selector: "body", found: "body", fontSize: "16px", lineHeight: "24px", color: "#111", fontFamily: "Inter, sans-serif", borderRadius: "0px", width: 500, height: 812 }],
  };
  const found = analyzeSnapshot(snap, { width: 375, height: 812, file: "page.html", size: "mobile", colors: 3, minColors: 8, shot: "/tmp/page-mobile.png" });
  const gs = gates(found);
  check(gs.length === 6, `一次聚合覆盖 RND-2/4/5/6/7/8 六条（实际 ${gs.join(",")}）`);
  check(["RND-2", "RND-4", "RND-5", "RND-6", "RND-7", "RND-8"].every((g) => gs.includes(g)), "六条 gate 齐全");
  check(bySev(found, "error").length === 3, "error：RND-2 / RND-5 / RND-6");
  check(bySev(found, "warn").length === 2, "warn：RND-4 / RND-7");
  check(bySev(found, "info").length === 1, "info：RND-8");
  check(found.every((f) => f.gate.startsWith("RND-")), "所有 finding 的 gate 都是 RND-*");
}

{
  const cases = [
    [],
    [finding("info")],
    [finding("warn"), finding("info")],
    [finding("error"), finding("warn"), finding("info")],
    [finding("error"), finding("error")],
    [finding("warn")],
  ];
  const sev = (list) => ({
    error: list.filter((f) => f.severity === "error").length,
    warn: list.filter((f) => f.severity === "warn").length,
    info: list.filter((f) => f.severity === "info").length,
  });
  check(cases.every((list) => verdictFor(list) === verdictOf(sev(list))), "verdictFor 与 verdictOf 逐字一致（同词表，无第四种）");
  check(verdictFor([finding("error")]).startsWith("BLOCK"), "有 error → BLOCK");
  check(verdictFor([finding("warn")]).startsWith("PASS-WITH-WAIVER"), "仅 warn → PASS-WITH-WAIVER");
  check(verdictFor([finding("info")]).startsWith("PASS"), "仅 info → PASS");
  check(verdictFor([]).startsWith("PASS"), "无 finding → PASS");
  const words = ["PASS-WITH-WAIVER", "BLOCK", "PASS"];
  check(cases.every((list) => words.some((w) => verdictFor(list).startsWith(w))), "任何组合都只会落到三档之一");
  check(exitCodeFor([finding("error")]) === 1, "有 error → exit 1");
  check(exitCodeFor([finding("warn")]) === 0, "仅 warn → exit 0（可 waived）");
  check(exitCodeFor([]) === 0, "无 finding → exit 0");
}

// ─────────────────────────── 规则表 / 报告结构 ───────────────────────────
{
  check(RULES.length === 11, "规则表 11 条（RND-1..10 + RND-11 局部截断与折行）");
  check(JSON.stringify(RULES.map((r) => r.gate)) === JSON.stringify(["RND-1", "RND-2", "RND-3", "RND-4", "RND-5", "RND-6", "RND-7", "RND-8", "RND-9", "RND-10", "RND-11"]), "规则编号 RND-1..11 顺序完整");
  check(new Set(RULES.map((r) => r.label)).size === 11, "11 条规则名互不重复");
  check(JSON.stringify(SIZES.tablet) === JSON.stringify({ width: 1024, height: 768 }), "tablet 视口预设是 1024×768");
  check(JSON.stringify(SIZES.mobile) === JSON.stringify({ width: 375, height: 812 }), "375 视口预设是 375×812");
  check(SIZES.desktop.width > SIZES.tablet.width && SIZES.tablet.width > SIZES.mobile.width, "desktop > tablet > mobile");

  const report = buildReport({
    target: "page.html",
    file: "page.html",
    generatedAt: "2026-11-05T00:00:00Z",
    minColors: 8,
    sizes: [
      {
        name: "mobile",
        viewport: { width: 375, height: 812 },
        shot: "/tmp/page-mobile.png",
        innerWidth: 375,
        innerHeight: 812,
        colors: 42,
        elements: { checked: 5, overflow: [], hidden: [] },
        styles: [],
        fonts: {},
        findings: [],
      },
    ],
    findings: [finding("warn")],
    hygiene: { pidGone: true, portFree: true, leftovers: [] },
  });
  check(report.tool === "design-render" && report.target === "page.html", "报告带 tool / target");
  check(report.verdict === verdictOf({ error: 0, warn: 1, info: 0 }), "报告 verdict 走 verdictOf");
  check(report.bySeverity.warn === 1 && report.bySeverity.error === 0, "报告带 bySeverity 计数");
  check(report.sizes[0].innerWidth === 375, "每张截图记录 innerWidth");
  check(report.sizes[0].colors === 42, "每张截图记录颜色数");
  check(report.sizes[0].elements.checked === 5, "每张截图记录元素清单（含检查数）");
  check(JSON.parse(JSON.stringify(report)).sizes[0].shot === "/tmp/page-mobile.png", "报告可 JSON 序列化且保留截图路径");
}

// ─────────────────────────── 输出目录 / slug ───────────────────────────
{
  check(slugOf("clip.html") === "clip", "slug 取自文件名");
  check(slugOf("/Users/a/b/scroll-ok.html") === "scroll-ok", "slug 去路径与扩展名");
  check(slugOf("https://example.com/a/b?x=1") === "example-com-a-b", "URL slug 用 host+path", slugOf("https://example.com/a/b?x=1"));
  check(defaultOutDir("clip.html", { PI_DESIGN_EVIDENCE: "/tmp/ev" }) === join("/tmp/ev", "clip"), "PI_DESIGN_EVIDENCE 覆盖输出根目录");
  check(defaultOutDir("clip.html", { DSH_DESIGN_EVIDENCE: "/tmp/ev2" }) === join("/tmp/ev2", "clip"), "旧名 DSH_DESIGN_EVIDENCE 仍兼容");
  check(defaultOutDir("clip.html", {}).startsWith(join(homedir(), ".pi", "design-evidence")), "默认落到 ~/.pi/design-evidence");
}

// ─────────────────────────── 四个 fixture 的静态期望 ───────────────────────────
{
  const clean = ["clip.html", "scroll-ok.html", "sr-only.html"];
  for (const name of clean) {
    const found = renderStaticFindings(extractStyleText(fixture(name)), { file: name });
    check(bySev(found, "error").length === 0, `${name}：静态层 0 error（RND-1/RND-3 干净）`, ids(found).join(","));
  }

  const brokenText = fixture("comment-broken.html");
  const broken = renderStaticFindings(extractStyleText(brokenText), { file: "comment-broken.html" });
  const nested = broken.find((f) => f.rule === "render-comment-nested");
  check(Boolean(nested), "comment-broken.html：RND-1 检出嵌套注释", ids(broken).join(","));
  const nestedLine = brokenText.split("\n").findIndex((line) => line.includes("早期稿")) + 1;
  check(nested?.location === `comment-broken.html:${nestedLine}`, "comment-broken.html：RND-1 行号指向内层 /* 所在行", nested?.location);

  check(renderStaticFindings(extractStyleText(fixture("sr-only.html")), { file: "sr-only.html" }).every((f) => f.severity !== "error"), "sr-only.html：1px 惯用法不被静态层判 error");
  check(/\bclip\b/.test(doc(fixture("clip.html"), "overflow-x")), "clip.html 真的用了 overflow-x:clip（fixture 与规则对应）");
  check(/overflow:\s*auto/.test(doc(fixture("scroll-ok.html"), "overflow")), "scroll-ok.html 真的有可滚动容器");
}

function doc(html, needle) {
  return html.split("\n").filter((line) => line.includes(needle)).join("\n");
}

// ─────────────────────────── CLI：无浏览器必须显式跳过 ───────────────────────────
{
  const cli = join(import.meta.dirname, "..", "scripts", "design-render.mjs");
  const target = join(import.meta.dirname, "..", "fixtures", "clip.html");
  const env = { ...process.env, DESIGN_BROWSER: "/nonexistent/design-render-browser" };

  const skipped = spawnSync(process.execPath, [cli, target], { encoding: "utf8", env, timeout: 30000 });
  check(skipped.status === 2, "无浏览器：默认 exit 2（跳过也非零）", `status=${skipped.status} stderr=${skipped.stderr?.slice(0, 200)}`);
  check(skipped.stdout.includes("SKIP: no browser (RND-0)"), "无浏览器：打印 cdp.mjs 的 skipLine 原文", skipped.stdout);

  const allowed = spawnSync(process.execPath, [cli, target, "--allow-skip"], { encoding: "utf8", env, timeout: 30000 });
  check(allowed.status === 0, "--allow-skip 才放行（exit 0）", `status=${allowed.status}`);
  check(allowed.stdout.includes("SKIP: no browser (RND-0)"), "--allow-skip 仍打印跳过原因（不静默）", allowed.stdout);
}

check(total >= 40, "断言数量不少于 40 条");
process.exit(failed ? 1 : 0);
