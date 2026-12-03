/**
 * checks/evidence.test.mjs — 快照证据层的纯逻辑 + 写盘决策（零依赖、**不需要浏览器**）
 *
 * 运行: node checks/evidence.test.mjs
 *
 * 覆盖三类容易静默退化的事：
 *   1. schema：缺 selector/source / 缺 META 字段 / slug 对不上目录 → 必须显式 error；
 *   2. 幂等：连跑两次不产生第二份、不动 humanEdited（用临时目录真写盘）；
 *   3. 显式失败：404 写 failed + 原因，且不产出空 tokens；汇总 skipped 必带原因。
 *
 * 浏览器只负责采集；这里用假 snapshot 喂数据，所以无浏览器也能回归。
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  BUCKETS,
  LIMITS,
  META_FIELDS,
  META_SOURCE,
  QUALITY_LEVELS,
  STALE_DAYS,
  checkBudget,
  describeEvidence,
  evidenceRelPath,
  extractUrl,
  formatEvidence,
  pageIdentity,
  parseEvidenceArgs,
  qualityOf,
  readEvidence,
  selectCandidates,
  staleFor,
  summarizeResults,
  tokensFromSnapshot,
  validateMeta,
  validateTokensDoc,
  writePlan,
} from "../../../tools/lib/evidence.mjs";
import { EvidenceFailure, defaultRoot, judgePageIdentity, runBatch } from "../scripts/design-evidence.mjs";

let failed = false;
let total = 0;
const check = (cond, name, detail) => {
  total++;
  console.log(`${cond ? "✅" : "❌"} ${name}${cond || !detail ? "" : `\n     ${detail}`}`);
  if (!cond) failed = true;
};
const rules = (list) => list.map((e) => e.rule);
const hasRule = (list, rule) => list.some((e) => e.rule === rule);
const hasText = (list, text) => list.some((e) => String(e.message).includes(text));

const CAPTURED = "2026-11-05T01:02:03.000Z";
const validMeta = (over = {}) => ({
  slug: "demo",
  url: "https://example.com/",
  capturedAt: CAPTURED,
  quality: "良",
  bucket: "minimal",
  shots: ["desktop", "mobile"],
  colors: 42,
  stale: false,
  humanEdited: false,
  source: META_SOURCE,
  ...over,
});
const validTokens = (over = {}) => ({
  version: 1,
  slug: "demo",
  url: "https://example.com/",
  tokens: {
    bg: { value: "#ffffff", selector: "body", source: "computed:background-color" },
    fg: { value: "#111111", selector: "body" },
    "css:--radius": { value: "8px", source: "css-var" },
  },
  ...over,
});

const workDir = mkdtempSync(join(tmpdir(), "design-evidence-test-"));
const workRoot = join(workDir, "evidence");
const shotsRoot = join(workDir, "shots");
const cleanup = () => rmSync(workDir, { recursive: true, force: true });

const fakeResource = (slug, over = {}) => ({
  slug,
  name: slug,
  level: "主",
  bucket: "minimal",
  quality: "良",
  source: "https://example.com/",
  ...over,
});

const fakeSnapshot = (tokenOver = {}) => async (candidate) => ({
  tokensDoc: validTokens({ slug: candidate.slug, ...tokenOver }),
  meta: validMeta({
    slug: candidate.slug,
    quality: candidate.quality,
    bucket: candidate.bucket,
    ...(tokenOver.meta ?? {}),
  }),
});

try {
  // ─────────────────────────── tokens schema ───────────────────────────
  {
    const r = validateTokensDoc(validTokens(), { slug: "demo" });
    check(r.ok && r.errors.length === 0, "合法 tokens.json（selector-only / source-only / 两者都有）通过");
  }
  {
    const r = validateTokensDoc(validTokens({ tokens: { bg: { value: "#fff" } } }), { slug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-token-provenance"), "token 缺 selector 与 source → EVD-1");
    check(hasText(r.errors, "bg"), "反例定位到具体 token 名", JSON.stringify(r.errors));
  }
  {
    const r = validateTokensDoc(validTokens({ tokens: { bg: { selector: "body", source: "computed" } } }), { slug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-token-value"), "token 缺 value → EVD-1");
  }
  {
    const r = validateTokensDoc(validTokens({ tokens: {} }), { slug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-tokens-empty"), "空 tokens → 显式 error（不产出空 tokens）");
  }
  {
    const r = validateTokensDoc(validTokens({ slug: "other" }), { slug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-slug-mismatch"), "tokens.json slug 与目录名不一致 → EVD-3");
  }
  {
    const r = validateTokensDoc({ version: 1, slug: "demo", tokens: { bg: "body" } }, { slug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-token-shape"), "token 值不是对象 → error");
  }
  {
    const r = validateTokensDoc(validTokens({ version: 9 }), { slug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-tokens-version"), "未知 tokens.json version → error");
  }

  // ─────────────────────────── META schema ───────────────────────────
  {
    const r = validateMeta(validMeta(), { dirSlug: "demo" });
    check(r.ok && r.errors.length === 0, "合法 META（bucket=minimal）通过");
  }
  {
    const r = validateMeta(validMeta({ bucket: null }), { dirSlug: "demo" });
    check(r.ok, "bucket 显式 null 合法（工具/素材类资源）");
  }
  {
    let allCaught = true;
    const missed = [];
    for (const field of META_FIELDS) {
      const meta = validMeta();
      delete meta[field];
      const r = validateMeta(meta, { dirSlug: "demo" });
      if (r.ok || !hasText(r.errors, field)) {
        allCaught = false;
        missed.push(field);
      }
    }
    check(allCaught, `10 个必填字段逐个删除都能报 error（${META_FIELDS.length} 次）`, missed.join(","));
  }
  {
    const r = validateMeta(validMeta({ slug: "other" }), { dirSlug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-meta-slug-dir"), "META slug 与目录名不一致 → EVD-3");
  }
  {
    const r = validateMeta(validMeta({ capturedAt: "2026/11/05" }), { dirSlug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-meta-captured-at"), "capturedAt 非 ISO → error");
  }
  {
    const r = validateMeta(validMeta({ quality: "优秀" }), { dirSlug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-meta-quality"), "quality 不在词表 → error");
  }
  {
    const r = validateMeta(validMeta({ bucket: "neon" }), { dirSlug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-meta-bucket"), "bucket 不在 5 桶 → error");
  }
  {
    const r = validateMeta(validMeta({ shots: ["mobile", "watch"] }), { dirSlug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-meta-shots"), "shots 含未知视口 → error");
  }
  {
    const r = validateMeta(validMeta({ stale: "false", humanEdited: 0 }), { dirSlug: "demo" });
    check(!r.ok && r.errors.length >= 2, "stale/humanEdited 非布尔 → error", JSON.stringify(rules(r.errors)));
  }
  {
    const r = validateMeta(validMeta({ colors: 0 }), { dirSlug: "demo" });
    check(!r.ok && hasRule(r.errors, "evidence-meta-colors"), "colors=0 → error");
  }
  {
    check(BUCKETS.length === 5 && QUALITY_LEVELS.length === 5, "5 桶 / 5 个质量档的常量没有漂移");
    check(staleFor("2026-08-01T00:00:00Z", new Date("2026-11-05T00:00:00Z")) === true, "staleFor：96 天 → true");
    check(staleFor("2026-09-01T00:00:00Z", new Date("2026-11-05T00:00:00Z")) === false, "staleFor：65 天 → false");
    check(staleFor("not-a-date") === null, "staleFor：坏时间 → null（不默认 true/false）");
  }

  // ─────────────────────────── 选源 ───────────────────────────
  {
    check(extractUrl("见 `https://lucide.dev/`；CDN `https://unpkg.com/x.svg`") === "https://lucide.dev/", "extractUrl 取到官网页");
    check(extractUrl("npm `dembrandt`；仓库 `https://github.com/d/d`；官网 `https://dembrandt.com/`") === "https://dembrandt.com/", "extractUrl 跳过 GitHub，取到官网");
    check(extractUrl("仓库 `https://github.com/only/repo`") === null, "只有代码托管 → null（由调用方显式 skip）");
    check(extractUrl("本地目录 ~/Desktop/Design/zine") === null, "没有 URL → null");
  }
  {
    const ledger = { entries: { a: { quality: "优" }, b: { quality: "中" } } };
    check(qualityOf({ slug: "a", quality: "未评估" }, ledger) === "优", "台账质量覆盖 registry 的未评估");
    check(qualityOf({ slug: "b", quality: "优" }, ledger) === "优", "取台账与 registry 中更高的一档");
    check(qualityOf({ slug: "c", quality: "未评估" }, ledger) === "未评估", "无记录 → 未评估");
  }
  {
    const resources = [
      fakeResource("z-mid", { quality: "中" }),
      fakeResource("b-good", { quality: "良", level: "次" }),
      fakeResource("a-best", { quality: "优", level: "兜底" }),
      fakeResource("c-unrated", { quality: "未评估" }),
    ];
    const picked = selectCandidates(resources, {}, { minQuality: "良" });
    check(JSON.stringify(picked.map((r) => r.slug)) === JSON.stringify(["a-best", "b-good"]), "质量≥良 才入选，按质量降序", JSON.stringify(picked.map((r) => r.slug)));
    check(selectCandidates(resources, {}, { minQuality: "良" }).every((r) => r.url === "https://example.com/"), "候选带可渲染 URL");
    const capped = selectCandidates(resources, {}, { minQuality: "未评估", limit: 3 });
    check(capped.length === 3, "limit 生效");
    const only = selectCandidates(resources, {}, { minQuality: "良", slugs: ["b-good"] });
    check(only.length === 1 && only[0].slug === "b-good", "--slug 过滤生效");
    let threw = false;
    try {
      selectCandidates(resources, {}, { minQuality: "优秀" });
    } catch {
      threw = true;
    }
    check(threw, "未知 minQuality → 抛错（不静默返回空）");
  }

  // ─────────────────────────── 页面快照 → tokens ───────────────────────────
  {
    const snapshot = {
      vars: [
        ["--background", "oklch(0.145 0 0)"],
        ["--primary", "oklch(0.6 0.2 280)"],
        ["--color-red-500", "oklch(0.6 0.2 25)"],
        ["--tw-shadow", "0 0 #0000"],
        ["--header-height", "3.5rem"],
      ],
      samples: [
        { selector: "body", backgroundColor: "rgb(10, 10, 10)", color: "rgb(245, 245, 245)", borderColor: "rgb(40, 40, 40)", fontFamily: "Inter, sans-serif", paddingTop: "0px", transitionDuration: "0s", transitionTimingFunction: "ease" },
        { selector: "h1", color: "rgb(245, 245, 245)", fontFamily: "Inter Display, serif", fontSize: "72px", borderColor: "rgb(40, 40, 40)", borderRadius: "0px", paddingTop: "0px", transitionDuration: "0s", transitionTimingFunction: "ease" },
        { selector: "p", color: "rgb(170, 170, 170)", fontSize: "20px", borderColor: "rgb(40, 40, 40)", fontFamily: "Inter, sans-serif", paddingTop: "8px", borderRadius: "0px", transitionDuration: "0s", transitionTimingFunction: "ease" },
        { selector: "a", color: "rgb(120, 140, 255)", fontFamily: "Inter, sans-serif", paddingTop: "0px", borderRadius: "0px", transitionDuration: "0.2s", transitionTimingFunction: "cubic-bezier(0.25, 1, 0.5, 1)" },
        { selector: "[class*=card]", backgroundColor: "rgb(20, 20, 20)", color: "rgb(245, 245, 245)", borderColor: "rgb(40, 40, 40)", borderRadius: "28px", boxShadow: "rgba(0, 0, 0, 0.4) 0px 8px 24px", fontFamily: "Inter, sans-serif", paddingTop: "24px", transitionDuration: "0.2s", transitionTimingFunction: "cubic-bezier(0.25, 1, 0.5, 1)" },
        { selector: "code", fontFamily: "JetBrains Mono, monospace", color: "rgb(200, 200, 200)", backgroundColor: "rgb(30, 30, 30)", paddingTop: "2px", borderRadius: "4px", transitionDuration: "0s", transitionTimingFunction: "ease" },
      ],
    };
    const tokens = tokensFromSnapshot(snapshot);
    check(tokens.bg?.value === "rgb(10, 10, 10)" && tokens.bg.selector === "body", "bg 带元素来源");
    check(tokens.fg?.source === "computed:color", "fg 带属性来源");
    check(tokens["font-display"]?.value === "Inter Display, serif", "font-display 取 h1");
    check(tokens["font-mono"]?.value === "JetBrains Mono, monospace", "font-mono 取 code");
    check(tokens.accent?.value === "rgb(120, 140, 255)", "accent 取链接色（不等于 fg）");
    check(tokens["radius-lg"]?.value === "28px", "radius-lg 取最大圆角");
    check(tokens["space-1"]?.value === "8px" && tokens["space-2"]?.value === "24px", "space 按数值升序，最多 4 档");
    check(tokens["css:--background"]?.selector === ":root" && tokens["css:--background"]?.source === "css-var", "语义 CSS 变量带 :root/css-var 溯源");
    check(!tokens["css:--color-red-500"] && !tokens["css:--tw-shadow"] && !tokens["css:--header-height"], "调色板 / Tailwind / 布局变量被过滤");
    const validated = validateTokensDoc({ version: 1, slug: "demo", url: "https://example.com/", tokens }, { slug: "demo" });
    check(validated.ok, "采集器产出的每个 token 都通过 schema", JSON.stringify(validated.errors));
    check(tokensFromSnapshot({ samples: [{ selector: "body", backgroundColor: "rgba(0, 0, 0, 0)" }] }).bg === undefined, "transparent 背景不产出空值 token");
    const fallback = tokensFromSnapshot({
      samples: [
        { selector: "html", backgroundColor: "rgb(1, 2, 3)", color: "rgb(250, 250, 250)" },
        { selector: "body", backgroundColor: "rgba(0, 0, 0, 0)", color: "rgb(250, 250, 250)" },
      ],
    });
    check(fallback.bg?.selector === "html", "body 背景透明时回退 html 取 bg");
  }

  // ─────────────────────────── 写盘决策 ───────────────────────────
  {
    check(writePlan({ exists: false }).action === "write", "不存在 → 写");
    check(writePlan({ exists: true, humanEdited: true, force: true }).action === "skip", "humanEdited:true 即使 --force 也 skip");
    check(String(writePlan({ exists: true, humanEdited: true }).reason).includes("humanEdited"), "humanEdited skip 带原因（EVD-2）");
    check(writePlan({ exists: true }).action === "skip", "已存在且无 --force → skip（幂等）");
    check(writePlan({ exists: true, force: true }).action === "write", "已存在 + --force + 非人工 → 原地刷新");
  }

  // ─────────────────────────── 汇总 / 体积 ───────────────────────────
  {
    const s = summarizeResults([
      { slug: "a", status: "success" },
      { slug: "b", status: "failed", reason: "HTTP 404" },
      { slug: "c", status: "skipped", reason: "humanEdited" },
    ]);
    check(s.total === 3 && s.success === 1 && s.failed === 1 && s.skipped === 1, "success/failed/skipped 三数正确");
    const bad = summarizeResults([{ slug: "d", status: "skipped" }, { slug: "e", status: "failed" }]);
    check(!bad.ok && bad.errors.length === 2, "skipped/failed 缺原因 → EVD-6 两条", JSON.stringify(bad.errors));
    const unknown = summarizeResults([{ slug: "f", status: "done" }]);
    check(!unknown.ok && unknown.errors.some((e) => e.rule === "evidence-unknown-status"), "未知状态 → EVD-6");
  }
  {
    check(checkBudget([{ path: "a", bytes: 40 * 1024 }]).ok, "单条正好 40KB 允许（判据是严格大于）");
    check(!checkBudget([{ path: "a", bytes: 40 * 1024 + 1 }]).ok, "单条 40KB+1 → EVD-7");
    check(!checkBudget([{ path: "a", bytes: LIMITS.totalBytes + 1 }]).ok, "总量 >2MB → EVD-7");
    check(checkBudget([{ path: "a", bytes: 10 }, { path: "b", bytes: 20 }]).totalBytes === 30, "总量累加正确");
  }

  // ─────────────────────────── parseArgs ───────────────────────────
  {
    const empty = parseEvidenceArgs([]);
    check(empty.help === false && empty.minQuality === "良", "无参数 = 直接批量跑（不是打印帮助）");
    const d = parseEvidenceArgs(["--json"]);
    check(d.minQuality === "良" && d.limit === 20 && d.force === false, "默认 minQuality=良 / limit=20");
    const a = parseEvidenceArgs(["--slug", "a,b", "--limit", "3", "--min-quality", "未评估", "--force", "--root", "/tmp/x"]);
    check(JSON.stringify(a.slugs) === JSON.stringify(["a", "b"]) && a.limit === 3 && a.minQuality === "未评估" && a.force, "参数解析");
    let threw = false;
    try {
      parseEvidenceArgs(["--limit", "0"]);
    } catch {
      threw = true;
    }
    check(threw, "--limit 0 → 抛错");
    threw = false;
    try {
      parseEvidenceArgs(["--min-quality", "优秀"]);
    } catch {
      threw = true;
    }
    check(threw, "未知质量档 → 抛错");
    check(defaultRoot().endsWith("/skills/design-mode/assets/evidence"), "默认文本目录落在 skill assets/evidence", defaultRoot());
  }

  // ─────────────────────────── runBatch：真实写盘决策（假浏览器） ───────────────────────────
  {
    const registry = { resources: [fakeResource("demo")] };
    const first = await runBatch({
      registry,
      ledger: {},
      root: workRoot,
      shotsRoot,
      snapshot: fakeSnapshot(),
    });
    check(first.summary.success === 1 && first.summary.failed === 0 && first.summary.skipped === 0, "首次批量：success 1");
    const dir = join(workRoot, "demo");
    check(existsSync(join(dir, "tokens.json")) && existsSync(join(dir, "META.json")), "写盘出 tokens.json + META.json");
    const meta1 = readFileSync(join(dir, "META.json"), "utf8");
    const tokens1 = readFileSync(join(dir, "tokens.json"), "utf8");
    check(JSON.parse(meta1).shots.length === 2, "META 记录 desktop+mobile");

    const second = await runBatch({
      registry,
      ledger: {},
      root: workRoot,
      shotsRoot,
      snapshot: fakeSnapshot(),
    });
    check(second.summary.skipped === 1 && String(second.items[0].reason).includes("幂等"), "第二次：skipped（幂等）");
    check(readdirSync(workRoot).filter((n) => n === "demo").length === 1, "不产生第二份目录");
    check(readFileSync(join(dir, "META.json"), "utf8") === meta1, "第二次不改 META 内容（连跑两次一致）");
    check(readFileSync(join(dir, "tokens.json"), "utf8") === tokens1, "第二次不改 tokens 内容");

    const edited = { ...JSON.parse(meta1), humanEdited: true };
    writeFileSync(join(dir, "META.json"), `${JSON.stringify(edited, null, 2)}\n`);
    const forced = await runBatch({
      registry,
      ledger: {},
      root: workRoot,
      shotsRoot,
      snapshot: fakeSnapshot(),
      force: true,
    });
    check(forced.summary.skipped === 1 && String(forced.items[0].reason).includes("humanEdited"), "--force 也不覆盖 humanEdited");
    check(JSON.parse(readFileSync(join(dir, "META.json"), "utf8")).humanEdited === true, "humanEdited 标记仍在");
  }

  // 404：failed + 原因，不产出空 tokens
  {
    const root404 = join(workDir, "evidence-404");
    const registry = { resources: [fakeResource("dead")] };
    const result = await runBatch({
      registry,
      ledger: {},
      root: root404,
      shotsRoot: join(workDir, "shots-404"),
      snapshot: async () => {
        throw new EvidenceFailure("HTTP 404", { status: 404 });
      },
    });
    check(result.summary.failed === 1, "404 → failed 1");
    check(String(result.items[0].reason).includes("404"), "404 原因带状态码", result.items[0].reason);
    check(!existsSync(join(root404, "dead")), "404 不创建目录 / 不产出空 tokens");
  }

  // 采集结果不合 schema：failed，且不落文件
  {
    const badRoot = join(workDir, "evidence-bad");
    const registry = { resources: [fakeResource("bad")] };
    const result = await runBatch({
      registry,
      ledger: {},
      root: badRoot,
      shotsRoot: join(workDir, "shots-bad"),
      snapshot: async (c) => ({
        tokensDoc: { version: 1, slug: c.slug, url: "https://example.com/", tokens: { bg: { value: "#fff" } } },
        meta: validMeta({ slug: c.slug }),
      }),
    });
    check(result.summary.failed === 1 && String(result.items[0].reason).includes("EVD-1"), "schema 不过 → failed + EVD-1", result.items[0].reason);
    check(!existsSync(join(badRoot, "bad")), "schema 不过不落文件");
  }

  // 体积超限：failed，且不落文件
  {
    const bigRoot = join(workDir, "evidence-big");
    const registry = { resources: [fakeResource("big")] };
    const result = await runBatch({
      registry,
      ledger: {},
      root: bigRoot,
      shotsRoot: join(workDir, "shots-big"),
      snapshot: async (c) => ({
        tokensDoc: { version: 1, slug: c.slug, url: "https://example.com/", tokens: { bg: { value: "x".repeat(41 * 1024), selector: "body" } } },
        meta: validMeta({ slug: c.slug }),
      }),
    });
    check(result.summary.failed === 1 && String(result.items[0].reason).includes("EVD-7"), "单条 >40KB → failed + EVD-7", result.items[0].reason);
    check(!existsSync(join(bigRoot, "big")), "超体积不落文件");
  }

  // 只有代码托管地址：skipped + 原因
  {
    const skipRoot = join(workDir, "evidence-skip");
    const registry = { resources: [fakeResource("repo-only", { source: "仓库 `https://github.com/only/repo`" })] };
    const result = await runBatch({
      registry,
      ledger: {},
      root: skipRoot,
      shotsRoot: join(workDir, "shots-skip"),
      snapshot: async () => {
        throw new Error("不该被调用");
      },
    });
    check(result.summary.skipped === 1 && String(result.items[0].reason).includes("页面地址"), "无页面地址 → skipped 带原因", result.items[0].reason);
  }

  // 混合批次：三数 = 3
  {
    const mixRoot = join(workDir, "evidence-mix");
    const registry = {
      resources: [fakeResource("ok"), fakeResource("dead2"), fakeResource("repo2", { source: "https://github.com/x/y" })],
    };
    const result = await runBatch({
      registry,
      ledger: {},
      root: mixRoot,
      shotsRoot: join(workDir, "shots-mix"),
      snapshot: async (c) => {
        if (c.slug === "dead2") throw new EvidenceFailure("HTTP 404");
        return { tokensDoc: validTokens({ slug: c.slug }), meta: validMeta({ slug: c.slug }) };
      },
    });
    check(result.summary.success === 1 && result.summary.failed === 1 && result.summary.skipped === 1, "汇总 success/failed/skipped 三数齐全", JSON.stringify(result.summary));
    check(result.summary.errors.length === 0, "每条 skipped/failed 都有原因（汇总自身 0 error）");
  }

  // 全量体积：真实写盘后 assets/evidence 预算
  {
    const sizes = [];
    for (const slug of ["demo"]) {
      for (const f of ["tokens.json", "META.json"]) {
        const p = join(workRoot, slug, f);
        if (existsSync(p)) sizes.push({ path: p, bytes: readFileSync(p).length });
      }
    }
    const budget = checkBudget(sizes);
    check(budget.ok, `测试快照体积在预算内（${budget.maxItem} 字节/条）`, JSON.stringify(budget.errors));
  }
} finally {
  cleanup();
}

// ─────────────── T6：读取层（stale / 断链 / 体积） ───────────────
{
  const NOW = new Date("2026-11-05T00:00:00.000Z");
  const ago = (days) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
  const metaAt = (days, over = {}) => validMeta({ capturedAt: ago(days), ...over });

  check(STALE_DAYS === 90, "STALE_DAYS 固定 90（SPEC 6.4）");
  check(evidenceRelPath("linear-dark") === "assets/evidence/linear-dark/META.json", "evidenceRelPath 输出 assets/evidence/<slug>/META.json");

  // 91 天 → stale；边界 90 天不算
  {
    const old = describeEvidence({ slug: "demo", path: "/tmp/demo/META.json", exists: true, meta: metaAt(91), now: NOW });
    check(old.ok && old.stale === true, "capturedAt 距今 91 天 → stale:true");
    check(old.ageDays === 91, `ageDays 计算正确（${old.ageDays}）`);
    check(String(formatEvidence(old)).includes("stale"), "stale 快照在输出文本里显式标 stale");
    check(String(formatEvidence(old)).includes("/tmp/demo/META.json"), "stale 不影响路径输出");

    const fresh = describeEvidence({ slug: "demo", path: "/tmp/demo/META.json", exists: true, meta: metaAt(89), now: NOW });
    check(fresh.ok && fresh.stale === false, "距今 89 天 → stale:false");
    const edge = describeEvidence({ slug: "demo", path: "/tmp/demo/META.json", exists: true, meta: metaAt(90), now: NOW });
    check(edge.stale === false, "正好 90 天不标 stale（判据是严格大于）");
  }

  // 路径不存在 → 不带字段 + warn，禁止幽灵路径
  {
    const missing = describeEvidence({ slug: "ghost", missing: true, exists: false, now: NOW });
    check(missing.ok === false, "路径不存在 → ok:false");
    check(missing.path === null && missing.rel === null, "路径不存在 → 不产出 path/rel 字段（EVD-5）");
    check(String(missing.warning).includes("EVD-5"), "路径不存在 → warning 带 EVD-5");
    check(!String(formatEvidence(missing)).includes("META.json"), "缺失时不输出任何 META 路径文本");
  }

  // 断链：文件在但 META 不合格 / slug 与目录不一致
  {
    const broken = describeEvidence({ slug: "demo", path: "/tmp/demo/META.json", exists: true, meta: { slug: "demo" }, now: NOW });
    check(broken.ok === false && broken.path === null, "META 不合格 → 不输出路径（断链）");
    check(String(broken.warning).includes("EVD-3"), "META 不合格 → warning 带 EVD-3");
    const mismatch = describeEvidence({ slug: "demo", path: "/tmp/demo/META.json", exists: true, meta: metaAt(1, { slug: "other" }), now: NOW });
    check(mismatch.ok === false && String(mismatch.warning).includes("EVD-3"), "slug 与目录不一致 → 断链，不输出路径");
  }

  // readEvidence：真读盘 + 固定时钟
  {
    const root = mkdtempSync(join(tmpdir(), "evd-read-"));
    try {
      const dir = join(root, "evidence", "demo");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "META.json"), JSON.stringify(metaAt(91)));
      const got = readEvidence(root, "demo", { now: NOW });
      check(got.ok && got.stale === true && existsSync(got.path), "readEvidence 读出 91 天旧快照并判 stale");
      check(got.rel === "assets/evidence/demo/META.json", "readEvidence 同时给出相对形态");

      const none = readEvidence(root, "ghost", { now: NOW });
      check(none.ok === false && none.path === null && String(none.warning).includes("EVD-5"), "readEvidence 缺失 → 无路径 + EVD-5");

      const other = join(root, "evidence", "other");
      mkdirSync(other, { recursive: true });
      writeFileSync(join(other, "META.json"), JSON.stringify(metaAt(1, { slug: "demo" })));
      const chain = readEvidence(root, "other", { now: NOW });
      check(chain.ok === false && chain.path === null, "readEvidence 断链（slug 不符）→ 无路径");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  // 体积：真实 assets/evidence 预算 + 截图不入库
  {
    const assetsDir = fileURLToPath(new URL("../../../skills/design-mode/assets", import.meta.url));
    const evdRoot = join(assetsDir, "evidence");
    check(existsSync(evdRoot), "仓库内 assets/evidence 存在");

    const sizes = [];
    const nonJson = [];
    const walk = (dir) => {
      for (const ent of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, ent.name);
        if (ent.isDirectory()) walk(p);
        else {
          sizes.push({ path: p, bytes: statSync(p).size });
          if (!p.endsWith(".json")) nonJson.push(p);
        }
      }
    };
    walk(evdRoot);
    const budget = checkBudget(sizes);
    check(budget.ok, `assets/evidence 总量 ${budget.totalBytes} 字节 ≤2MB、单条最大 ${budget.maxItem} 字节 ≤40KB`, JSON.stringify(budget.errors));
    check(nonJson.length === 0, `assets/evidence 只放文本 JSON，截图不入库（非 JSON：${nonJson.join(", ") || "无"}）`);

    // 每份 META 都能被读取层通过 + 路径真实存在
    const slugs = readdirSync(evdRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    check(slugs.length >= 1, `至少 1 条快照（实际 ${slugs.length} 条）`);
    const bad = slugs.filter((slug) => {
      const r = readEvidence(assetsDir, slug);
      return !r.ok || !existsSync(r.path) || r.rel !== `assets/evidence/${slug}/META.json`;
    });
    check(bad.length === 0, `每份 META 读取通过且路径 existsSync（坏：${bad.join(", ") || "无"}）`);
  }
}

// ─────────────── T8：页面身份（拦截页 / 迁移页） ───────────────
/**
 * T7 的两起假快照：数据已删除，这里按当时看到的页面身份做成快照对象，
 * 只喂纯函数 —— 不重新采集、不联网。
 */
{
  const BLOCKED_PAGE = {
    title: "Attention Required! | Cloudflare",
    textHead:
      "Sorry, you have been blocked You are unable to access uiverse.io Why have I been blocked? This website is using a security service to protect itself from online attacks.",
    textLength: 386,
  };
  const MOVED_PAGE = {
    title: "Liquid Gooey",
    textHead: "Liquid Gooey has moved to a new home → libraries.dev. Everything is there now, please update your bookmarks.",
    textLength: 128,
  };
  // 反例一：仓库里真实存在的一页（fixtures/clip.html），正文含 overflow/clip 等词
  const fixtureHtml = readFileSync(new URL("../fixtures/clip.html", import.meta.url), "utf8");
  const fixtureText = fixtureHtml
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const FIXTURE_PAGE = { title: "RND-2 fixture · overflow-x:clip 掩盖溢出", textHead: fixtureText.slice(0, 240), textLength: fixtureText.length };
  // 反例二：合成快照 —— 正常文章里出现 blocked / moved 这些词，但不是整页提示
  const NORMAL_PAGE = {
    title: "Rate limits and storage policy",
    textHead: "Requests get blocked when you exceed the quota. Files are moved to cold storage after 30 days, and the legacy API was moved to v2 last spring.",
    textLength: 2400,
  };

  {
    const blocked = pageIdentity(BLOCKED_PAGE);
    check(blocked.fake === true && blocked.kind === "blocked", "uiverse（Cloudflare 拦截页）→ 判假，kind=blocked", JSON.stringify(blocked));
    check(/sorry, you have been blocked/i.test(String(blocked.matched)), "拦截页判定命中具体措辞（不是只靠标题）", String(blocked.matched));
    check(String(blocked.reason).includes("Cloudflare"), "拦截页结论带具体原因（Cloudflare）", String(blocked.reason));
    check(pageIdentity({ title: "Just a moment...", textHead: "", textLength: 0 }).kind === "blocked", "只有标题「Just a moment...」也判拦截页（title 参与判定）");
    check(pageIdentity({ title: "Attention Required! | Cloudflare", textHead: "x".repeat(500), textLength: 500 }).fake === true, "「Attention Required」标题 + 长正文仍判拦截页");
  }
  {
    const moved = pageIdentity(MOVED_PAGE);
    check(moved.fake === true && moved.kind === "moved", "liquid-gooey（迁移提示页）→ 判假，kind=moved", JSON.stringify(moved));
    check(/moved to a new home/i.test(String(moved.matched)), "迁移页判定命中「moved to a new home」", String(moved.matched));
    check(pageIdentity({ title: "x", textHead: "This domain has moved to https://example.com/", textLength: 50 }).kind === "moved", "「has moved to」也算迁移页");
    check(pageIdentity({ title: "x", textHead: "The gallery is no longer available.", textLength: 40 }).kind === "moved", "「no longer available」也算迁移页");
  }
  {
    const real = pageIdentity(FIXTURE_PAGE);
    check(real.fake === false, `真实 fixture 页面不误报（${FIXTURE_PAGE.title}）`, JSON.stringify(real));
    const normal = pageIdentity(NORMAL_PAGE);
    check(normal.fake === false, "合成快照含 blocked / moved 词但非整页提示 → 不误报", JSON.stringify(normal));
    const deep = pageIdentity({
      title: "Design notes",
      textHead: `${"这是一段正常的设计笔记正文，讲留白、字阶与栅格。".repeat(10)} The old docs have moved to a new home.`,
      textLength: 900,
    });
    check(deep.fake === false, "身份区（前 200 字）之外的「moved」不算页面身份");
  }
  {
    // judgePageIdentity 是生成器真正调用的入口：命中即抛 EvidenceFailure，runBatch 落 failed 且不建目录
    let thrown = null;
    try {
      judgePageIdentity(BLOCKED_PAGE);
    } catch (e) {
      thrown = e;
    }
    check(thrown instanceof EvidenceFailure && /假页面/.test(thrown.message), "judgePageIdentity 命中即抛 EvidenceFailure（生成器走 failed 分支）", String(thrown?.message));
    check(/假页面/.test(String(thrown?.message)) && /Cloudflare/.test(String(thrown?.message)) && /403|blocked/i.test(String(thrown?.message)), "失败原因具体（含命中措辞），不是泛指失败", String(thrown?.message));
    const passed = judgePageIdentity(NORMAL_PAGE);
    check(passed.fake === false, "judgePageIdentity 对正常页面返回 not-fake，不抛错");
  }
  {
    // 端到端：快照层抛「假页面」→ failed + 原因；文本目录与截图目录都不该被创建
    const fakeRoot = join(workDir, "evidence-fake");
    const fakeShots = join(workDir, "shots-fake");
    const registry = { resources: [fakeResource("uiverse")] };
    const result = await runBatch({
      registry,
      ledger: {},
      root: fakeRoot,
      shotsRoot: fakeShots,
      snapshot: () => {
        judgePageIdentity(BLOCKED_PAGE);
      },
    });
    check(result.summary.failed === 1 && result.summary.success === 0, "假页面 → failed，不产出 success", JSON.stringify(result.summary));
    check(/假页面/.test(String(result.items[0].reason)) && /拦截页/.test(String(result.items[0].reason)), "failed 原因写明是拦截页", result.items[0].reason);
    check(!existsSync(join(fakeRoot, "uiverse")), "假页面不建文本目录（tokens/META 都不写）");
    check(!existsSync(join(fakeShots, "uiverse")), "假页面不建截图目录");
  }
}

console.log(`\n${failed ? "❌" : "✅"} evidence schema/batch/read/identity：${total} 条断言`);
process.exit(failed ? 1 : 0);
