/**
 * tools/core.mjs — 工具层能力本体（零 npm 依赖，只用 node:*）
 *
 * 从 extensions/design-router/index.ts 平移到集合根：逻辑一字未改，只换了宿主。
 * 每个 run* 返回 { texts, details, code }，texts 就是原先塞进 content[] 的文本块，
 * details/code 原样回传给调用方（pi 壳层组装 content，CLI 打印 texts + 退出码）。
 *
 * 调用方两个：
 *   · tools/<cmd>.mjs — 独立进程 CLI（node tools/audit.mjs <dir>）
 *   · extensions/design-router/index.ts — pi 扩展薄壳（只做 schema/描述/分发）
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, extname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { verdictOf } from "./lib/types.mjs";
import { runTypographyChecks } from "./lib/typography.mjs";
import { runLayoutChecks } from "./lib/layout.mjs";
import { runA11yChecks } from "./lib/a11y.mjs";
import { runCopyChecks } from "./lib/copy.mjs";
import { runContrastChecks, runNonTextContrastChecks } from "./lib/contrast.mjs";
import { runCheatChecks } from "./lib/cheat.mjs";
import { runKillSlopChecks } from "./lib/kill-slop.mjs";
import { runAssetChecks } from "./lib/assets.mjs";
import { runMotionChecks } from "./lib/motion.mjs";
import { fetchDna } from "./lib/study.mjs";
import { renderDesignTokens, findAssetsDir, BUCKETS as TOKEN_BUCKETS } from "./lib/design-tokens.mjs";
import { domainJson } from "./lib/value-domain.mjs";
import { runValueChecks, GROUP_META } from "./lib/value-check.mjs";
import { formatEvidence, readEvidence } from "./lib/evidence.mjs";
import { matchKits, renderKitOutput } from "./lib/kits.mjs";
import { runHandoffChecks } from "./lib/handoff.mjs";

const execFileAsync = promisify(execFile);

const HERE = dirname(fileURLToPath(import.meta.url)); // tools/
const DATA = join(HERE, "data");

export { TOKEN_BUCKETS };

/** 成功返回：texts 数组逐块对应 pi 的 content[] */
function ok(texts, details = {}, code = 0, extra = {}) {
  return { texts: Array.isArray(texts) ? texts : [texts], details, code, ...extra };
}
/** 失败返回：isError 让 pi 侧标红，code 给 CLI 当退出码 */
function fail(text, details = {}, code = 1) {
  return { texts: [text], details, isError: true, code };
}

// ---------- registry 加载 ----------
function loadRegistry() {
  try {
    return JSON.parse(readFileSync(join(DATA, "registry.json"), "utf8"));
  } catch {
    return { resources: [], routes: {}, logoExtra: {} };
  }
}

// ---------- 来源质量（客观信号，后验降权；日志本地不入 git） ----------
const QUALITY_RANK = { 优: 3, 良: 2, 中: 1, 差: 0 };
const QUALITY_LOG = join(process.env.HOME || "", ".pi/design-router-quality.json");
function loadQualityLog() {
  try {
    return JSON.parse(readFileSync(QUALITY_LOG, "utf8"));
  } catch {
    return { entries: {} };
  }
}
function saveQualityLog(log) {
  try {
    mkdirSync(dirname(QUALITY_LOG), { recursive: true });
    writeFileSync(QUALITY_LOG, JSON.stringify(log, null, 2) + "\n");
    return true;
  } catch {
    return false;
  }
}
/** 未知 slug 时给可用清单（真机踩过：模型拿项目名当 slug，报错只说“未知”没给出口） */
function slugHint(slug, registry) {
  const slugs = registry.resources.map((r) => r.slug);
  const tokens = slug.toLowerCase().split(/[-_]/).filter((s) => s.length > 2);
  const near = slugs.filter((s) => tokens.some((t) => s.includes(t))).slice(0, 8);
  const shown = near.length ? near : slugs.slice(0, 8);
  return `（registry 共 ${slugs.length} 个 slug${near.length ? "，相近的" : "，例如"}：${shown.join(" / ")}${near.length ? "" : " …"}。注意：项目名不是资源 slug；完整清单见 data/registry.json 或 references/registry.md，按分支×环节查用 design_lookup）`;
}

/** 资源有效质量（日志 > registry 默认），差质=0 用于降权 */
function resourceQuality(slug, registry) {
  const entry = loadQualityLog().entries[slug];
  return entry?.quality || registry.resources.find((r) => r.slug === slug)?.quality || "未评估";
}

// ---------- 快照（T6：证据接进 lookup/route，路径必须真实存在） ----------
/** assets 未安装时返回 null：lookup/route 照常工作，只是没有快照可展示 */
function resolveAssetsDir() {
  try {
    return findAssetsDir();
  } catch {
    return null;
  }
}
/** 缺失资源的汇总提示：只报 slug，绝不输出路径（EVD-5） */
function missingEvidenceNote(missing) {
  const head = missing.slice(0, 8).join("、");
  const more = missing.length > 8 ? ` 等 ${missing.length} 个` : "";
  return `🟡 EVD-5 快照未覆盖：${missing.length} 个资源暂无快照（${head}${more}），不输出路径；用 scripts/design-evidence.mjs 按质量≥良采集。`;
}

// ---------- audit 文件收集 ----------
const AUDIT_EXTS = [".html", ".htm", ".css", ".scss", ".js", ".jsx", ".ts", ".tsx", ".vue"];
function collectFiles(target) {
  const abs = resolve(target);
  const out = [];
  const walk = (p) => {
    let st;
    try {
      st = statSync(p);
    } catch {
      return;
    }
    if (st.isDirectory()) {
      for (const e of readdirSync(p)) {
        if (e === "node_modules" || e.startsWith(".")) continue;
        walk(join(p, e));
      }
    } else if (AUDIT_EXTS.includes(extname(p).toLowerCase())) {
      out.push(p);
    }
  };
  walk(abs);
  return out;
}

/**
 * 剥离注释后再扫描。
 *
 * 为什么需要：注释里写规范说明（如「不编造 50,000+」「删掉 transition: all」）本来是好事，
 * 但原实现把注释当正文 → 注释写得越规范越被判违规（gate 46 / KS-14 / gate 10 均实测命中过）。
 * 用等长空格替换注释内容以**保持行号不变**，location 仍准确。
 * 只剥 HTML 注释与 CSS 块注释；JS 的 `//` 不剥（会误伤 https:// 这类字符串）。
 */
function stripJsBlockComments(content) {
  let out = "";
  let quote = null;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < content.length) {
        out += content[++i];
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === "/" && content[i + 1] === "*") {
      const end = content.indexOf("*/", i + 2);
      const stop = end === -1 ? content.length : end + 2;
      for (let j = i; j < stop; j++) out += content[j] === "\n" ? "\n" : " ";
      i = stop - 1;
      continue;
    }
    out += ch;
  }
  return out;
}

function stripComments(content, kind) {
  const blank = (s) => s.replace(/[^\n]/g, " ");
  let out = content;
  if (kind === "html") out = out.replace(/<!--[\s\S]*?-->/g, (m) => blank(m));
  if (kind === "html" || kind === "css") {
    out = out.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, (m) => blank(m));
  } else {
    out = stripJsBlockComments(out);
  }
  return out;
}

/** 解析 HTML 里 <link rel="stylesheet" href="...">（相对路径，深度 1），读回内容 */
function readLinkedCss(absPath, content) {
  const parts = [];
  const seen = new Set();
  for (const m of content.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) continue;
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    if (!href) continue;
    const url = href[1].trim();
    if (/^(https?:)?\/\//i.test(url) || url.startsWith("data:")) continue;
    const p = resolve(dirname(absPath), url.split(/[?#]/)[0]);
    if (seen.has(p)) continue;
    seen.add(p);
    try {
      parts.push(stripComments(readFileSync(p, "utf8"), "css"));
    } catch {
      // 读不到就跳过：目标目录之外或已删除的外链样式表不参与判定
    }
  }
  return parts.join("\n");
}

function readAuditFiles(paths) {
  return paths
    .map((p) => {
      try {
        const raw = readFileSync(p, "utf8");
        const ext = extname(p).toLowerCase();
        const kind = ext === ".html" || ext === ".htm" ? "html" : ext === ".css" || ext === ".scss" ? "css" : "other";
        const f = { path: p, raw, content: stripComments(raw, kind), kind };
        if (kind === "html") f.linkedCss = readLinkedCss(p, raw);
        return f;
      } catch {
        return null;
      }
    })
    .filter((f) => f !== null);
}

/** 读目标文件/目录 → { files, paths, error }（两工具共用，错误文案统一） */
function readTargetFiles(target) {
  const abs = resolve(target);
  let paths;
  try {
    paths = collectFiles(abs);
  } catch (e) {
    return { files: [], paths: [], error: `无法读取 ${target}：${e.message}` };
  }
  if (paths.length === 0) return { files: [], paths: [], error: `目标下无前端文件（html/css/js/tsx/vue）：${target}` };
  return { files: readAuditFiles(paths), paths };
}

const VISUAL_GATES_NOTE =
  "以下 gates 需视觉/上下文判定，机器无法覆盖，请模型按 skill 本地 references/slop-test.md 自查：6（hero 居中）、8（结构指纹）、28/29/31（enrichment）、32（diversification knob）、35/36（装饰/基线）、44/45（hero 折叠/无意义装饰）、52-54（响应式 section-head/radio/eyebrow 列）、56（sticky 重叠）、57（studied-DNA 丢弃）。";

/**
 * 行内豁免标记：`slop-ignore: <理由>` / `deslop-ignore: <理由>`（必须带理由，空理由不算）。
 *
 * 用途：产物里**刻意保留**的缺陷需要正式出口——"引用证据 / 现状复现 / 正误对照"块里会故意展示
 * 原来的 13px 圆角、渐变按钮、编造指标。剥离注释只解决注释内的说明，解决不了可见正文里的反例。
 * 生效范围：① 标记所在行；② 该行上方紧邻的连续注释行；③ 若在 `{ ... }` 块内，则整个块。
 */
const IGNORE_MARK_RE = /(?:slop|deslop)-ignore\s*:\s*[^\s*\-][^\n]*/i;

function ignoreWindow(text, lineNo) {
  const lines = text.split("\n");
  const idx = lineNo - 1;
  if (idx < 0 || idx >= lines.length) return "";
  let start = idx;
  let j = idx - 1;
  while (j >= 0 && /^\s*(\/\*|\*|\/\/|<!--)/.test(lines[j])) { start = j; j--; }
  if (j >= 0 && /\{/.test(lines[j])) start = j;
  const hasOpen = lines.slice(start, idx + 1).some((l) => /\{/.test(l));
  let end = idx;
  if (hasOpen) {
    for (let i = idx; i < lines.length && i <= idx + 60; i++) {
      if (/\}/.test(lines[i])) { end = i; break; }
    }
  }
  return lines.slice(start, end + 1).join("\n");
}

function applyIgnores(findings, files) {
  const byPath = new Map(files.map((f) => [f.path, f]));
  return findings.filter((f) => {
    const m = /^(.*?)(?::(\d+))?$/.exec(f.location || "");
    if (!m || !m[2]) return true;                 // 文件级命中不豁免（要豁免请放到具体行）
    const file = byPath.get(m[1]);
    if (!file) return true;
    const text = file.raw ?? file.content;
    return !IGNORE_MARK_RE.test(ignoreWindow(text, parseInt(m[2], 10)));
  });
}

function formatFindings(findings, showVisualNote) {
  if (findings.length === 0) {
    return "✅ 机器化检查通过：未检出文本可判定的 slop 项。\n\nverdict: PASS\n\n" + (showVisualNote ? VISUAL_GATES_NOTE : "");
  }
  const bySeverity = { error: 0, warn: 0, info: 0 };
  for (const f of findings) bySeverity[f.severity]++;
  const verdict = verdictOf(bySeverity);
  const lines = [`检出 ${findings.length} 项（error ${bySeverity.error} / warn ${bySeverity.warn} / info ${bySeverity.info}）`, `verdict: ${verdict}`, ""];
  const SEV_ORDER = { error: -1, warn: 0, info: 1 };
  const sorted = [...findings].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.gate.localeCompare(b.gate));
  for (const f of sorted) {
    lines.push(`${SEV_ICON(f.severity)} [gate ${f.gate}] ${f.message}  ${f.location}`);
  }
  lines.push("", "机器只覆盖文本可判定项；视觉/上下文类见下：", VISUAL_GATES_NOTE);
  return lines.join("\n");
}

// ---------- design_research: 环节 1 确定性调研 ----------
const LEDGER = join(process.env.HOME || "", "resources/design-references.md");
/** 严重度 → 档位图标。三个工具共用，避免同一 finding 在不同工具里显示成不同档位。 */
const SEV_ICON = (s) => (s === "error" ? "🔴" : s === "warn" ? "🟡" : "🔵");

/** 本地台账：按关键词抽条目（按 ## 分类分组，只返回命中行附近内容） */
function localLedgerLayer(query) {
  try {
    const text = readFileSync(LEDGER, "utf8");
    const lines = text.split("\n");
    const hits = [];
    let category = "";
    for (const line of lines) {
      if (/^## /.test(line)) category = line.replace(/^## /, "").trim();
      if (/^### /.test(line) && line.toLowerCase().includes(query.toLowerCase())) {
        const next = lines[lines.indexOf(line) + 1] || "";
        hits.push(`- [${category}] ${line.replace(/^### /, "").trim()} ${next.trim().slice(0, 80)}`);
      }
    }
    return {
      name: "本地台账（用户精选资产）",
      evidence: LEDGER,
      result: hits.length ? hits.slice(0, 6).join("\n") : "（无关键词命中条目；可人工查看全文按需调用）",
    };
  } catch {
    return { name: "本地台账（用户精选资产）", evidence: LEDGER, result: "（台账不存在）" };
  }
}

/** refero 层：网页浏览 styles.refero.design（免费；SPA 需浏览器，pi 用 ego-browser） */
const referoWebLayer = {
  name: "refero Styles 网站（真实产品设计系统，免费网页版）",
  evidence: "https://styles.refero.design/",
  result:
    "✅ 可浏览（SPA，需浏览器——pi 平台用 ego-browser 打开 styles.refero.design 搜同品类产品/风格词）。" +
    "浏览到的产品设计系统信息转译成约束；浏览器不可用时降级到 web 搜索层。",
};

/** web 搜索层：tvly CLI（tavily） */
async function webSearchLayer(query) {
  const base = { name: "web 搜索（tavily）", evidence: "tvly CLI" };
  try {
    const { stdout } = await execFileAsync("tvly", ["search", query, "--max-results", "6", "--depth", "basic"], { timeout: 20000 });
    return { ...base, result: stdout.trim().slice(0, 3000) || "（无结果）" };
  } catch {
    return { ...base, result: "❌ tvly 不可用。所有外部层失败——才允许声明'无真实参考可查'并按 Kami 骨架执行。" };
  }
}

// ======================================================================
// 十个能力，逐个对应原 index.ts 的 execute 体
// ======================================================================

export async function runResearch({ branch, query: rawQuery }) {
  const query = String(rawQuery ?? "").trim();
  const layers = [localLedgerLayer(query), referoWebLayer];
  try {
    layers.push(await webSearchLayer(`${query} product website`));
  } catch {
    layers.push({ name: "web 搜索（tavily）", evidence: "tvly CLI", result: "❌ 搜索异常" });
  }
  const lines = [
    `## design_research 候选池（${branch}）`,
    "",
    "**规则**：候选必须来自下列输出并标注证据来源；全部外部层失败才允许声明无真实参考、按 Kami 骨架执行。禁止用内建知识冒充调研结果。",
    "",
  ];
  for (const layer of layers) {
    lines.push(`### ${layer.name}`, `证据: ${layer.evidence}`, layer.result, "");
  }
  lines.push("**下一步**：从候选里选 2-3 个真实方向（标注形态/气质/行业/防重四维 + 证据来源），展示给用户选。refero 可用时优先用 refero 取 DESIGN.md/风格详情。");
  return ok(lines.join("\n"), { branch, layers: layers.map((l) => l.name) });
}

export function runRoute({ query: rawQuery }) {
  const registry = loadRegistry();
  const q = String(rawQuery ?? "").toLowerCase();
  const lines = [`## design_route · 需求 → 风格桶组合`, ""];
  let matched = null;
  for (const [pattern, route] of Object.entries(registry.routing || {})) {
    if (pattern.split("|").some((k) => q.includes(k.trim()))) {
      matched = { pattern, route };
      break;
    }
  }
  // T6：快照按「本次组合列出的桶」取，只保留真实存在的路径（EVD-5）
  const listedBuckets = matched ? [...matched.route.primary, ...matched.route.secondary] : Object.keys(registry.buckets || {});
  const assetsDir = resolveAssetsDir();
  const evidenceBySlug = new Map();
  if (assetsDir) {
    for (const b of listedBuckets) {
      for (const r of registry.resources.filter((x) => x.bucket === b)) {
        if (!r.slug || evidenceBySlug.has(r.slug)) continue;
        const ev = readEvidence(assetsDir, r.slug);
        if (ev.ok) evidenceBySlug.set(r.slug, ev);
      }
    }
  }
  const snapshotSection = () => {
    lines.push("", "### 快照（环节 1 可直接展示，零浏览器）");
    const snapshots = [...evidenceBySlug.values()];
    if (snapshots.length) {
      for (const ev of snapshots) lines.push(`- ${ev.slug} → ${formatEvidence(ev)}`);
      lines.push(`（${snapshots.length} 个桶代表有快照；其余未采集，不输出路径——EVD-5）`);
    } else if (!assetsDir) {
      lines.push("- 快照不可用：未找到 design-mode/assets（EVD-5：不输出路径）");
    } else {
      lines.push("- 本组合暂无快照（EVD-5：不输出路径）；先用 scripts/design-evidence.mjs 采集，或用 design_lookup <branch> 1 查已有快照。");
    }
  };
  const bucketRep = (b) => {
    const allReps = registry.resources.filter((r) => r.bucket === b);
    const reps = allReps
      .filter((r) => (QUALITY_RANK[resourceQuality(r.slug || "", registry)] ?? 1) > 0)
      .sort(
        (a, b2) =>
          (QUALITY_RANK[resourceQuality(b2.slug || "", registry)] ?? 1) -
          (QUALITY_RANK[resourceQuality(a.slug || "", registry)] ?? 1),
      )
      .map((r) => `${r.slug}${evidenceBySlug.has(r.slug || "") ? " ⚡快照" : ""}`);
    const degraded = allReps.filter((r) => (QUALITY_RANK[resourceQuality(r.slug || "", registry)] ?? 1) === 0).map((r) => r.slug);
    const note = registry.bucketNotes?.[b] ? `｜查询指引: ${registry.bucketNotes[b]}` : "";
    const health = allReps.length === 0 ? "🔴 空桶" : allReps.length === 1 ? "🟡 弱桶" : "🟢 健康";
    const degradedNote = degraded.length ? `（⚠️ ${degraded.length} 个差质源已降权）` : "";
    const repNote = reps.length ? `代表: ${reps.slice(0, 4).join(", ")}` : "（无可用源，走查询指引）";
    return `${repNote}${degradedNote}${note}｜${health}`;
  };
  const bucketLine = (b) => `- **[${b}]** ${registry.buckets?.[b] ?? ""} ${bucketRep(b)}`;
  // 附加配色层：有桶契约但不算风格桶——不进 ≥2 桶计数，不进快照段（快照段只收带桶资源）
  const paletteLine = (name) => {
    const layer = registry.paletteLayers?.[name];
    if (!layer) return null;
    const known = (layer.slugs ?? []).filter((s) => registry.resources.some((r) => r.slug === s));
    return `- **${name}** ${layer.desc}｜代表: ${known.join(", ") || "（无）"}（不算桶，不占 ≥2 桶计数）`;
  };
  const kitHits = q ? matchKits(q) : [];
  if (kitHits.length) {
    const top = kitHits[0];
    lines.push(
      "### 内置产品套件（Vibe Coding 快车道，无需外网调研）",
      `- 推荐套件: **${top.kit.id}**（${top.kit.name} · 命中: ${top.hits.join(", ")}）｜默认桶皮肤: \`${top.kit.defaultBucket}\``,
      `- 直接取切片: \`design_kit ${top.kit.id} --slice\`（或 \`node tools/kit.mjs ${top.kit.id} --slice\`）`,
      "",
    );
  }
  if (matched) {
    const { pattern, route } = matched;
    lines.push(`匹配模式: ${pattern}`, "");
    lines.push("### 主桶（必查，各取 ≥1 候选源）");
    for (const b of route.primary) lines.push(bucketLine(b));
    lines.push("", "### 次桶（按需，增强候选多样性）");
    for (const b of route.secondary) lines.push(bucketLine(b));
    if (route.palette && paletteLine(route.palette)) {
      lines.push("", "### 附加配色层（可选叠加，不占桶位）", paletteLine(route.palette));
    }
    if (route.extra === "logo") {
      // 任务相关池只在本入口（design_route，按 routing.extra 判任务）消费：读全部键，按该资源服务的环节标注。
      // 不取子集——取子集（曾只读键 2）会让其它键的成员变成「登记后无人调用」，logo-quality-floor 就曾因此失可达。
      const logoHits = Object.entries(registry.logoExtra)
        .sort(([a], [b]) => Number(a) - Number(b))
        .flatMap(([stage, slugs]) =>
          slugs.flatMap((slug) => {
            const r = registry.resources.find((x) => x.slug === slug);
            return r ? [{ r, stage }] : [];
          }),
        );
      if (logoHits.length) {
        lines.push("", "### 专项资源（logo 任务必查）");
        for (const { r, stage } of logoHits) lines.push(`- **${r.name}**（${r.form}·${r.level}·环节 ${stage}） ${r.source}`);
      }
    }
    snapshotSection();
    lines.push("", "铁律：3 候选来自 ≥2 桶；refero 类真实产品库每桶只算 1 个候选。");
  } else {
    lines.push(`未命中路由表（关键词: ${q || "空"}）。返回全部 ${Object.keys(registry.buckets || {}).length} 桶：`, "");
    for (const [b, desc] of Object.entries(registry.buckets || {})) lines.push(`- **[${b}]** ${desc} ${bucketRep(b)}`);
    const layers = Object.keys(registry.paletteLayers || {}).map(paletteLine).filter(Boolean);
    if (layers.length) lines.push("", "### 附加配色层（可选叠加，不占桶位）", ...layers);
    snapshotSection();
    lines.push("", "按需求气质挑 2-3 个桶（主）+ 1-2 个次桶，再回 design_lookup 查各桶资源。");
  }
  return ok(lines.join("\n"), { query: q, matched: Boolean(matched), evidence: [...evidenceBySlug.values()] });
}

export function runQuality({ action: rawAction, slug: rawSlug, quality, reason }) {
  const registry = loadRegistry();
  const action = String(rawAction ?? "").toLowerCase();
  const slug = String(rawSlug ?? "").toLowerCase();
  const log = loadQualityLog();
  if (action === "report") {
    const q = quality || "";
    if (!["优", "良", "中", "差"].includes(q)) return fail("❌ report 需 quality ∈ {优, 良, 中, 差}");
    const res = registry.resources.find((r) => r.slug === slug);
    if (!res) return fail(`❌ 未知 slug: ${slug}${slugHint(slug, registry)}`);
    const prev = log.entries[slug];
    const entry = { quality: q, reason: reason || "", at: new Date().toISOString(), count: (prev?.count || 0) + 1 };
    log.entries[slug] = entry;
    const saved = saveQualityLog(log);
    return ok(`${saved ? "✅ 已记录" : "⚠️ 写入失败"}: ${slug} → ${q}（${entry.reason || "无理由"}，累计 ${entry.count} 次）\n日志: ${QUALITY_LOG}`, { slug, quality: q, count: entry.count });
  }
  if (slug === "all") {
    const lines = [`## design_quality · 全部来源质量`, ""];
    for (const [s, e] of Object.entries(log.entries || {})) lines.push(`- ${s}: ${e.quality}（${e.reason || "无理由"}，${e.count} 次，${e.at?.slice(0, 10) || "?"}）`);
    lines.push("", `共 ${Object.keys(log.entries || {}).length} 个来源有记录。` + (Object.keys(log.entries || {}).length === 0 ? "尚无记录——任务收尾时用 design_quality report 写入。" : ""));
    return ok(lines.join("\n"), { count: Object.keys(log.entries || {}).length });
  }
  const e = log.entries[slug];
  const res = registry.resources.find((r) => r.slug === slug);
  if (!res && !e) return fail(`❌ 未知 slug: ${slug}${slugHint(slug, registry)}`);
  const q = e?.quality || res?.quality || "未评估";
  return ok(
    `## ${slug} 质量\n- 当前: ${q}${e ? `（${e.reason || "无理由"}，累计 ${e.count} 次，最近 ${e.at?.slice(0, 10) || "?"}）` : "（无历史记录，registry 默认）"}\n- 档位说明: ${registry.qualityLevels?.[q] || "见 registry.md"}`,
    { slug, quality: q },
  );
}

export function runDiversity({ c1, c2, c3 }) {
  const cands = [
    { label: "c1", text: String(c1 || "") },
    { label: "c2", text: String(c2 || "") },
    { label: "c3", text: String(c3 || "") },
  ];
  const WARM = ["橙", "橘", "红", "褐", "暖", "焦糖", "amber", "orange", "red", "brown", "cream", "象牙", "墨蓝"];
  const COOL = ["蓝", "青", "冷", "navy", "blue", "cyan", "teal", "石墨"];
  const NEUTRAL = ["灰", "白", "黑", "米", "neutral", "gray", "white", "black", "beige", "暖纸"];
  const hexToHueFamily = (hex) => {
    const m = /#([0-9a-f]{6})/i.exec(hex);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2 / 255;
    if (l < 0.15) return "中性(暗)";
    if (l > 0.85) return "中性(亮)";
    const d = max - min;
    if (d === 0) return "中性";
    let h;
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < 20 || h >= 340) return "暖(红)";
    if (h < 60) return "暖(橙黄)";
    if (h < 170) return "冷(绿青)";
    if (h < 260) return "冷(蓝紫)";
    return "暖(紫红)";
  };
  const hueFamily = (t) => {
    const lower = t.toLowerCase();
    const hexMatch = /#[0-9a-f]{6}/i.exec(lower);
    if (hexMatch) return hexToHueFamily(hexMatch[0]);
    const score = { 暖: 0, 冷: 0, 中性: 0 };
    for (const k of WARM) if (lower.includes(k)) score["暖"]++;
    for (const k of COOL) if (lower.includes(k)) score["冷"]++;
    for (const k of NEUTRAL) if (lower.includes(k)) score["中性"]++;
    const top = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    return top[1] > 0 ? top[0] : "未识别";
  };
  const fontTone = (t) => {
    const lower = t.toLowerCase();
    // 「无衬线」「sans-serif」里的 serif 不是衬线信号：先摘掉这层否定再判（T8）
    const masked = lower.replace(/无衬线|sans[\s-]*serif/g, "");
    if (/(衬线|宋体|georgia|times|serif)/.test(masked)) return "衬线";
    if (/(mono|等宽|jetbrains|monospace|consolas)/.test(lower)) return "等宽";
    if (/(display|展示|grotesk|黑体|无衬线|sans|inter|roboto|space grotesk|plus jakarta|noto sans)/.test(lower)) return "无衬线/展示";
    return "未识别";
  };
  const parseSource = (t) => {
    // 只有 4 个可路由风格桶计入跨桶数；dataviz 是附加配色层，不算桶（ADR-0002）
    const bm = t.match(/(minimal|editorial|darktech|warmpaper)/i);
    const bucket = bm ? bm[1].toLowerCase() : null;
    const resMatch =
      t.match(/(?:来源桶|桶)\s*[:：]?\s*[a-z0-9-]+\s*\/\s*([^\s|｜]+)/i) ||
      t.match(/来源\s*[:：]\s*([^\s|｜]+)/i);
    const resource = resMatch ? resMatch[1].trim().toLowerCase() : bucket || "未标注";
    const label = bucket && resource !== bucket ? `${bucket}/${resource}` : bucket || resource;
    return { bucket, resource, label };
  };
  const profiles = cands.map((c) => {
    const s = parseSource(c.text);
    return { ...c, hue: hueFamily(c.text), font: fontTone(c.text), bucket: s.bucket, resource: s.resource, src: s.label };
  });
  const lines = [`## design_diversity · 候选差异度检查`, ""];
  lines.push("| 候选 | 色相族 | 字体气质 | 来源桶/资源 |", "| --- | --- | --- | --- |");
  for (const p of profiles) lines.push(`| ${p.label} | ${p.hue} | ${p.font} | ${p.src} |`);
  const pairs = [[0, 1, "c1↔c2"], [0, 2, "c1↔c3"], [1, 2, "c2↔c3"]];
  const dims = ["hue", "font"];
  const issues = [];
  lines.push("", "### 两两差异");
  for (const [i, j, label] of pairs) {
    const a = profiles[i], b = profiles[j];
    const diff = dims.filter((d) => a[d] !== b[d]);
    const srcDiff = a.resource !== b.resource;
    const dimNote = diff.length === 0 ? "⚠️ 色相与字体全部相同" : `色相${diff.includes("hue") ? "异" : "同"} · 字体${diff.includes("font") ? "异" : "同"}`;
    lines.push(`- ${label}: ${dimNote} · 来源${srcDiff ? "异" : "同⚠️"}`);
    if (diff.length === 0 || !srcDiff) issues.push(`${label} ${diff.length === 0 ? "色相/字体全同" : "来源相同"}`);
  }
  const distinctBuckets = new Set(profiles.map((p) => p.bucket).filter(Boolean));
  if (distinctBuckets.size > 0 && distinctBuckets.size < 2) {
    issues.push(`风格桶仅 ${distinctBuckets.size} 个（${[...distinctBuckets].join(",")}），须 ≥2 个不同桶（dataviz 不计入）`);
  }
  const pass = issues.length === 0;
  const hues = new Set(profiles.map((p) => p.hue));
  const sameHue = hues.size === 1 && !hues.has("未识别");
  lines.push("", pass
    ? "✅ PASS：3 候选在色相/字体上互有差异且来源不同，满足反同质化要求。布局骨架差异请人工核对（本工具不覆盖）。"
    : `❌ FAIL：${issues.join("；")}。回炉——换掉同质候选，确保 ≥2 个不同风格桶且色相/字体至少两维不同。`
      + (sameHue ? `\n\n⚠️ 三者色相族都是「${profiles[0].hue}」：若确认是**同一页面的排版变体**（共用项目 token，只改排版/间距/装饰层），色相必然一致——此时记 waived: 同页变体，人工判骨架差异（结构/间距档/装饰层），**不回炉、不为凑绿灯改设计**。本工具的定位是环节 1 的跨桶候选检查，同页变体不适用。` : ""));
  return ok(lines.join("\n"), { pass, issues }, pass ? 0 : 1);
}

export function runLookup({ branch: rawBranch, stage }) {
  const registry = loadRegistry();
  const branch = String(rawBranch ?? "").toUpperCase();
  if (!registry.routes[branch]) {
    return ok(`未知分支 ${branch}。可选：${Object.keys(registry.routes).join(", ")}`, {}, 1);
  }
  if (stage < 1 || stage > 4) {
    return ok("stage 需为 1-4（0 意图澄清无资源调用）", {}, 1);
  }
  // 只合并通用质量清单（hallmark / cheat）；logoExtra 是任务相关池，绝不在此按 stage 无条件拼入，
  // 否则它会泄漏进全部 9 个分支的那一环节（design_lookup 签名里没有任务参数，判不了）。
  // ponytail: 收窄而非按任务分流——logo 任务由 design_route 专项段供源，环节 1 硬步骤① 已保证先调它。
  const slugs = [
    ...(registry.routes[branch][stage] || []),
    ...(registry.hallmarkExtra?.[stage] || []),
    ...(registry.cheatExtra?.[stage] || []),
  ];
  const hits = slugs
    .flatMap((slug) => registry.resources.filter((r) => r.slug === slug))
    .sort(
      (a, b) =>
        (QUALITY_RANK[resourceQuality(b.slug || "", registry)] ?? 1) -
        (QUALITY_RANK[resourceQuality(a.slug || "", registry)] ?? 1),
    );
  if (hits.length === 0) {
    return ok(`分支 ${branch} × 环节 ${stage}：无注册资源（登记空白区，见 registry.md）。该环节走退化链人工执行。`);
  }
  const lines = [`## ${branch} · 环节 ${stage} 资源`, ""];
  // T6：命中的资源若已有快照，输出**真实存在**的 META 路径（EVD-5）；没有就不带字段
  const assetsDir = resolveAssetsDir();
  const evidence = [];
  const missing = [];
  for (const r of hits) {
    const bucketTag = r.bucket ? ` · [桶 ${r.bucket}]` : "";
    const q = resourceQuality(r.slug || "", registry);
    const qTag = q === "差" ? ` · ⚠️ 质量差（已降权）` : q !== "未评估" ? ` · 质量: ${q}` : "";
    const block = [`### ${r.name}${bucketTag}${qTag}`, `- 角色: ${r.role} · 形态: ${r.form} · 层级: ${r.level}`, `- 适用: ${r.scenarios}`, `- 退化链: ${r.fallback}`, `- 来源: ${r.source}`];
    if (assetsDir) {
      const ev = readEvidence(assetsDir, r.slug || "");
      if (ev.ok) {
        evidence.push(ev);
        block.push(`- 快照: ${formatEvidence(ev)}`);
      } else {
        missing.push(r.slug || "(无 slug)");
      }
    }
    block.push("");
    lines.push(...block);
  }
  if (!assetsDir) {
    lines.push("🟡 快照不可用：未找到 design-mode/assets（EVD-5：不输出路径）", "");
  } else if (missing.length) {
    lines.push(missingEvidenceNote(missing), "");
  }
  if (stage === 4) {
    lines.push(
      "## 环节 4 校验硬规则（机器闸门之外，必须人工过一遍）",
      "1. **图上读数逐项对齐**：每个图的每一段（弧长 / 扇区 / 柱高 / 点位 / 占比条）都量一遍，是否等于它标签里的数字。",
      "   典型陷阱：半环 / 仪表盘按「百分比 × 360°」取端点 → 读数约为标签值的 2 倍，且值弧与轨道不同心（接缝处可见折点）。",
      "2. **定义域是否收紧**：曲线挤在画布下 1/3、轴范围远大于数据波动 = 纵向空间被浪费；收紧 y 域或降图高。",
      "3. 机器闸门只覆盖 CSS / 文本规则（slop gates / 对比度 / 4pt 刻度…），**几何与渲染正确性不在检查面内**——闸门全绿不等于图对。",
      "",
    );
  }
  lines.push("铁律：参考必须转译成约束（环节2），不'看一眼'就产出。用户精选资产优先于外部参考。候选多样性：3 候选来自 ≥2 个不同风格桶（design_route 定位），产出后 design_diversity 机器校验。");
  return ok(lines.join("\n"), { branch, stage, count: hits.length, evidence, evidenceMissing: missing });
}

export function runTokens({ bucket, parts, domain, format, accent, semantic, tone }) {
  try {
    // --domain：封闭值域（字号/圆角/时长/曲线）的机器可读出口——契约生成与测试读同一份，不各写一张表
    if (domain) return ok(JSON.stringify(domainJson(), null, 2), {});
    const text = renderDesignTokens(bucket, {
      parts: parts ? String(parts).split(/[,，\s]+/).filter(Boolean) : undefined,
      format,
      accent,
      tone,
      semantic: Boolean(semantic),
    });
    return ok(text, { bucket, format: format || "contract", tone: tone || "balanced" });
  } catch (e) {
    return fail(e.message);
  }
}

export function runKit({ id, query, slice }) {
  try {
    const res = renderKitOutput({ id, query, slice: Boolean(slice) });
    return ok(res.text, res.details);
  } catch (e) {
    return fail(e.message);
  }
}

export function runAudit({ target, cwd }) {
  const { files, paths, error } = readTargetFiles(target);
  if (error) return fail(error);
  const targetAbs = resolve(target);
  const findings = [
    ...runTypographyChecks(files),
    ...runLayoutChecks(files),
    ...runA11yChecks(files),
    ...runCopyChecks(files),
    ...runContrastChecks(files),
    ...runNonTextContrastChecks(files),
    ...runCheatChecks(files),
    ...runKillSlopChecks(files),
    ...runAssetChecks(files, targetAbs),
    ...runMotionChecks(files),
  ];
  const isPage = files.some((f) => f.kind === "html");
  const kept = applyIgnores(findings, files);
  const ignored = findings.length - kept.length;
  const ignoreNote = ignored ? `\n（另有 ${ignored} 项被 \`slop-ignore\` 标记豁免，已核对该行/块确有理由）` : "";
  const text = formatFindings(kept, isPage) + ignoreNote;
  const errors = kept.filter((f) => f.severity === "error").length;
  // details 只保留原先那三个键：多一个键就算输出变了（parity 快照逐字段比对）
  return ok([text, `\n扫描 ${paths.length} 个文件：${paths.slice(0, 8).join(", ")}${paths.length > 8 ? " …" : ""}`],
    { files: paths.length, findings: findings.length, cwd },
    errors > 0 ? 1 : 0,
    { findings: kept });
}

export function runContrast({ target }) {
  const { files, paths, error } = readTargetFiles(target);
  if (error) return fail(error);
  const findings = runContrastChecks(files);
  if (findings.length === 0) {
    return ok("✅ 未检出低于 4.5:1 的显式 color/background 配对（或无可配对声明，需人工核对继承链）。", { files: paths.length }, 0, { findings });
  }
  const lines = [`检出 ${findings.length} 项对比度问题：`, ""];
  for (const f of findings) lines.push(`${SEV_ICON(f.severity)} [gate ${f.gate}] ${f.message}  ${f.location}`);
  const errors = findings.filter((f) => f.severity === "error").length;
  return ok(lines.join("\n"), { files: paths.length }, errors > 0 ? 1 : 0, { findings });
}

/**
 * 值域越界自检（字号 / 圆角 / 时长与曲线）：三类分组计数 + 逐条 `文件:行 → 当前值`。
 * 有越界即退出码 1（= 判定 FAIL，与 design_audit 同义），可直接当 CI 门禁。
 */
export function runCheck({ target }) {
  const abs = resolve(target);
  if (!existsSync(abs)) return fail(`目标不存在：${target}。用法：node tools/check.mjs <file|dir>`);
  const { files, paths, error } = readTargetFiles(target);
  if (error) return fail(error);

  const findings = runValueChecks(files);
  const rel = (p) => {
    const r = relative(process.cwd(), p);
    return r.startsWith("..") ? p : r;
  };
  if (findings.length === 0) {
    const zeros = GROUP_META.map((g) => `${g.label} 0`).join(" / ");
    return ok(`✅ 值域内：0 处越界（${zeros}），扫描 ${paths.length} 个文件`, { files: paths.length, findings: 0 }, 0, { findings });
  }

  const lines = [];
  const counts = [];
  for (const g of GROUP_META) {
    const items = findings
      .filter((f) => f.group === g.key)
      .sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line);
    counts.push(`${g.label} ${items.length}`);
    lines.push(`${g.label}越界 ${items.length} 处（${g.allowed}）`);
    if (items.length === 0) lines.push("  ✅ 无");
    for (const f of items) lines.push(`  ${rel(f.path)}:${f.line} → ${f.value}`);
    lines.push("");
  }
  lines.push(`共 ${findings.length} 处越界（${counts.join(" / ")}）`);
  lines.push(`扫描 ${paths.length} 个文件`);
  return ok(lines.join("\n"), { files: paths.length, findings: findings.length }, 1, { findings });
}

export function runHandoff({ target, project }) {
  const findings = runHandoffChecks({
    designsDir: resolve(String(target || "")),
    projectDir: project ? resolve(String(project)) : undefined,
  });
  if (findings.length === 0) {
    return ok("✅ 交付物自洽：引用路径可达、文书与原型数值无冲突、对比度可复算、验收命令已标归属。", { findings: 0 }, 0, { findings });
  }
  const errs = findings.filter((f) => f.severity === "error").length;
  const lines = [`检出 ${findings.length} 项交付物一致性问题（error ${errs}）：`, ""];
  for (const f of findings) {
    lines.push(`${SEV_ICON(f.severity)} [${f.gate}] ${f.message}  ${f.location}`);
  }
  lines.push("");
  lines.push(
    errs > 0
      ? "⚠️ 有 error：**先修完再交付**（文书与原型必须一致，否则开发会写出与原型相反的实现）。"
      : "⚠️ 无 error 级，但 warn 项要在交付说明里交代清楚。",
  );
  return ok(lines.join("\n"), { findings: findings.length, errors: errs }, errs > 0 ? 1 : 0, { findings });
}

export async function runStudy({ url, signal }) {
  if (!/^https?:\/\//i.test(String(url ?? ""))) {
    return fail("需要 http/https URL。贴截图的话请用 vision 工具先读图。");
  }
  try {
    const dna = await fetchDna(url, signal ?? undefined);
    const lines = [
      `## DNA 草稿 — ${dna.title || dna.url}`,
      "",
      `**字体**（前 8）：`,
      ...dna.fonts.map((f) => `  - ${f.family}（${f.count} 处）`),
      "",
      `**色值**（前 12，按出现次数）：`,
      ...dna.colors.map((c) => `  - ${c.value}（${c.count} 次 · ${c.role}）`),
      "",
      `**间距档位**（偶数 px）：${dna.spacing.length ? dna.spacing.join(", ") : "（未提取到）"}`,
      "",
      `**结构信号**：`,
      ...dna.structureSignals.map((s) => `  - ${s.signal}: ${s.detail}`),
      "",
      dna.cssNote,
      "",
      "下一步：按 references/study.md 做 DNA 判定（macrostructure / 字体配对 / 颜色锚点），产出诊断报告，可选项：build 或 lock 成 design.md。",
    ];
    return ok(lines.join("\n"), { url: dna.url, fonts: dna.fonts.length, colors: dna.colors.length });
  } catch (e) {
    return fail(e.message);
  }
}

/** /design-router status 的数据面（UI 由调用方做，这里只产行） */
export function statusSummary() {
  const registry = loadRegistry();
  let manifest = {};
  try {
    manifest = JSON.parse(readFileSync(join(DATA, "manifest.json"), "utf8"));
  } catch {
    /* 无 manifest */
  }
  return [
    "design-router 状态",
    `· registry: ${registry.resources.length} 条资源 / ${Object.keys(registry.routes).length} 个分支路由（data/registry.json）`,
    `· 风格桶: ${Object.keys(registry.buckets || {}).length} 桶 · 需求路由表 ${Object.keys(registry.routing || {}).length} 条 · 质量日志 ${Object.keys(loadQualityLog().entries).length} 条（~/.pi/design-router-quality.json）`,
    `· 版本配套: extension ${manifest.extensionVersion || "?"} · 转译自的规则基线 ${manifest.hallmarkRuleVersion || "?"}（上游基线见 skill 的 MIRROR.md） · registry 生成 ${manifest.registryGenerated || "?"}`,
    `· 入口: /skill:design-mode（3.0 含 Vibe Product 内置 6 套件 + 11 个工具按需调用）`,
    `· 检查器: typography / layout / a11y / copy / contrast / cheat / kill-slop / assets / motion（design_audit 全跑，design_contrast 单跑 contrast）`,
    `· 资产层: DR-A1 渐变冒充视觉 / DR-A2 资产断链`,
  ];
}
