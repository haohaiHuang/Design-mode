/**
 * checks/tool-smoke.test.mjs — 工具级端到端冒烟：闸门管线真的能跑起来吗
 *
 * 运行: checks/run-tests.mjs 收录（bun 下经 pi-harness 委派 node 重跑）
 *
 * 来源：2026-09-30 —— index.ts 调用了 `runNonTextContrastChecks(files)` 但从未 import
 * （引入于 a1126c7），于是 `design_audit` 一被调用就抛 ReferenceError。当时没有任何测试
 * 走过 design_audit 的 execute —— checks 全绿也照样漏。这一路补的就是「真调一次工具」：
 * 管线里缺 import / 符号名写错 / 导出被改名，都会在这里炸出来。
 *
 * 零副作用：只调用只读工具；fixture 写在系统临时目录并在结束时删除，不碰仓库也不碰产物目录。
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTools } from "./pi-harness.mjs";

const { tools, run, runRaw } = await loadTools(fileURLToPath(import.meta.url));

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

// 11 个工具都在（少一个 = 注册被误删）。具名写死：从 index.ts 导出预期值等于被测对象自证。
const EXPECTED = "design_audit,design_contrast,design_diversity,design_handoff_check,design_kit,design_lookup,design_quality,design_research,design_route,design_tokens,hallmark_study_fetch"
  .split(",")
  .sort();
check(
  JSON.stringify(Object.keys(tools).sort()) === JSON.stringify(EXPECTED),
  `注册工具恰为 11 个（实际 ${Object.keys(tools).length}）`,
);

const dir = mkdtempSync(join(tmpdir(), "dr-smoke-"));
const file = join(dir, "t.html");
writeFileSync(
  file,
  `<!doctype html><html><head><style>
.grad-text { background-image: linear-gradient(90deg,#111,#999); -webkit-background-clip: text; color: transparent; }
.badge { padding: 2px 6px; gap: 3px; }
</style></head><body><p class="grad-text">x</p><button style="color:#111;background:#eee;border:1px solid #f5f5f5">go</button></body></html>`,
);

// design_audit：整条 checks 管线（缺 import 会在这里抛 ReferenceError）
const audit = await run("design_audit", { target: file });
check(typeof audit === "string" && audit.length > 0, "design_audit 跑完并返回文本（管线未抛错）");
check(audit.includes("渐变文字"), "design_audit 揪出真 clip:text 渐变文字（error）");

// design_contrast：另一条独立入口的自查
const contrast = await run("design_contrast", { target: file });
check(typeof contrast === "string" && contrast.length > 0, "design_contrast 跑完并返回文本");

// design_handoff_check：另一条独立入口，execute 的取参与格式化只有真跑一次才炸
const designs = mkdtempSync(join(tmpdir(), "dr-handoff-"));
writeFileSync(
  join(designs, "DECISION.md"),
  "# DECISION.md\n\n## 7. 开发交接提示词\n验收：跑 `design_audit project/`。\n\n依据见 `designs/missing-evidence.md`。\n",
);
const handoff = await run("design_handoff_check", { target: designs });
check(handoff.includes("[HC-1]"), "design_handoff_check 揪出不可达引用（HC-1）");
check(handoff.includes("error 1"), "输出带 error 计数（先修再交付）");
const handoffMissing = await run("design_handoff_check", { target: join(designs, "nope") });
check(handoffMissing.includes("[HC-0]"), "designs 目录不存在报 HC-0，不静默假绿");

// CLI --json 结构化契约（audit / contrast / handoff）
{
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
  const runCli = (script, args) =>
    spawnSync(process.execPath, [join(repoRoot, "tools", script), ...args], { encoding: "utf8", cwd: repoRoot });
  const badContrastFile = join(dir, "bad-contrast.html");
  writeFileSync(badContrastFile, '<p style="color:#aaa;background:#fff">low</p>');
  for (const [script, toolName, args, expectCode, expectFindings] of [
    ["audit.mjs", "audit", ["--json", file], 1, true],
    ["contrast.mjs", "contrast", [file, "--json"], 0, false],
    ["contrast.mjs", "contrast", ["--json", badContrastFile], 1, true],
    ["handoff.mjs", "handoff", ["--json", designs], 1, true],
  ]) {
    const res = runCli(script, args);
    const j = JSON.parse(res.stdout);
    check(
      res.status === expectCode &&
        j.tool === toolName &&
        j.code === expectCode &&
        Array.isArray(j.findings) &&
        (expectFindings ? j.findings.length > 0 : j.findings.length === 0) &&
        typeof j.text === "string",
      `${script} --json 输出结构化 { tool, code, findings, text }（code=${res.status}, findings=${j.findings.length}）`,
    );
  }
}
rmSync(designs, { recursive: true, force: true });

// design_tokens：环节 2 的取用入口（读 assets，失败会在这里炸）
const tokens = await run("design_tokens", { bucket: "minimal" });
check(tokens.split("\n").length <= 120, `design_tokens 输出 ≤120 行（${tokens.split("\n").length}）`);
check(tokens.includes("四要素") && tokens.includes("--bg:") && tokens.includes(".ds-btn"), "design_tokens 含四要素 + 变量 + 组件");
  const tokensBad = await run("design_tokens", { bucket: "brutalist" });
  check(tokensBad.includes("未知桶") && tokensBad.includes("minimal"), "design_tokens 未知桶报错并列出可选项");
  const domainOut = await run("design_tokens", { domain: true });
  check(domainOut.includes('"fontSizes"') && domainOut.includes('"easings"'), "design_tokens domain=true 输出封闭值域 JSON");
  const twOut = await run("design_tokens", { bucket: "darktech", format: "tailwind-v4", accent: "#10B981" });
  check(twOut.includes("@theme") && twOut.includes("#10B981") && twOut.includes("#0A0A0B"), "design_tokens 支持 tailwind-v4 + 品牌主色自动对比度");
  const expOut = await run("design_tokens", { bucket: "minimal", format: "shadcn", tone: "expressive" });
  check(expOut.includes("--shadow-expressive:") && expOut.includes("--font-display:"), "design_tokens 支持 shadcn 完整栈与 tone=expressive");

  // design_kit：3.0 内置产品套件匹配与切片 + CLI `--slice <kit-id>` 开关不吞参数
  const kitHit = await run("design_kit", { query: "iOS 打卡记账手机 App", slice: true });
  check(kitHit.includes("mobile-app") && kitHit.includes("<!doctype html>"), "design_kit 命中 mobile-app 并返回黄金切片");
  {
    const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
    const kitCli = spawnSync(process.execPath, [join(repoRoot, "tools/kit.mjs"), "--slice", "mobile-app"], {
      encoding: "utf8",
      cwd: repoRoot,
    });
    check(
      kitCli.status === 0 && kitCli.stdout.includes("mobile-app") && kitCli.stdout.includes("<!doctype html>"),
      "kit.mjs --slice mobile-app 开关不吞位置参数",
    );

    // JS/TS /* ... */ 块注释剥离（gate 10 假阳性守卫）与字符串保留
    const jsDir = mkdtempSync(join(tmpdir(), "dr-js-comment-"));
    try {
      const okJs = join(jsDir, "ok.ts");
      const strJs = join(jsDir, "str.ts");
      writeFileSync(okJs, `/* 禁止使用 transition: all 与 transition-all */\nexport const x = 1;\n`);
      writeFileSync(strJs, `export const cls = "transition: all 0.2s";\n`);
      const rOk = spawnSync(process.execPath, [join(repoRoot, "tools/audit.mjs"), "--json", okJs], { encoding: "utf8" });
      const rStr = spawnSync(process.execPath, [join(repoRoot, "tools/audit.mjs"), "--json", strJs], { encoding: "utf8" });
      check(!JSON.parse(rOk.stdout).findings.some((f) => f.gate === "10"), "audit 剥离 .ts 内 /* ... */ 块注释，不误报 gate 10");
      check(JSON.parse(rStr.stdout).findings.some((f) => f.gate === "10"), "audit 仍保留真实字符串中的 backdrop-filter 检出");
    } finally {
      rmSync(jsDir, { recursive: true, force: true });
    }
  }

  // design_diversity：2 桶 3 资源 PASS + dataviz 不算桶 FAIL
  const div2Buckets = await run("design_diversity", {
    c1: "色#006FE6/Inter/桶minimal/refero",
    c2: "色#1B365D/Source Serif 4/桶warmpaper/kami",
    c3: "色#192029/JetBrains Mono/桶minimal/minimal-gallery",
  });
  check(div2Buckets.includes("✅ PASS"), "design_diversity: 2 桶 × 3 个不同来源资源 → PASS");
  const divDatavizTrap = await run("design_diversity", {
    c1: "色#006FE6/Inter/桶minimal/refero",
    c2: "色#1F5AE0/IBM Plex Mono/桶dataviz/boardui",
    c3: "色#192029/Space Grotesk/桶minimal/minimal-gallery",
  });
  check(divDatavizTrap.includes("❌ FAIL"), "design_diversity: dataviz 不算风格桶 → 仅 1 桶判定 FAIL");

// ---- T8：design_diversity 的字体气质（「无衬线」「黑体」「sans」不能判成「衬线」）----
/** 从 design_diversity 的表格里取 c1 行的「字体气质」列 */
const fontToneOf = async (text) => {
  const out = await run("design_diversity", {
    c1: text,
    c2: "色#1B365D墨蓝/衬线宋体/桶warmpaper",
    c3: "色#FF5C00橙/等宽 JetBrains Mono/桶retro",
  });
  const row = out.split("\n").find((line) => line.startsWith("| c1 "));
  return (row ?? "").split("|")[3]?.trim() ?? "（缺行）";
};
for (const [text, want] of [
  ["色#0A0A0A/无衬线/桶darktech", "无衬线/展示"],
  ["色#111111/黑体展示/桶bold", "无衬线/展示"],
  ["色#FDFCF8/衬线大标题/桶editorial", "衬线"],
  ["色#161B22/等宽 IBM Plex Mono/桶dataviz", "等宽"],
  ["色#FFFFFF/Plus Jakarta Sans/桶dataviz", "无衬线/展示"],
  ["字体栈 Inter, sans-serif/桶minimal", "无衬线/展示"],
  ["字体 Playfair Display, serif/桶editorial", "衬线"],
]) {
  const got = await fontToneOf(text);
  check(got === want, `fontTone「${text}」→ ${want}（实际 ${got}）`);
}

rmSync(dir, { recursive: true, force: true });

// ---- T6：快照接进 lookup / route（stale / 断链 / 路径 100% existsSync）----
const META_OF = (slug) => `assets/evidence/${slug}/META.json`;

// 真实 4 条：命中的资源要带出真实路径，未采集的绝不带路径（EVD-5）
const lk = await runRaw("design_lookup", { branch: "A2", stage: 1 });
const lkText = lk.content[0].text;
check(lkText.includes(META_OF("linear-dark")), "design_lookup 命中 linear-dark → 输出 evidence 路径");
check(lkText.includes(META_OF("dembrandt")), "design_lookup 命中 dembrandt → 输出 evidence 路径");
check(lkText.includes("EVD-5"), "缺失快照有 warn 且不带路径");
const lkEvidence = lk.details?.evidence ?? [];
check(lkEvidence.length >= 2, `lookup 的 details.evidence 带出 ≥2 条（${lkEvidence.length}）`);
check(
  lkEvidence.length > 0 && lkEvidence.every((e) => existsSync(e.path)),
  "lookup 输出的 evidence 路径 100% existsSync（EVD-5）",
);
check(
  lkEvidence.every((e) => e.stale === false && e.rel === `assets/evidence/${e.slug}/META.json`),
  "lookup 的 evidence 明细带 stale 与相对形态",
);

// 36 格全覆盖：文本里出现的每个 META 路径都必须真实存在
const ghost = [];
for (const b of ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3"]) {
  for (const st of [1, 2, 3, 4]) {
    const out = await runRaw("design_lookup", { branch: b, stage: st });
    const detail = out.details?.evidence ?? [];
    if (detail.length === 0 && /META\.json/.test(out.content[0].text)) {
      ghost.push(`${b}·${st}（文本有路径但 details 为空）`);
    }
    for (const e of detail) if (!existsSync(e.path)) ghost.push(`${b}·${st}→${e.path}`);
  }
}
check(ghost.length === 0, `36 格 lookup 的 evidence 路径 100% 存在（幽灵：${ghost.join(", ") || "无"}）`);

// route：命中的桶代表也要带真实路径
const rt = await runRaw("design_route", { query: "SaaS 落地页" });
const rtEvidence = rt.details?.evidence ?? [];
check(rt.content[0].text.includes(META_OF("linear-dark")), "design_route 命中 darktech → 输出 linear-dark 快照");
check(
  rtEvidence.length > 0 && rtEvidence.every((e) => existsSync(e.path)),
  "route 输出的 evidence 路径 100% existsSync（EVD-5）",
);

// 未采集 → 不输出路径：隔离成空 assets 目录，不依赖「真实数据里恰好哪条还没采」
const emptyAssets = mkdtempSync(join(tmpdir(), "dr-empty-assets-"));
try {
  mkdirSync(join(emptyAssets, "tokens"), { recursive: true });
  process.env.DESIGN_ASSETS_DIR = emptyAssets;
  try {
    const none = await runRaw("design_lookup", { branch: "A2", stage: 1 });
    const noneText = none.content[0].text;
    check(!/META\.json/.test(noneText), "一条快照都没有时不输出任何路径（禁止幽灵文件）");
    check(noneText.includes("EVD-5"), "全缺失时给 EVD-5 汇总");
  } finally {
    delete process.env.DESIGN_ASSETS_DIR;
  }
} finally {
  rmSync(emptyAssets, { recursive: true, force: true });
}

// 91 天 → stale：用隔离的 assets 目录（不动真实快照）
const assets = mkdtempSync(join(tmpdir(), "dr-assets-"));
try {
  mkdirSync(join(assets, "tokens"), { recursive: true });
  const dir91 = join(assets, "evidence", "linear-dark");
  mkdirSync(dir91, { recursive: true });
  const capturedAt = new Date(Date.now() - 91 * 24 * 60 * 60 * 1000).toISOString();
  writeFileSync(
    join(dir91, "META.json"),
    JSON.stringify({
      slug: "linear-dark",
      url: "https://www.shadcn.io/design/linear",
      capturedAt,
      quality: "优",
      bucket: "darktech",
      shots: ["desktop", "mobile"],
      colors: 1580,
      stale: false,
      humanEdited: false,
      source: "design-evidence 1.0",
    }),
  );
  process.env.DESIGN_ASSETS_DIR = assets;
  try {
    const old = await runRaw("design_lookup", { branch: "A2", stage: 1 });
    const text = old.content[0].text;
    check(/stale/.test(text) && text.includes("距今 91 天"), "capturedAt 距今 91 天 → lookup 标 stale");
    check(text.includes(join(dir91, "META.json")), "stale 快照仍输出真实路径");
    check((old.details?.evidence ?? []).some((e) => e.slug === "linear-dark" && e.stale === true), "details 里 stale:true");
    check(!text.includes(META_OF("dembrandt")), "同批缺失的快照不输出路径");
  } finally {
    delete process.env.DESIGN_ASSETS_DIR;
  }
} finally {
  rmSync(assets, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
