/**
 * tools/lib/kits.mjs — 内置产品 UI 套件（Design-mode 3.0）
 *
 * 6 套开箱即用的 HTML 与 App 骨架切片，按需读取，不主动塞进默认上下文：
 *   mobile-app / desktop-app / interactive-html / launch-page / editorial-reader / metrics-tracker
 *
 * 每套结构（assets/kits/<id>/）：
 *   kit.json            — 元数据、空间硬比例、默认桶皮肤、必须覆盖的状态、专属禁令
 *   slice.html          — ≤200 行的黄金结构切片（已过 audit + value-check + design-render）
 *   anchor.desktop.png  — 预渲染 1440×900 视觉锚点（EVD-5：existsSync 才输出路径）
 *   anchor.mobile.png   — 预渲染 375×812 视觉锚点
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findAssetsDir } from "./design-tokens.mjs";

export const KIT_IDS = [
  "mobile-app",
  "desktop-app",
  "interactive-html",
  "launch-page",
  "editorial-reader",
  "metrics-tracker",
];

function kitsRoot() {
  return join(findAssetsDir(), "kits");
}

function loadKit(dir, id) {
  const metaPath = join(dir, id, "kit.json");
  if (!existsSync(metaPath)) return null;
  const meta = JSON.parse(readFileSync(metaPath, "utf8"));
  const slicePath = join(dir, id, "slice.html");
  const desktopPng = join(dir, id, "anchor.desktop.png");
  const mobilePng = join(dir, id, "anchor.mobile.png");
  return {
    ...meta,
    dir: join(dir, id),
    slicePath: existsSync(slicePath) ? slicePath : null,
    anchors: {
      desktop: existsSync(desktopPng) ? desktopPng : null,
      mobile: existsSync(mobilePng) ? mobilePng : null,
    },
  };
}

export function listKits() {
  const dir = kitsRoot();
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  const ordered = [
    ...KIT_IDS.filter((id) => entries.includes(id)),
    ...entries.filter((id) => !KIT_IDS.includes(id)).sort(),
  ];
  return ordered.map((id) => loadKit(dir, id)).filter(Boolean);
}

/** 需求关键词 → 命中套件（分数 > 0 才算命中；同分按 KIT_IDS 顺序稳定返回） */
export function matchKits(query) {
  const q = String(query ?? "").trim().toLowerCase();
  const kits = listKits();
  if (!q) return [];
  const scored = kits
    .map((kit) => {
      const triggers = (kit.triggers ?? []).map((t) => String(t).toLowerCase());
      const hits = triggers.filter((t) => q.includes(t));
      return { kit, hits, score: hits.length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored;
}

export function renderKitOutput({ id, query, slice = false } = {}) {
  const kits = listKits();
  if (kits.length === 0) {
    throw new Error("未找到内置产品套件（assets/kits/ 为空）。请确认 skills/design-mode/assets/kits 已安装。");
  }

  // 1) 按 id 精确查看一套
  if (id) {
    const key = String(id).trim().toLowerCase();
    const kit = kits.find((k) => k.id === key);
    if (!kit) {
      throw new Error(`未知套件：${id}。可选 ${kits.length} 个：${kits.map((k) => k.id).join(", ")}`);
    }
    const lines = [
      `## design_kit · ${kit.id}（${kit.name}）`,
      "",
      `定位  ${kit.summary}`,
      `默认桶皮肤  ${kit.defaultBucket}（可切换：${(kit.compatibleBuckets ?? []).join(" / ")}）`,
      `参考校准源  ${(kit.sourceBasis ?? []).join(", ")}`,
      "",
      "### 空间骨架与密度",
      ...Object.entries(kit.layout ?? {}).map(([k, v]) => `- ${k}: ${v}`),
      "",
      "### 强制覆盖状态",
      `- ${(kit.requiredStates ?? []).join(" / ")}`,
      "",
      "### 专属反模式禁令",
      ...(kit.antiPatterns ?? []).map((p) => `- ❌ ${p}`),
      "",
      "### 视觉基准截图（EVD-5：仅列真实存在的文件）",
      kit.anchors.desktop ? `- desktop: ${kit.anchors.desktop}` : "- desktop: （未生成，跑 design-render 后可用）",
      kit.anchors.mobile ? `- mobile: ${kit.anchors.mobile}` : "- mobile: （未生成，跑 design-render 后可用）",
    ];
    if (slice && kit.slicePath) {
      const html = readFileSync(kit.slicePath, "utf8").trimEnd();
      lines.push("", `### 黄金结构切片（${kit.slicePath}）`, "", "```html", html, "```");
    } else if (kit.slicePath) {
      lines.push("", `提示：加 \`--slice\`（或传 \`slice: true\`）直接读取黄金结构切片（${kit.slicePath}）；用 \`design_tokens ${kit.defaultBucket} --format tailwind-v4\` 导出栈适配变量。`);
    }
    return { text: lines.join("\n"), details: { id: kit.id, defaultBucket: kit.defaultBucket, anchors: kit.anchors, slicePath: kit.slicePath } };
  }

  // 2) 按需求描述匹配
  if (query) {
    const matches = matchKits(query);
    if (matches.length === 0) {
      const lines = [
        `## design_kit · 未精确命中「${query}」`,
        "",
        "内置 6 套产品骨架：",
        ...kits.map((k) => `- **${k.id}**（${k.name} · 默认桶 \`${k.defaultBucket}\`）：${k.summary}`),
        "",
        "请用 `design_kit <id> --slice` 取最接近的一套；若明确需要外部风格参考，再走 `design_research`。",
      ];
      return { text: lines.join("\n"), details: { matched: false, count: kits.length } };
    }
    const top = matches[0];
    const alt = matches.slice(1, 3);
    const lines = [
      `## design_kit · 命中「${top.kit.id}」（${top.kit.name}）`,
      "",
      `- 命中词：${top.hits.join(", ")}`,
      `- 定位：${top.kit.summary}`,
      `- 推荐皮肤：\`${top.kit.defaultBucket}\`（可切：${(top.kit.compatibleBuckets ?? []).join(" / ")}）`,
      `- 必含状态：${(top.kit.requiredStates ?? []).join(" / ")}`,
      `- 桌面锚点：${top.kit.anchors.desktop ?? "（未生成）"}`,
      `- 移动锚点：${top.kit.anchors.mobile ?? "（未生成）"}`,
      "",
      `下一步：调 \`design_kit ${top.kit.id} --slice\` 取结构切片，配合 \`design_tokens ${top.kit.defaultBucket} --format tailwind-v4|shadcn|css\` 直接在源码落码。`,
    ];
    if (alt.length) {
      lines.push("", "备选骨架：" + alt.map((a) => `\`${a.kit.id}\`（${a.kit.name}）`).join("、"));
    }
    if (slice && top.kit.slicePath) {
      const html = readFileSync(top.kit.slicePath, "utf8").trimEnd();
      lines.push("", `### 黄金结构切片（${top.kit.slicePath}）`, "", "```html", html, "```");
    }
    return { text: lines.join("\n"), details: { matched: true, id: top.kit.id, defaultBucket: top.kit.defaultBucket, anchors: top.kit.anchors } };
  }

  // 3) 列出全部
  const lines = [
    `## design_kit · 内置前端产品套件（${kits.length} 套）`,
    "",
    "| 套件 ID | 定位 | 默认桶皮肤 | 空间关键参数 | 锚点截图 |",
    "| --- | --- | --- | --- | --- |",
    ...kits.map((k) => {
      const shotOk = k.anchors.desktop && k.anchors.mobile ? "✅ desktop+mobile" : "⚠️ 待渲染";
      const keyLayout = Object.entries(k.layout ?? {}).slice(0, 2).map(([a, b]) => `${a}=${b}`).join(" · ");
      return `| \`${k.id}\` | ${k.name} | \`${k.defaultBucket}\` | ${keyLayout} | ${shotOk} |`;
    }),
    "",
    "用法：`design_kit <id> --slice` 看单套切片与禁令；`design_kit --query \"SaaS 后台管理\"` 按需求匹配。",
  ];
  return { text: lines.join("\n"), details: { count: kits.length, ids: kits.map((k) => k.id) } };
}
