/**
 * scripts/design-evidence.mjs — 快照生成器（CLI，零 npm 依赖）
 *
 * 一条命令：从 registry 里挑 quality≥良 的资源 → 打开真实页面 → 采 tokens + 截图 →
 * 文本落 skills/design-mode/assets/evidence/<slug>/{tokens.json,META.json}（入 git），
 * 截图只落 ~/.pi/design-evidence/<slug>/（不进 git，PI_DESIGN_EVIDENCE 可覆盖）。
 *
 * 复用而非重写：
 *   · 通道/视口   scripts/cdp.mjs（launch / setViewport / goto / screenshot / close）
 *   · 截图解码   scripts/png.mjs（analyzePng，坏图抛错）
 *   · schema     tools/lib/evidence.mjs（EVD-1/3/6/7；写盘前逐条验，验不过不落文件）
 *
 * 三条硬规矩：
 *   1. 幂等：已存在默认跳过，不产生第二份；--force 才原地刷新。
 *   2. humanEdited:true 永不覆盖（--force 也不行，EVD-2）。
 *   3. 失败必须显式：404/410 写 status:"failed" + 原因，不产出空 tokens。
 *
 * 退出码沿用通道约定：0 无 failed / 1 有 failed / 2 无浏览器（--allow-skip 时 0）。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { BrowserUnavailableError, EXIT, findBrowser, launch } from "./cdp.mjs";
import { analyzePng } from "./png.mjs";
import {
  EVIDENCE_VERSION,
  META_SOURCE,
  checkBudget,
  parseEvidenceArgs,
  selectCandidates,
  summarizeResults,
  pageIdentity,
  tokensFromSnapshot,
  validateMeta,
  validateTokensDoc,
  writePlan,
} from "../../../tools/lib/evidence.mjs";

export const REPORT_VERSION = "1.0";
export const MIN_COLORS = 8;
export const SIZES = Object.freeze([
  Object.freeze({ name: "desktop", width: 1440, height: 900 }),
  Object.freeze({ name: "mobile", width: 375, height: 812 }),
]);

const HERE = import.meta.dirname ?? fileURLToPath(new URL(".", import.meta.url));

export class EvidenceFailure extends Error {
  constructor(message, { status = null } = {}) {
    super(message);
    this.name = "EvidenceFailure";
    this.status = status;
  }
}

export function defaultRoot() {
  return join(HERE, "../../../skills/design-mode/assets/evidence");
}

export function defaultShotsRoot(env = process.env) {
  const pinned = env?.PI_DESIGN_EVIDENCE || env?.DSH_DESIGN_EVIDENCE;
  return pinned?.trim() || join(homedir(), ".pi", "design-evidence");
}

// ─────────────────────────── 数据源 ───────────────────────────
export function registryPath() {
  return join(HERE, "../../../tools/data/registry.json");
}

export function loadRegistry(path = registryPath()) {
  if (!existsSync(path)) throw new Error(`registry 不存在：${path}`);
  const data = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(data?.resources)) throw new Error(`registry 结构不对（缺 resources 数组）：${path}`);
  return data;
}

export function qualityLogPath(explicit = null, env = process.env) {
  if (explicit) return resolve(explicit);
  const pinned = env?.PI_DESIGN_QUALITY_LOG || env?.DSH_DESIGN_ROUTER_QUALITY_LOG;
  if (pinned) return resolve(pinned);
  return join(homedir(), ".pi", "design-router-quality.json");
}

export function loadLedger(explicit = null, env = process.env) {
  const path = qualityLogPath(explicit, env);
  if (!existsSync(path)) {
    if (explicit) throw new Error(`质量台账不存在：${path}`);
    return { entries: {} };
  }
  try {
    const data = JSON.parse(readFileSync(path, "utf8"));
    return { ...data, entries: data?.entries ?? {} };
  } catch (e) {
    if (explicit) throw new Error(`质量台账无法解析：${path}（${e.message}）`);
    return { entries: {} };
  }
}

function evidenceSizes(root) {
  if (!existsSync(root)) return [];
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === ".DS_Store") continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push({ path: p, bytes: statSync(p).size });
    }
  };
  walk(root);
  return out;
}

// ─────────────────────────── 浏览器侧采集 ───────────────────────────
// 只采事实：computed styles + 语义 CSS 变量 + 错误页/正文长度；判档全在 evidence.mjs。
const PAGE_SNAPSHOT = `(() => {
  const samples = [];
  const selectors = ["html", "body", "h1", "h2", "h3", "p", "a", "button", "[role=button]", "input", "code", "pre", "[class*=card]", "article"];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none") continue;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    samples.push({
      selector: sel,
      backgroundColor: cs.backgroundColor,
      color: cs.color,
      borderColor: cs.borderColor,
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      lineHeight: cs.lineHeight,
      borderRadius: cs.borderRadius,
      boxShadow: cs.boxShadow,
      paddingTop: cs.paddingTop,
      transitionDuration: cs.transitionDuration,
      transitionTimingFunction: cs.transitionTimingFunction,
    });
  }
  const root = getComputedStyle(document.documentElement);
  const vars = [];
  for (let i = 0; i < root.length && vars.length < 240; i++) {
    const name = root.item(i);
    if (!name || !name.startsWith("--") || name.startsWith("--tw-")) continue;
    const value = root.getPropertyValue(name).trim();
    if (!value || value.length > 160 || value.includes("url(")) continue;
    vars.push([name, value]);
  }
  const bodyText = document.body && document.body.innerText ? document.body.innerText.replace(/\\s+/g, " ").trim() : "";
  return {
    title: document.title,
    href: location.href,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    errorPage: Boolean(document.querySelector("#main-frame-error, .neterror")),
    textLength: bodyText.length,
    textHead: bodyText.slice(0, 240),
    vars,
    samples,
  };
})()`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function settle(session) {
  try {
    await session.evaluate("document.fonts && document.fonts.ready ? document.fonts.ready.then(() => true) : true");
  } catch {
    /* 字体 API 缺失不阻塞截图 */
  }
  await sleep(600);
}

/**
 * 预检只拦 404/410；403/429/网络错误交给 Chrome —— 有些站对 Node fetch 关门，对真浏览器开门。
 */
async function preflight(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "Mozilla/5.0 (compatible; design-evidence/1.0)" },
    });
    const status = res.status;
    try {
      await res.body?.cancel();
    } catch {
      /* 取消 body 失败不影响状态码 */
    }
    return { status, finalUrl: res.url };
  } catch (e) {
    return { status: null, error: e.message };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 浏览器采集完页面身份后的唯一判定入口：命中拦截页/迁移页就抛 EvidenceFailure。
 * runBatch 因此落 status:"failed" + 具体原因，且不写 tokens、不建目录。
 */
export function judgePageIdentity(snapshot) {
  const identity = pageIdentity(snapshot);
  if (!identity.fake) return identity;
  const title = identity.title.slice(0, 80);
  const head = identity.textHead.slice(0, 80);
  throw new EvidenceFailure(
    `疑似假页面（${identity.label}）：命中「${identity.matched}」；标题「${title}」正文开头「${head}」`,
  );
}

/**
 * @returns {Promise<{tokensDoc: object, meta: object, files: string[]}>}
 */
export async function browserSnapshot(candidate, { shotsDir, timeoutMs = 20000, minColors = MIN_COLORS, now = new Date() } = {}) {
  if (!candidate?.url) throw new EvidenceFailure("没有可渲染的页面地址");
  if (!findBrowser()) throw new BrowserUnavailableError();

  const pre = await preflight(candidate.url);
  if (pre.status === 404 || pre.status === 410) {
    throw new EvidenceFailure(`HTTP ${pre.status}：${candidate.url}`, { status: pre.status });
  }

  const session = await launch({ width: SIZES[0].width, height: SIZES[0].height, deviceScaleFactor: 1, timeoutMs });
  const results = [];
  try {
    for (const size of SIZES) {
      await session.setViewport({ width: size.width, height: size.height });
      await session.goto(candidate.url, { timeoutMs });
      await settle(session);

      const snap = await session.evaluate(PAGE_SNAPSHOT);
      if (snap.errorPage) throw new EvidenceFailure(`页面加载失败（Chrome 错误页）：${candidate.url}`);
      // 拦截页/迁移页：先判身份再截图，命中就不写 tokens、不建目录（T8）
      judgePageIdentity(snap);
      if (snap.innerWidth !== size.width) {
        throw new EvidenceFailure(`视口伪影：innerWidth=${snap.innerWidth}，期望 ${size.width}（见 CHANNEL.md）`);
      }
      if (Number(snap.textLength) < 40) {
        throw new EvidenceFailure(`页面正文为空（${snap.textLength} 字符）：${candidate.url}`);
      }

      const png = await session.screenshot();
      let colors;
      try {
        colors = analyzePng(png).colors;
      } catch (e) {
        throw new EvidenceFailure(`截图 PNG 解码失败：${e.message}`);
      }
      if (colors <= minColors) {
        throw new EvidenceFailure(`截图非空校验失败：只有 ${colors} 色（阈值 >${minColors}）：${candidate.url}`);
      }

      const file = join(shotsDir, `${size.name}.png`);
      mkdirSync(shotsDir, { recursive: true });
      writeFileSync(file, png);
      results.push({ name: size.name, snap, colors, file });
    }
  } finally {
    await session.close().catch(() => {});
  }

  const desktop = results.find((r) => r.name === "desktop") ?? results[0];
  return {
    tokensDoc: {
      version: EVIDENCE_VERSION,
      slug: candidate.slug,
      url: desktop.snap.href || candidate.url,
      tokens: tokensFromSnapshot(desktop.snap),
    },
    meta: {
      slug: candidate.slug,
      url: desktop.snap.href || candidate.url,
      capturedAt: now.toISOString(),
      quality: candidate.quality,
      bucket: candidate.bucket ?? null,
      shots: results.map((r) => r.name),
      colors: desktop.colors,
      stale: false,
      humanEdited: false,
      source: META_SOURCE,
    },
    files: results.map((r) => r.file),
  };
}

// ─────────────────────────── 批量 ───────────────────────────
function itemOf(candidate, status, extra = {}) {
  return { slug: candidate.slug, quality: candidate.quality, bucket: candidate.bucket, status, ...extra };
}

/**
 * 可注入 snapshot 的批量入口：测试用假浏览器喂数据，CLI 用 browserSnapshot。
 * @returns {Promise<{root: string, shotsRoot: string, candidates: Array<object>, items: Array<object>, summary: object}>}
 */
export async function runBatch(options = {}) {
  const root = resolve(options.root ?? defaultRoot());
  const shotsRoot = resolve(options.shotsRoot ?? defaultShotsRoot());
  const registry = options.registry ?? loadRegistry(options.registryPath);
  const ledger = options.ledger ?? loadLedger(options.qualityLog ?? null);
  const candidates = selectCandidates(registry.resources ?? registry, ledger, {
    minQuality: options.minQuality ?? "良",
    limit: options.limit ?? 20,
    slugs: options.slugs ?? null,
  });
  const snapshot = options.snapshot ?? browserSnapshot;
  const now = options.now ?? new Date();
  const force = Boolean(options.force);
  const items = [];

  for (const candidate of candidates) {
    const dir = join(root, candidate.slug);
    const metaPath = join(dir, "META.json");

    let existing = null;
    if (existsSync(metaPath)) {
      try {
        existing = JSON.parse(readFileSync(metaPath, "utf8"));
      } catch {
        items.push(itemOf(candidate, "skipped", { reason: "既有 META.json 无法解析，拒绝覆盖（请人工检查）" }));
        continue;
      }
    }

    const plan = writePlan({ exists: Boolean(existing), humanEdited: existing?.humanEdited === true, force });
    if (plan.action === "skip") {
      items.push(itemOf(candidate, "skipped", { reason: plan.reason, dir }));
      continue;
    }
    if (!candidate.url) {
      items.push(itemOf(candidate, "skipped", { reason: "source 里没有可渲染的页面地址（只有代码托管/本地路径）" }));
      continue;
    }

    let result;
    try {
      result = await snapshot(candidate, { shotsDir: join(shotsRoot, candidate.slug), now });
    } catch (e) {
      const reason = e instanceof EvidenceFailure ? e.message : `快照失败：${e.message}`;
      items.push(itemOf(candidate, "failed", { reason }));
      continue;
    }

    const tokensDoc = { ...result.tokensDoc, slug: candidate.slug };
    const meta = {
      ...result.meta,
      slug: candidate.slug,
      quality: candidate.quality,
      bucket: candidate.bucket ?? null,
    };
    const tokenCheck = validateTokensDoc(tokensDoc, { slug: candidate.slug });
    const metaCheck = validateMeta(meta, { dirSlug: candidate.slug });
    const errors = [...tokenCheck.errors, ...metaCheck.errors];
    if (errors.length) {
      items.push(itemOf(candidate, "failed", { reason: `schema 校验失败：${errors.map((e) => `${e.gate} ${e.message}`).join("；")}` }));
      continue;
    }

    const tokensJson = `${JSON.stringify(tokensDoc, null, 2)}\n`;
    const metaJson = `${JSON.stringify(meta, null, 2)}\n`;
    const bytes = Buffer.byteLength(tokensJson) + Buffer.byteLength(metaJson);
    const budget = checkBudget([
      ...evidenceSizes(root).filter((e) => e.path !== dir && !e.path.startsWith(`${dir}${sep}`)),
      { path: dir, bytes },
    ]);
    if (!budget.ok) {
      items.push(itemOf(candidate, "failed", { reason: `体积超限（EVD-7）：${budget.errors.map((e) => e.message).join("；")}` }));
      continue;
    }

    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "tokens.json"), tokensJson);
    writeFileSync(metaPath, metaJson);
    items.push(
      itemOf(candidate, "success", {
        dir,
        shots: meta.shots,
        colors: meta.colors,
        tokens: Object.keys(tokensDoc.tokens).length,
        bytes,
      }),
    );
  }

  return { root, shotsRoot, candidates, items, summary: summarizeResults(items) };
}

// ─────────────────────────── 输出 ───────────────────────────
function printUsage() {
  console.log("用法: node scripts/design-evidence.mjs [--slug a,b] [--limit 20] [--min-quality 良] [--root dir] [--shots dir] [--force] [--dry-run] [--json]");
  console.log("  --slug <a,b>          只跑这些 slug（仍受 quality 门槛约束）");
  console.log("  --limit <n>           最多跑几条（默认 20）");
  console.log("  --min-quality <档>    质量门槛：优/良/中/差/未评估（默认 良）");
  console.log("  --root <dir>          文本快照目录（默认 skills/design-mode/assets/evidence）");
  console.log("  --shots <dir>         截图根目录（默认 ~/.pi/design-evidence，PI_DESIGN_EVIDENCE 可覆盖）");
  console.log("  --force               原地刷新已有快照（humanEdited:true 仍不覆盖）");
  console.log("  --dry-run             只列候选，不打开浏览器、不写盘");
  console.log("  --json                输出机器可读报告（含 success/failed/skipped 三数）");
  console.log("  --allow-skip          无浏览器时退出 0（默认 2）");
  console.log("  --quality-log <path>  指定质量台账（默认 ~/.pi/design-router-quality.json）");
  console.log("退出码: 0 无 failed / 1 有 failed / 2 跳过（SKIP: no browser (RND-0)）");
}

function printCandidates(candidates, opts) {
  console.log(`design-evidence · 质量≥${opts.minQuality} · 候选 ${candidates.length} 条（上限 ${opts.limit}）`);
  for (const c of candidates) console.log(`· ${c.slug}  ${c.quality}  ${c.bucket ?? "-"}  ${c.url ?? "（无页面地址）"}`);
  if (!opts.slugs && candidates.length < opts.limit) {
    console.log(`· 质量≥${opts.minQuality} 只有 ${candidates.length} 条，距上限差 ${opts.limit - candidates.length}（不编造：未达门槛的不入选）`);
  }
}

function printResult(result, opts) {
  console.log(`design-evidence · 质量≥${opts.minQuality} · 候选 ${result.candidates.length} 条（上限 ${opts.limit}）`);
  for (const item of result.items) {
    if (item.status === "success") {
      console.log(`✅ ${item.slug}  ${item.quality}  ${item.bucket ?? "-"}  ${item.shots.join("+")} · ${item.colors} 色 · ${item.tokens} tokens · ${item.bytes} 字节`);
    } else if (item.status === "skipped") {
      console.log(`⏭️  ${item.slug}  ${item.quality}  跳过：${item.reason}`);
    } else {
      console.log(`❌ ${item.slug}  ${item.quality}  失败：${item.reason}`);
    }
  }
  const { success, failed, skipped, total } = result.summary;
  console.log("");
  console.log(`汇总：success ${success} / failed ${failed} / skipped ${skipped}（共 ${total}）`);
  if (!opts.slugs && result.candidates.length < opts.limit) {
    console.log(`· 质量≥${opts.minQuality} 只有 ${result.candidates.length} 条，距上限差 ${opts.limit - result.candidates.length}（不编造：未达门槛的不入选）`);
  }
  console.log(`· 文本：${result.root}`);
  console.log(`· 截图：${result.shotsRoot}（不入 git）`);
}

// ─────────────────────────── CLI ───────────────────────────
export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseEvidenceArgs(argv);
  } catch (e) {
    console.error(`❌ ${e.message}`);
    printUsage();
    return EXIT.FAIL;
  }
  if (opts.help) {
    printUsage();
    return EXIT.OK;
  }

  let registry;
  let ledger;
  try {
    registry = loadRegistry();
    ledger = loadLedger(opts.qualityLog);
  } catch (e) {
    console.error(`❌ ${e.message}`);
    return EXIT.FAIL;
  }

  const candidates = selectCandidates(registry.resources, ledger, {
    minQuality: opts.minQuality,
    limit: opts.limit,
    slugs: opts.slugs,
  });

  if (opts.dryRun) {
    if (opts.json) {
      console.log(JSON.stringify({ tool: "design-evidence", version: REPORT_VERSION, dryRun: true, minQuality: opts.minQuality, limit: opts.limit, candidates }, null, 2));
    } else {
      printCandidates(candidates, opts);
    }
    return EXIT.OK;
  }

  if (!candidates.length) {
    const report = {
      tool: "design-evidence",
      version: REPORT_VERSION,
      generatedAt: new Date().toISOString(),
      minQuality: opts.minQuality,
      limit: opts.limit,
      root: resolve(opts.root ?? defaultRoot()),
      shotsRoot: resolve(opts.shots ?? defaultShotsRoot()),
      summary: { success: 0, failed: 0, skipped: 0, total: 0 },
      items: [],
    };
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else console.log(`没有 quality≥${opts.minQuality} 的资源（registry ${registry.resources.length} 条），未生成任何快照。`);
    return EXIT.OK;
  }

  if (!findBrowser()) {
    const err = new BrowserUnavailableError();
    console.log(err.skipLine);
    return opts.allowSkip ? EXIT.OK : EXIT.SKIP;
  }

  try {
    const result = await runBatch({
      registry,
      ledger,
      root: opts.root ?? undefined,
      shotsRoot: opts.shots ?? undefined,
      force: opts.force,
      minQuality: opts.minQuality,
      limit: opts.limit,
      slugs: opts.slugs,
    });
    const report = {
      tool: "design-evidence",
      version: REPORT_VERSION,
      generatedAt: new Date().toISOString(),
      minQuality: opts.minQuality,
      limit: opts.limit,
      root: result.root,
      shotsRoot: result.shotsRoot,
      summary: result.summary,
      items: result.items,
    };
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else printResult(result, opts);
    return result.summary.failed > 0 ? EXIT.FAIL : EXIT.OK;
  } catch (e) {
    if (e instanceof BrowserUnavailableError) {
      console.log(e.skipLine);
      return opts.allowSkip ? EXIT.OK : EXIT.SKIP;
    }
    console.error(`❌ 快照批量失败：${e.message}`);
    return EXIT.FAIL;
  }
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`❌ design-evidence 崩溃：${e.stack ?? e.message}`);
      process.exit(EXIT.FAIL);
    });
}
