/**
 * checks/g4.test.mjs — G4 全桶路由回归（零浏览器 · 只读 · 不联网）
 *
 * 运行: checks/run-tests.mjs 收录（bun 下经 pi-harness 委派 node 重跑）
 * 计数口径: harness 交接前的 3 条断言在 bun 与 node 两段进程各打一次，
 *           bun 下 `run-tests.mjs` 会显示 946 而 node 下是 943 —— 以 node 为准。
 *
 * 为什么有这一份：T13 的 G4 是**人工只读复验**——五条标准查询各跑一遍、肉眼核对 4 桶都有
 * 带桶快照。人工结论没被任何测试钉住，于是「删掉任意一条带桶快照」五条基线命令全绿。
 * 这份文件把那张映射表变成可复算的断言：调**真** `design_route`（经 pi-harness 装载
 * index.ts，不复刻路由逻辑），从它渲染出的「### 快照」段里读桶，不另写一套判定。
 *
 * 数据只认仓库内 `skills/design-mode/assets` 与 `data/registry.json`：
 * `DESIGN_ASSETS_DIR` 指向仓库副本，并断言每条快照路径都落在仓库 assets 下——
 * 本机 `~/.agents` 装没装、旧到哪一版，都不会让这里变绿或变红。
 *
 * 判据（缺一即红，且打印「桶 → 查询 → 缺失」，不只报总数）：
 *   G4-1 五条标准查询都命中路由表，各列出 ≥2 个路由桶；
 *   G4-2 每条查询的快照段覆盖**它自己**列出的每个桶（各 ≥1 条带桶快照）；
 *   G4-3 五条合并后 4 桶全部命中，且没有表外的桶混进来；
 *   G4-4 快照段只收带桶快照，路径均为仓库内真实文件（EVD-5 + 隔离证明）；
 *   G4-5 文本快照段与 details.evidence 同源（显示与结构化数据不漂移）。
 *
 * 反例一节证明断言不是恒真：合成一份「路由有桶、快照段没有」的文本，必须报缺口。
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../../.."); // ~/.pi/agent（skills/design-mode 软链至 ~/.agents）
const ASSETS = join(REPO, "skills/design-mode/assets");

/** T13 的五条标准查询：海报/文档/移动各代表一类需求，合起来覆盖 4 桶 */
const QUERIES = ["数据仪表盘", "SaaS 落地页", "海报品牌", "文档博客", "移动APP"];

/** 桶集合写死（不从被测对象导出）：预期值自证，少一个桶或改名都要在这里红一次 */
const EXPECTED_BUCKETS = ["minimal", "darktech", "editorial", "warmpaper"];

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

// ───────────────────────── 纯解析：输出文本 → 事实（可在合成样本上复算） ─────────────────────────
/** 路由桶：`- **[<桶>]**` 行（主桶段 + 次桶段），顺序即输出顺序 */
const routedBucketsOf = (text) => [...text.matchAll(/^- \*\*\[([a-z0-9-]+)\]\*\*/gm)].map((m) => m[1]);

/** 快照段的行：`### 快照（…）` 起，到下一个 `### ` 或 `铁律` 之前 */
const snapshotLinesOf = (text) => {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.startsWith("### 快照"));
  if (start < 0) return [];
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^### /.test(lines[i]) || /^铁律/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out;
};

/** 一条快照：`- <slug> → <路径>（采集于 … · 良 · 桶 <桶>）`；桶从元信息里读，不从 slug 猜 */
const snapshotEntriesOf = (text) =>
  snapshotLinesOf(text)
    .map((line) => /^- (\S+) → (\S+)（([^（）]*)）$/.exec(line.trim()))
    .filter(Boolean)
    .map((m) => ({ slug: m[1], path: m[2], meta: m[3], bucket: /桶 ([a-z0-9-]+)/.exec(m[3])?.[1] ?? null }));

/**
 * G4-2 的判据：路由桶里哪些桶在快照段没有对应快照。
 * 返回的就是对外要打印的三段式——「桶 → 查询 → 缺失」，缺哪个桶就点哪个桶。
 */
const coverageGaps = (query, text) => {
  const covered = new Set(snapshotEntriesOf(text).map((e) => e.bucket).filter(Boolean));
  return routedBucketsOf(text)
    .filter((b) => !covered.has(b))
    .map((b) => `${b} → ${query} → 缺失（该桶无带桶快照）`);
};

// ───────────────────────── 反例：断言不能恒真 ─────────────────────────
const SYNTH_FULL = `### 主桶（必查，各取 ≥1 候选源）
- **[minimal]** 极简现代 … 代表: x｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[warmpaper]** 暖纸人文 … 代表: y｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- x → /repo/assets/evidence/x/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
- y → /repo/assets/evidence/y/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 warmpaper）

铁律：3 候选来自 ≥2 桶。
`;
check(coverageGaps("合成完整", SYNTH_FULL).length === 0, "合法写法：路由桶都在快照段里 → 零缺口");
const synthGap = coverageGaps("合成缺桶", SYNTH_FULL.replace("- **[warmpaper]**", "- **[darktech]**"));
check(
  synthGap.length === 1 && synthGap[0] === "darktech → 合成缺桶 → 缺失（该桶无带桶快照）",
  `反例：路由有桶但快照段没有 → 打印「桶 → 查询 → 缺失」（实际 ${synthGap.join(" / ") || "无"}）`,
);

// ───────────────────────── 装载真工具（只读） ─────────────────────────
check(existsSync(join(ASSETS, "evidence")), `仓库内快照目录存在（${join(ASSETS, "evidence")}）`);

// 只在「本次进程」里把 assets 指向仓库副本：不读 ~/.agents、不读 ~/.pi 的安装态产物
process.env.DESIGN_ASSETS_DIR = ASSETS;
const { loadTools } = await import("./pi-harness.mjs");
const { tools, runRaw } = await loadTools(fileURLToPath(import.meta.url));
check(typeof tools.design_route?.execute === "function", "design_route 已注册（真 index.ts 装载成功）");

// ───────────────────────── G4-1 / G4-2：逐条查询 ─────────────────────────
const results = [];
for (const query of QUERIES) {
  const raw = await runRaw("design_route", { query });
  results.push({ query, text: raw.content[0].text, evidence: raw.details?.evidence ?? [] });
}

const unmatched = results.filter((r) => !/^匹配模式: /m.test(r.text)).map((r) => r.query);
check(unmatched.length === 0, `5 条查询全部命中路由表（未命中：${unmatched.join("、") || "无"}）`);

const thin = results.filter((r) => routedBucketsOf(r.text).length < 2);
check(thin.length === 0, `每条查询列出 ≥2 个路由桶（不足：${thin.map((r) => `${r.query} ${routedBucketsOf(r.text).length} 个`).join("、") || "无"}）`);

const noSection = results.filter((r) => snapshotEntriesOf(r.text).length === 0);
check(noSection.length === 0, `每条查询都有非空的快照段（空段：${noSection.map((r) => r.query).join("、") || "无"}）`);

for (const r of results) {
  const gaps = coverageGaps(r.query, r.text);
  check(gaps.length === 0, `「${r.query}」快照段覆盖自身路由桶${gaps.length ? `｜${gaps.join("；")}` : ""}`);
}

// ────────────────── G4-3：五条合并覆盖 4 桶 ──────────────────
/** 桶 → 首次命中的查询（只用于打印，不参与判定） */
const coveredBy = new Map();
for (const r of results) {
  for (const e of snapshotEntriesOf(r.text)) {
    if (e.bucket && !coveredBy.has(e.bucket)) coveredBy.set(e.bucket, `${r.query}:${e.slug}`);
  }
}
const missingBuckets = EXPECTED_BUCKETS.filter((b) => !coveredBy.has(b));
check(
  missingBuckets.length === 0,
  `4 桶各 ≥1 条带桶快照（缺失：${missingBuckets.map((b) => `${b} → 全部 ${QUERIES.length} 条查询 → 缺失`).join("；") || "无"}）`,
);

const unknown = [...coveredBy.keys()].filter((b) => !EXPECTED_BUCKETS.includes(b));
check(unknown.length === 0, `快照段没有表外的桶混进来（表外：${unknown.join("、") || "无"}）`);

// 路由数据同步：主/次桶段不得再出现下线桶（bold / liquid / retro）或未登记的桶名
const illegalRouted = [...new Set(results.flatMap((r) => routedBucketsOf(r.text)))].filter((b) => !EXPECTED_BUCKETS.includes(b));
check(illegalRouted.length === 0, `路由出的桶全部合法（表外：${illegalRouted.join("、") || "无"}）`);
check(
  new Set(results.flatMap((r) => routedBucketsOf(r.text))).size === EXPECTED_BUCKETS.length,
  `5 条查询合起来把 4 个桶都路由到了（实际 ${new Set(results.flatMap((r) => routedBucketsOf(r.text))).size} 个）`,
);

// ───────────────────────── G4-4：只收带桶快照 + 路径真实且在仓库内 ─────────────────────────
const entries = results.flatMap((r) => snapshotEntriesOf(r.text).map((e) => ({ ...e, query: r.query })));
const noBucket = entries.filter((e) => !e.bucket);
check(noBucket.length === 0, `快照段只收带桶快照（无桶快照混入：${noBucket.map((e) => `${e.query}:${e.slug}`).join("、") || "无"}）`);

const ghost = entries.filter((e) => !existsSync(e.path));
check(ghost.length === 0, `快照路径 100% 真实存在（幽灵：${ghost.map((e) => e.path).join(", ") || "无"}）`);

const outside = entries.filter((e) => !e.path.startsWith(ASSETS + "/"));
check(
  outside.length === 0,
  `快照路径全部来自仓库 assets（不从 ~/.agents 读：${outside.map((e) => e.path).join(", ") || "无"}）`,
);

// ───────────────────────── G4-5：文本与 details 同源 ─────────────────────────
const drifted = results.filter((r) => {
  const textSlugs = snapshotEntriesOf(r.text).map((e) => e.slug).sort().join(",");
  const detailSlugs = (r.evidence ?? []).map((e) => e.slug).sort().join(",");
  return textSlugs !== detailSlugs;
});
check(
  drifted.length === 0,
  `快照段与 details.evidence 同源（漂移：${drifted.map((r) => `${r.query}[${snapshotEntriesOf(r.text).map((e) => e.slug)} vs ${(r.evidence ?? []).map((e) => e.slug)}]`).join("；") || "无"}）`,
);

// 独立跑一次时看得见的映射表（不进断言计数）
console.log(`· 4 桶 ← ${EXPECTED_BUCKETS.map((b) => `${b}←${coveredBy.get(b) ?? "缺失"}`).join(" ")}`);

delete process.env.DESIGN_ASSETS_DIR;
console.log(failed ? `\n❌ G4 未通过` : `\n✅ G4 通过：${QUERIES.length} 条查询覆盖 ${EXPECTED_BUCKETS.length} 桶`);
process.exit(failed ? 1 : 0);
