/**
 * checks/pool-scope.test.mjs — 池作用域回归测试（零依赖，import 真代码）
 *
 * 运行: node checks/pool-scope.test.mjs（或 checks/run-tests.mjs，自动收录；bun 下本文件委派 node 重跑）
 *
 * 防的是 Phase 6 D1 那一类缺陷：**任务相关池（logoExtra）泄漏进任务无关入口**
 * （design_lookup 签名里没有任务参数，按 stage 无条件合并 = 泄漏进全部 9 个分支）。
 * 修法是把 logoExtra 从 design_lookup 的合并里摘掉、只留给 design_route 的
 * logo 专项段 —— 这几条正反断言锁住它，并锁住两个反向坑：
 * ① 别过度修正（通用清单 hallmark/cheat 仍要合并）；② 别造成「登记后无人调用」
 * （专项段必须消费池里**每个键**，否则 logo-quality-floor 那类成员会失可达）。
 *
 * 测的是 index.ts 的真 default export（用 registerHooks 桩掉 pi 运行时才有的
 * `typebox`），不是复刻逻辑。只读，零副作用。
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTools } from "./pi-harness.mjs";

// 装载真 index.ts（桩 typebox）+ 收集已注册工具（细节见 pi-harness.mjs）
const { EXT, run } = await loadTools(fileURLToPath(import.meta.url));
const reg = JSON.parse(readFileSync(join(EXT, "../../tools/data/registry.json"), "utf8")); // 数据随 tools/ 走
let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};
const nameOf = (slug) => reg.resources.find((r) => r.slug === slug)?.name ?? `（缺 slug：${slug}）`;

// ═══ 0 · 池的形状被钉死（键集/键序 + 每个键的成员具名）═══
// 具名而非从数据导出：否则成员被静默删除时哨兵集跟着缩水，测试照过（Phase 6 回执 W1）。
// 键 2/4 也要钉 —— 它们不由 self-test 的 V 类断言兜底（键 2 的 logo-design-patterns 根本不在任何 route）。
const LOGO_POOL = {
  1: ["logggos", "logo-archive", "logoinspo", "logosystem", "logobook"], // 调研源
  2: ["logo-design-patterns"], // 转译原则
  4: ["logo-quality-floor"], // 验收底线
};
check(
  JSON.stringify(Object.keys(reg.logoExtra || {})) === JSON.stringify(Object.keys(LOGO_POOL)),
  `logoExtra 键为 ${JSON.stringify(Object.keys(LOGO_POOL))}（1 调研源 / 2 原则 / 4 底线），实际 ${JSON.stringify(Object.keys(reg.logoExtra || {}))}`,
);
for (const [stage, slugs] of Object.entries(LOGO_POOL)) {
  const actual = reg.logoExtra?.[stage];
  check(
    JSON.stringify(actual) === JSON.stringify(slugs),
    `logoExtra[${stage}] 恰为 ${slugs.length} 项 ${JSON.stringify(slugs)}，实际 ${JSON.stringify(actual)}`,
  );
}

// ═══ 1 · 正面：logo 任务从 design_route 拿得到专项资源，且池里每个键都被消费 ═══
const routeLogo = await run("design_route", { query: "logo 设计" });
check(routeLogo.includes("专项资源（logo 任务必查）"), "design_route(logo) 有「专项资源」段");
const need = Object.values(reg.logoExtra).flat().map(nameOf);
const missing = need.filter((n) => !routeLogo.includes(n));
check(missing.length === 0, `design_route(logo) 列出 logoExtra **全部 ${need.length} 项**（含键 2/4）${missing.length ? `（缺：${missing.join(", ")}）` : ""}`);

// ═══ 2 · 反面：任务相关池绝不进 design_lookup（9 分支 × 4 环节 = 36 格）═══
// 哨兵取全量池名，不只键 1 —— 标签说「任务相关池」，就得覆盖池里每一项。
const BRANCHES = ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3"];
const leaks = [];
for (const b of BRANCHES) {
  for (const st of [1, 2, 3, 4]) {
    const text = await run("design_lookup", { branch: b, stage: st });
    for (const n of need) if (text.includes(n)) leaks.push(`${b}·${st} ← ${n}`);
  }
}
check(leaks.length === 0, `design_lookup 36 格均不含任务相关池（logoExtra）${leaks.length ? `（泄漏：${leaks.join(" | ")}）` : ""}`);

// ═══ 3 · 别过度修正：通用质量清单（hallmark / cheat）仍按环节合并 ═══
const lk2 = await run("design_lookup", { branch: "A2", stage: 2 });
check(lk2.includes(nameOf("hallmark-anti-patterns")), "design_lookup 仍合并 hallmarkExtra（环节 2 禁忌清单）");
check(lk2.includes(nameOf("interfaces-cheat-sheet")), "design_lookup 仍合并 cheatExtra（环节 2 细节 craft）");
const lk4 = await run("design_lookup", { branch: "A2", stage: 4 });
check(
  lk4.includes(nameOf("kill-ai-slop")) && lk4.includes(nameOf("hallmark-slop-test")),
  "环节 4 校验清单成对：kill-ai-slop + hallmark-slop-test（Phase 6 D2 补挂）",
);

// ═══ 4 · 有意排除要有守门（build-registry.mjs LOGO_EXTRA 注释声明）═══
check(
  !routeLogo.includes(nameOf("logo-background-styles")) && (reg.routes.B1?.["2"] || []).includes("logo-background-styles"),
  "logo-background-styles 有意排除出 logo 池（只在 B1·2 海报）；若改挂载，同改此处与注释",
);

process.exit(failed ? 1 : 0);
