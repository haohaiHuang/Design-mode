/**
 * checks/dsh-parity.test.mjs — pi extension 与 DSH 插件的检查器一致性（零依赖）
 *
 * 为什么需要：`~/.dsh/.../plugins/design-router/` 是 **手工副本**（install 脚本只管 pi 侧），
 * 移植时漏过一整个模块也没人发现。实测 2026-11-05：DSH 的 design_audit 描述里写着跑
 * EM-2/EM-3/EM-5，代码里却没有 motion.mjs、也没有 runMotionChecks —— 同一个文件在 pi 报
 * 3 类动效缺陷、在 DSH 一条不报，而工具描述在骗模型。
 *
 * 两道断言：
 *   A. 模块清单：index.ts 里 runtime import 的每个 checks/*.ts，DSH 必须有同名 .mjs。
 *   B. 差分：同一段 CSS 喂给两份实现，findings 必须逐项相同（防"文件在、逻辑已漂"）。
 *
 * 运行: node checks/dsh-parity.test.mjs            → 默认 SKIP（pi 与 DSH 已分家）
 *       DSH_DESIGN_ROUTER_PLUGIN=<dir> node ...   → 显式比对；目录不存在则报错退出 1
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { runMotionChecks as piMotion } from "../../../tools/lib/motion.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
// 2026-11-10 起 pi 与 DSH 分家：默认不比对，只有显式设 DSH_DESIGN_ROUTER_PLUGIN 时才跑。
// 分家前的两个对照目标（~/.dsh/.agent-presets/<id> 已死、~/Desktop/DSH 那个是活副本）不再被默认钉住。
// 需要临时校验历史一致性时才指定，例如：
//   DSH_DESIGN_ROUTER_PLUGIN=~/Desktop/DSH/Chat/Design-Agent/plugins/design-router node checks/dsh-parity.test.mjs
const DSH = process.env.DSH_DESIGN_ROUTER_PLUGIN || "";

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

if (!DSH) {
  console.log("⏭ SKIP: 未设 DSH_DESIGN_ROUTER_PLUGIN（pi 与 DSH 已分家，默认不比对）");
  process.exit(0);
}

if (!existsSync(DSH)) {
  console.log(`❌ 设了 DSH_DESIGN_ROUTER_PLUGIN 但目录不存在（${DSH}）`);
  process.exit(1);
}

// ── A. 模块清单 ──────────────────────────────────────────────────────────────
const src = readFileSync(join(HERE, "../index.ts"), "utf8"); // 壳层：工具名注册表
const core = readFileSync(join(HERE, "../../../tools/core.mjs"), "utf8"); // 能力层：检查器接线
const runtimeModules = [...core.matchAll(/from "\.\/lib\/([a-z-]+)\.mjs"/g)].map((m) => m[1]);
check(runtimeModules.length >= 8, `tools/core.mjs 里识别到 ${runtimeModules.length} 个 runtime 检查器模块`);
for (const name of runtimeModules) {
  check(existsSync(join(DSH, "checks", `${name}.mjs`)), `DSH 有 checks/${name}.mjs`);
}

// ── A2. 接线：模块在 ≠ 被调用（本轮踩的是"文件缺失"，"文件在、没接进 audit"同样静默）──
const dshIndex = readFileSync(join(DSH, "index.mjs"), "utf8");
const importedFns = [...core.matchAll(/import \{([^}]+)\} from "\.\/lib\/([a-z0-9-]+)\.mjs"/g)]
  .flatMap(([, names]) => names.split(",").map((n) => n.trim().split(/\s+as\s+/)[0]))
  .filter((n) => n.startsWith("run"));
for (const fn of importedFns) {
  check(new RegExp(`\\.\\.\\.${fn}\\(`).test(dshIndex), `DSH 的 design_audit 真的调用了 ${fn}`);
}

// ── B. 差分：同一输入，两份实现必须给同样的 findings ──────────────────────────
const KIND = { css: "css" };
const run = (fn, path, content) => fn([{ path, content, kind: KIND[path.split(".").pop()] ?? "other" }]);
const norm = (a) =>
  JSON.stringify(a.map((x) => ({ gate: x.gate, rule: x.rule, severity: x.severity, location: x.location, message: x.message })));

/** 错误写法：三条 EM 都应命中（EM-3 进入方向 / EM-2 首帧 scale(0) / EM-5 超长） */
const BAD = `
.tip { opacity: 0; }
.tip.open { opacity: 1; transition: opacity 200ms ease-in; }
@keyframes popIn { from { transform: scale(0) } to { transform: scale(1) } }
.card-in { animation: popIn 250ms ease-out; }
.panel.open { transition: opacity 420ms ease-out; }
`;
/** 合法写法：离场用 ease-in、缩没离场、overlay 超长——都不许报 */
const LEGAL = `
.modal.closed { opacity: 0; transition: opacity 200ms ease-in; }
@keyframes fadeOut { from { transform: scale(1) } to { transform: scale(0) } }
.modal-out { animation: fadeOut 240ms ease-in; }
.drawer.open { transition: opacity 420ms ease-out; }
`;
/** 干净写法：一条都不该报 */
const CLEAN = `
.btn { transition: background 120ms cubic-bezier(.2,.8,.2,1); }
`;

const motionPath = join(DSH, "checks", "motion.mjs");
if (!existsSync(motionPath)) {
  check(false, `DSH 有 checks/motion.mjs（缺失 ⇒ design_audit 少 EM-2/EM-3/EM-5/EM-17）`);
} else {
  const { runMotionChecks: dshMotion } = await import(pathToFileURL(motionPath).href);
  for (const [label, css] of [
    ["错误写法", BAD],
    ["合法写法（反例）", LEGAL],
    ["干净写法", CLEAN],
  ]) {
    const a = norm(run(piMotion, "fixture.css", css));
    const b = norm(run(dshMotion, "fixture.css", css));
    check(a === b, `${label}：pi 与 DSH 结论一致${a === b ? "" : `\n     pi  ${a}\n     dsh ${b}`}`);
    if (a !== b) break;
  }
  const badCount = run(piMotion, "fixture.css", BAD).length;
  check(badCount >= 3, `错误写法至少报 3 条（实际 ${badCount}）——防两边都"一致地不报"`);
}

// ── C. Tool 层：注册的工具名集合（gate 相等 ≠ 工具相等，这次工具层靠人工漏过）──────────
// 有意分叉必须先登记：登记要写理由；登记"过期"（两侧都有了）或"拼错"（自己那侧没有）都会红。
const TOOL_EXEMPT = {
  // 文档化的有意分叉：只登记"确定不做/暂不做"，理由写清楚；做了就得删登记（过期会红）
  piOnly: {
    design_research: "DSH 用「web_search + 本地台账」退化链替代，不移植（见 SKILL.md DSH 平台段）",
    hallmark_study_fetch: "DSH 用 dembrandt / defuddle 做 URL→token，不移植",
  },
  dshOnly: {
    design_search: "2026-11-09 DSH 新增（110 条资源自由文本检索）；pi 用 design_lookup 先给分支，不做",
    design_gap: "2026-11-09 DSH 新增（缺口记录写 ~/.dsh/design-router-gaps.json）；pi 无对应日志口径，不做",
  },
};
const toolNames = (src) => new Set([...src.matchAll(/name: "(design_[a-z_]+|hallmark_study_fetch)"/g)].map((m) => m[1]));
const piTools = toolNames(src);
const dshTools = toolNames(dshIndex);
const piOnly = [...piTools].filter((t) => !dshTools.has(t));
const dshOnly = [...dshTools].filter((t) => !piTools.has(t));

for (const t of piOnly) {
  if (t in TOOL_EXEMPT.piOnly) continue;
  check(false, `pi 有 ${t}，DSH 没有（要么移植，要么在 TOOL_EXEMPT.piOnly 登记理由）`);
}
for (const t of dshOnly) {
  if (t in TOOL_EXEMPT.dshOnly) continue;
  check(false, `DSH 有 ${t}，pi 没有（要么移植，要么在 TOOL_EXEMPT.dshOnly 登记理由）`);
}
// 登记过期：豁免了却两侧都有 → 该删登记（否则豁免表会腐烂成免死金牌）
for (const t of Object.keys(TOOL_EXEMPT.piOnly)) {
  check(!dshTools.has(t), `TOOL_EXEMPT.piOnly 里的 ${t} 仍只在 pi 侧（登记有效）`);
  check(piTools.has(t), `TOOL_EXEMPT.piOnly 里的 ${t} 确在 pi 侧（拼写正确）`);
}
for (const t of Object.keys(TOOL_EXEMPT.dshOnly)) {
  check(!piTools.has(t), `TOOL_EXEMPT.dshOnly 里的 ${t} 仍只在 DSH 侧（登记有效）`);
  check(dshTools.has(t), `TOOL_EXEMPT.dshOnly 里的 ${t} 确在 DSH 侧（拼写正确）`);
}
check(
  piTools.size > 0 && dshTools.size > 0,
  `工具名解析非空（pi ${piTools.size} 个 / DSH ${dshTools.size} 个）——空集会让上面全变假绿`,
);

// ── D. 共享 .mjs 模块：两侧各存一份、各被自己 import，必须逐字节相同 ────────────
// 这两份没有"谁是上游"的生成链，改一边忘另一边时，gate 层三查仍可能全绿（因为比的是各自模块），
// 所以单独钉内容相等。
const SHARED_MJS = ["tools/lib/evidence.mjs", "tools/lib/handoff.mjs", "tools/lib/design-tokens.mjs"];
for (const rel of SHARED_MJS) {
  const mine = join(HERE, "..", rel);
  const theirs = join(DSH, rel);
  if (!existsSync(theirs)) {
    check(true, `${rel}：DSH 侧无副本（仅 pi / CLI 用）`);
    continue;
  }
  const same = readFileSync(mine, "utf8") === readFileSync(theirs, "utf8");
  check(same, `${rel} 两侧逐字节一致${same ? "" : "（改一边忘另一边了）"}`);
}

console.log(failed ? `\n❌ ${failed} 条不一致` : "\n✅ 两端检查器一致");
process.exit(failed ? 1 : 0);
