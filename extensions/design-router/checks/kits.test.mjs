/**
 * checks/kits.test.mjs — Design-mode 3.0 内置 6 产品 UI 套件 + 栈适配器回归（零依赖）
 *
 * 验证：
 *   1. 6 套完整落地（kit.json / slice.html / render.json / anchor.desktop.png / anchor.mobile.png）
 *   2. 每套 slice.html ≤ 200 行、含离线内联交互脚本（语法合法、无外链 CDN）、含规范 SVG 且无假数据，0 值域越界，0 audit error/warn，0 contrast error
 *   3. render.json 与 anchor.{desktop,mobile}.png 均有效且通过（0 error / 0 warn）
 *   4. tailwind-v4 / tailwind-v3 / shadcn 栈适配器与品牌主色对比度推算
 *   5. 反例：未知套件 ID 与非法品牌色必须显式报错
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { runAudit, runContrast, runCheck } from "../../../tools/core.mjs";
import { renderDesignTokens } from "../../../tools/lib/design-tokens.mjs";
import { KIT_IDS, listKits, matchKits, renderKitOutput } from "../../../tools/lib/kits.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, "../../../skills/design-mode/assets");
const TOKENS_CLI = join(HERE, "../../../tools/tokens.mjs");
process.env.DESIGN_ASSETS_DIR = ASSETS;

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

const kits = listKits();
check(kits.length === 6, `内置产品套件恰为 6 套（实际 ${kits.length}）`);
check(
  JSON.stringify(kits.map((k) => k.id)) === JSON.stringify(KIT_IDS),
  `套件 ID 齐全且有序（${KIT_IDS.join(", ")}）`,
);

const REQUIRED_META = ["id", "name", "summary", "triggers", "defaultBucket", "compatibleBuckets", "layout", "requiredStates", "antiPatterns"];
for (const kit of kits) {
  const missing = REQUIRED_META.filter((k) => kit[k] === undefined || kit[k] === "" || (Array.isArray(kit[k]) && kit[k].length === 0));
  check(missing.length === 0, `${kit.id}: kit.json 字段齐全（缺 ${missing.join(",") || "无"}）`);
  check(Boolean(kit.slicePath) && existsSync(kit.slicePath), `${kit.id}: slice.html 存在`);
  if (kit.slicePath) {
    const html = readFileSync(kit.slicePath, "utf8");
    const lines = html.split("\n").length;
    check(lines <= 200, `${kit.id}: slice.html ≤ 200 行（${lines} 行）`);

    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    check(scripts.length === 1 && !/\bsrc\s*=/i.test(scripts[0][1]), `${kit.id}: 含单份离线内联交互脚本且无外部 src`);
    let jsSyntaxOk = false;
    try {
      new vm.Script(scripts[0]?.[2] ?? "");
      jsSyntaxOk = true;
    } catch {
      jsSyntaxOk = false;
    }
    check(jsSyntaxOk && (scripts[0]?.[2]?.trim().length ?? 0) > 80, `${kit.id}: 内联 Vanilla JS 语法合法且非空`);
    check(/<svg\b/i.test(html), `${kit.id}: 含内联 SVG 矢量图形`);
    check(!/\b(Lorem ipsum|Item 1|Test User|Acme Corp)\b/i.test(html), `${kit.id}: 不含假数据占位词`);
    check(!(/lang="zh-CN"/i.test(html) && /text-wrap\s*:\s*balance/i.test(html)), `${kit.id}: 中文切片不使用 text-wrap: balance（防切词）`);

    const val = runCheck({ target: kit.slicePath });
    check(val.code === 0, `${kit.id}: slice.html 值域 0 越界`);

    const aud = runAudit({ target: kit.slicePath, cwd: HERE });
    const audOut = aud.texts.join("\n");
    check(aud.code === 0 && !/warn [1-9]/.test(audOut), `${kit.id}: slice.html audit 0 error / 0 warn`);

    const ctr = runContrast({ target: kit.slicePath });
    check(ctr.code === 0, `${kit.id}: slice.html contrast 0 error`);
  }
  check(Boolean(kit.anchors.desktop) && existsSync(kit.anchors.desktop), `${kit.id}: anchor.desktop.png 存在`);
  check(Boolean(kit.anchors.mobile) && existsSync(kit.anchors.mobile), `${kit.id}: anchor.mobile.png 存在`);
  if (kit.anchors.desktop && kit.anchors.mobile) {
    const dBuf = readFileSync(kit.anchors.desktop);
    const mBuf = readFileSync(kit.anchors.mobile);
    check(dBuf.subarray(0, 4).toString("hex") === "89504e47" && dBuf.length > 4096, `${kit.id}: anchor.desktop.png 为有效非空 PNG`);
    check(mBuf.subarray(0, 4).toString("hex") === "89504e47" && mBuf.length > 4096, `${kit.id}: anchor.mobile.png 为有效非空 PNG`);
  }
  const renderPath = join(kit.dir, "render.json");
  check(existsSync(renderPath), `${kit.id}: render.json 存在`);
  if (existsSync(renderPath)) {
    const r = JSON.parse(readFileSync(renderPath, "utf8"));
    const dSize = r.sizes?.find((s) => s.name === "desktop");
    const mSize = r.sizes?.find((s) => s.name === "mobile");
    check(
      r.tool === "design-render" &&
        r.bySeverity?.error === 0 &&
        r.bySeverity?.warn === 0 &&
        String(r.verdict || "").startsWith("PASS") &&
        dSize?.innerWidth === 1440 &&
        mSize?.innerWidth === 375 &&
        dSize?.colors > 8 &&
        mSize?.colors > 8 &&
        statSync(renderPath).size > 200,
      `${kit.id}: render.json 通过（0 error / 0 warn / desktop+mobile 视口正常）`,
    );
  }
}

// 关键词匹配覆盖 6 套
for (const [query, want] of [
  ["帮我做一个 iOS 打卡记账移动端 App", "mobile-app"],
  ["做一个 macOS 本地音频剪辑桌面客户端", "desktop-app"],
  ["写一个单页 HTML 品牌配色对比度小工具", "interactive-html"],
  ["新产品发布官网落地页 HTML", "launch-page"],
  ["暖纸风格文章排版与 HTML 技术报告", "editorial-reader"],
  ["应用用量追踪与数据统计看板", "metrics-tracker"],
]) {
  const hits = matchKits(query);
  check(hits[0]?.kit.id === want, `matchKits("${query}") → ${want}（实际 ${hits[0]?.kit.id || "无"}）`);
}

// 反例：未知套件报错
let badKitErr = "";
try {
  renderKitOutput({ id: "non-existent-kit" });
} catch (e) {
  badKitErr = e.message;
}
check(badKitErr.includes("未知套件") && badKitErr.includes("mobile-app"), "反例：未知套件 ID 显式报错并列可选项");

// 栈适配器 + 品牌主色 + 现代前端栈补齐 + tone 语气层
const tw4 = renderDesignTokens("minimal", { format: "tailwind-v4", accent: "#10B981" });
check(tw4.includes("@theme {") && tw4.includes("--color-success:") && tw4.includes("--accent-fg #0A0A0B"), "tailwind-v4 含 @theme + 语义色 + 自动前景色");
for (const v of [
  "--spacing-section:", "--spacing-gutter:", "--container-page:", "--container-measure:",
  "--shadow-1:", "--shadow-2:", "--duration-base:",
  "--focus-ring:", "--z-sticky:", "--z-drawer:", "--z-modal:", "--z-toast:",
]) {
  check(tw4.includes(v), `tailwind-v4 补齐 ${v}`);
}
check(!tw4.includes("--shadow-expressive:") && !tw4.includes("--bg-bloom:"), "默认 balanced 语气不输出 expressive 扩展变量");

const tw3 = renderDesignTokens("darktech", { format: "tailwind-v3" });
check(tw3.includes('"theme":') && tw3.includes('"transitionTimingFunction":'), "tailwind-v3 输出 config 片段");
check(!tw3.includes("--shadow-expressive:"), "tailwind-v3 默认 balanced 保持原样");

const shadcn = renderDesignTokens("minimal", { format: "shadcn" });
check(shadcn.includes("--primary:") && shadcn.includes("--destructive:") && shadcn.includes("--ring:"), "shadcn 输出兼容变量表");
for (const v of [
  "--font-display:", "--font-sans:", "--font-mono:",
  "--radius-sm:", "--radius-md:", "--radius-lg:",
  "--focus-ring:", "--z-sticky:", "--z-drawer:", "--z-modal:", "--z-toast:",
]) {
  check(shadcn.includes(v), `shadcn 补齐 ${v}`);
}

for (const fmt of ["css", "tailwind-v4", "tailwind-v3", "shadcn"]) {
  const exp = renderDesignTokens("minimal", { format: fmt, tone: "expressive" });
  check(
    exp.includes("--shadow-expressive:") && exp.includes("--bg-bloom:") && exp.includes("translateY(-2px)"),
    `tone=expressive (${fmt}) 输出 --shadow-expressive / --bg-bloom / translateY(-2px)`,
  );
  check(
    exp.includes("120ms") && exp.includes("cubic-bezier(0.16, 1, 0.3, 1)") && exp.includes("严禁用于文字渐变或玻璃拟态"),
    `tone=expressive (${fmt}) 遵循封闭值域并标注禁用边界`,
  );
}

let badToneErr = "";
try {
  renderDesignTokens("minimal", { format: "css", tone: "neon" });
} catch (e) {
  badToneErr = e.message;
}
check(
  badToneErr.includes("neon") && badToneErr.includes("balanced") && badToneErr.includes("expressive"),
  "反例：非法 tone 显式报错并列出合法值",
);

const badToneCli = spawnSync(process.execPath, [TOKENS_CLI, "minimal", "--format", "tailwind-v4", "--tone", "neon"], { encoding: "utf8" });
check(
  badToneCli.status !== 0 && `${badToneCli.stderr}${badToneCli.stdout}`.includes("balanced") && `${badToneCli.stderr}${badToneCli.stdout}`.includes("expressive"),
  "CLI 反例：非法 --tone 非零退出并列出合法值",
);
const okToneCli = spawnSync(process.execPath, [TOKENS_CLI, "minimal", "--format", "tailwind-v4", "--tone", "expressive"], { encoding: "utf8" });
check(
  okToneCli.status === 0 && (okToneCli.stdout || "").includes("--shadow-expressive:") && (okToneCli.stdout || "").includes("--bg-bloom:"),
  "CLI 正例：--tone expressive 正常输出扩展变量",
);

let badHexErr = "";
try {
  renderDesignTokens("minimal", { format: "css", accent: "not-a-color" });
} catch (e) {
  badHexErr = e.message;
}
check(badHexErr.includes("非法品牌色值"), "反例：非法品牌主色显式报错");

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
