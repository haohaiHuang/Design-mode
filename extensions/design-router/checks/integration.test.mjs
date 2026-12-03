/**
 * checks/integration.test.mjs — registry / study / 路由表 回归测试（零依赖）
 *
 * 运行: bun checks/integration.test.mjs（或 bun checks/run-tests.mjs）
 *
 * 补回原 `tests/self-test.ts` 消失后没人测的 3 项：registry 完整性（是否与
 * registry.md 同步）、study 加载、触发词（routing 表与桶名的一致性）。
 *
 * 唯一会碰文件的是「重跑生成器验同步」那条 —— 跑前备份、有变化就还原，
 * 所以测试本身不修改任何东西。
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dnaSelfTest, fetchDna } from "../../../tools/lib/study.mjs";

const HERE = import.meta.dirname ?? fileURLToPath(new URL(".", import.meta.url)); // checks/
const EXT = join(HERE, ".."); // design-router/
const REG = join(HERE, "../../../tools/data/registry.json"); // 工具层数据随 tools/ 走
const MAN = join(HERE, "../../../tools/data/manifest.json");
const GEN = join(EXT, "scripts/build-registry.mjs");

// ═══ 已登记异常 ═══
// 这些不判「通过」，只判「没有新增」。登记 ≠ 修好，是「已知且不再扩大」。
// 每次运行都会以 ⚠️ 打印出来，避免它们被忘掉。
const KNOWN = {
  emptyPool: new Set(["B3·1", "C3·1"]), // 只有这两个分支的阶段 1 真空（B3·4 / C2·4 被 hallmarkExtra 填满；logoExtra 自 Phase 6 起不再进 design_lookup）
};

const reg = JSON.parse(readFileSync(REG, "utf8"));
const man = JSON.parse(readFileSync(MAN, "utf8"));
const bucketNames = new Set(Object.keys(reg.buckets));
const BRANCHES = ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3"];

// ---- 一致性：跑生成器 → 两个文件应当一字不变（否则技能树内任一文件改了 / 常量改了没重跑）----
// 生成物已不含任何随环境变的字段（原 designReferencesSource 嵌 git rev，属自指字段，已改为内容派生的
// designReferencesHash）→ 仓库里跑与部署副本里跑结果逐字节相同，无需归一化。
const before = { reg: readFileSync(REG, "utf8"), man: readFileSync(MAN, "utf8") };
const run = spawnSync(process.execPath, [GEN], { encoding: "utf8" });
const after = { reg: readFileSync(REG, "utf8"), man: readFileSync(MAN, "utf8") };
// 生成器崩了 → after 与 before 必然相同，绝不能当成“与生成器输出一致”
const genOk = run.status === 0;
const drifted = after.reg !== before.reg || after.man !== before.man;
if (drifted) {
  writeFileSync(REG, before.reg);
  writeFileSync(MAN, before.man);
}

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

// ═══ 1 · registry 完整性 ═══
check(reg.resources?.length > 0, `registry.json 可解析，${reg.resources?.length} 条资源`);

const REQUIRED = ["slug", "name", "role", "form", "level", "source"];
const missing = reg.resources.filter((r) => REQUIRED.some((k) => typeof r[k] !== "string" || r[k] === ""));
check(missing.length === 0, `每条资源字段齐全（${REQUIRED.join("/")}）${missing.length ? ` 缺：${missing.slice(0, 3).map((r) => r.slug).join(", ")}` : ""}`);

// bucket 是可选的：只有进 4 桶风格池的资源才有（91 条里 22 条有）。有则必须合法。
const badBucket = reg.resources.filter((r) => r.bucket !== undefined && !bucketNames.has(r.bucket));
check(badBucket.length === 0, `带 bucket 的资源桶名全部合法${badBucket.length ? `（错值：${badBucket.slice(0, 3).map((r) => r.slug + "→" + r.bucket).join(", ")}）` : ""}`);

// 回归：`poster-compositions` 曾同时指「32 构图词典」(R) 与「落地页子集」(C)，
// 因为 slug 映射按名字子串匹配、首个生效，两条撞成一个 slug。危害在于查找用 find：
// 0 条 = 查不到；2 条 = 静默返回错的那条（design_lookup 的 环节 2 会拿到调研源）。
// 所以要求：routes 引用的每个 slug 恰好解析到 1 条资源。
const routeSlugs = [...new Set(Object.values(reg.routes ?? {}).flatMap((st) => Object.values(st).flat()))];
const unresolved = routeSlugs.filter((s) => reg.resources.filter((r) => r.slug === s).length !== 1);
check(
  unresolved.length === 0,
  `${routeSlugs.length} 个被 routes 引用的 slug 各解析到恰好 1 条资源${unresolved.length ? `（异常：${unresolved.slice(0, 5).join(", ")}）` : ""}`,
);

check(BRANCHES.every((b) => reg.routes?.[b]), `routes 覆盖 9 个分支（缺：${BRANCHES.filter((b) => !reg.routes?.[b]).join(",") || "无"}）`);

// 阶段 1 空池 = design_lookup 环节 1 查不到候选，必须是「已登记」的
const emptyStage1 = BRANCHES.filter((b) => !(reg.routes[b]?.["1"]?.length > 0));
const newEmpty = emptyStage1.filter((b) => !KNOWN.emptyPool.has(`${b}·1`));
check(newEmpty.length === 0, `阶段 1 无新增空池${newEmpty.length ? `（新空池：${newEmpty.join(", ")}）` : ""}`);
// 反向：豁免登记本身会腐烂——池被填上后登记仍在，⚠️ 行就会把已不空的池报成空池（误导后续读者）。
// 过期即失败：把该项从 KNOWN 删掉是一行改动，而"登记过期"没人看得见。
const staleKnown = [...KNOWN.emptyPool].filter((k) => !emptyStage1.includes(k.split("·")[0]));
check(staleKnown.length === 0, `已登记空池不得过期${staleKnown.length ? `（${staleKnown.join(", ")} 已不再是空池，请从 KNOWN 移除）` : ""}`);

check(man.registryGenerated === reg.generated, `manifest 指纹与 registry 一致（${man.registryGenerated} / ${reg.generated}）`);
check(existsSync(join(HERE, "../../..", reg.source)), `真源存在：${reg.source}`);

check(run.status === 0, `生成器可跑通（退出码 ${run.status}）`);
check(
  genOk && !drifted,
  !genOk
    ? "生成器执行失败，未进入字节比对（先修生成器）"
    : drifted
      ? "registry.json / manifest.json 与生成器输出不一致（已还原原文件，请重跑 scripts/build-registry.mjs）"
      : "registry.json + manifest.json 与生成器输出一致（改 registry.md 后重跑过）",
);

// ═══ 2 · 触发词 / 路由表 ═══
const routing = Object.entries(reg.routing ?? {});
check(routing.length === 9, `routing 有 9 组触发词（实际 ${routing.length}）`);
check(routing.every(([, v]) => Array.isArray(v.primary) && v.primary.length > 0), "每组触发词都指向了主桶");

// primary/secondary 指向 8 个风格桶；extra 指向的是「额外池」（logoExtra/hallmarkExtra/cheatExtra），不是桶
const extraPools = new Set(["logo", "hallmark", "cheat"].filter((k) => reg[`${k}Extra`]));
const badRef = [
  ...routing.flatMap(([, v]) => [...(v.primary ?? []), ...(v.secondary ?? [])]).filter((b) => !bucketNames.has(b)),
  ...routing.map(([, v]) => v.extra).filter(Boolean).filter((e) => !extraPools.has(e)),
];
check(badRef.length === 0, `routing 引用的桶名/池名全部存在${badRef.length ? `（错值：${[...new Set(badRef)].join(", ")}）` : ""}`);

const used = new Set(routing.flatMap(([, v]) => [...(v.primary ?? []), ...(v.secondary ?? [])]));
const dead = [...bucketNames].filter((b) => !used.has(b));
check(dead.length === 0, `无死桶（没被任何触发词组引用：${dead.join(", ") || "无"}）`);

// ═══ 3 · study 加载 ═══
check(dnaSelfTest(), "study.ts 加载成功（dnaSelfTest 通过）");
const rejected = await fetchDna("not-a-url").then(
  () => false,
  () => true,
);
check(rejected, "fetchDna 对非法 URL 会 reject（不静默吞错）");

// ═══ 已登记异常（不判失败，只提醒）═══
if (KNOWN.emptyPool.size) console.log(`\n⚠️ 已登记空池 ${KNOWN.emptyPool.size} 处（design_lookup 会返回空池 + 退化链）：${[...KNOWN.emptyPool].join("  ")}`);

process.exit(failed ? 1 : 0);
