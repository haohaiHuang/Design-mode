/**
 * design-router — design-mode 确定性能力 × Pi extension（薄壳）
 *
 * 能力本体已搬到集合根 `tools/`（ADR-0001）：本文件只留 pi 独有的三件事——
 * 工具 schema、描述文案、以及把调用转给 `tools/core.mjs`。逻辑改动请改 tools/，
 * 这里改的是「pi 怎么看见这些工具」，不是工具的判定标准。
 *
 * 工具：
 *   design_lookup       — registry 三维索引查询（分支×环节 → 资源+退化链+来源）
 *   design_tokens       — 按桶取 token 契约片段（环节 2；assets 不进上下文）
 *   design_audit        — 合并 Hallmark 可机器化 gates + design-mode 环节4 扫描
 *   design_contrast     — APCA/WCAG 对比度计算（gate 40-41）
 *   hallmark_study_fetch— URL 抓取 → DNA 草稿（字体/色值/间距/结构信号）
 *   dembrandt（CLI 外部工具）— 候选验证升级：真浏览器渲染 → 精确 token + 规范 DESIGN.md（`dembrandt <url> --design-md --save-output`）
 *
 * Events: none — 规则不再注入会话；入口是手动 /skill:design-mode（skill 内 SKILL.md + playbooks）
 * 命令：/design-router status | reload
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import {
  TOKEN_BUCKETS,
  runAudit,
  runContrast,
  runDiversity,
  runHandoff,
  runKit,
  runLookup,
  runQuality,
  runResearch,
  runRoute,
  runStudy,
  runTokens,
  statusSummary,
} from "../../tools/core.mjs";

const execFileAsync = promisify(execFile);

declare const __dirname: string | undefined;

const baseDir =
  typeof __dirname === "string" && __dirname ? __dirname : dirname(fileURLToPath(import.meta.url));

// ---------- 配置 ----------
interface Config {}
const DEFAULT_CONFIG: Config = {};
function loadConfig(): Config {
  try {
    const raw = JSON.parse(readFileSync(join(baseDir, "config.json"), "utf8"));
    return { ...DEFAULT_CONFIG, ...raw };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/** core 返回 { texts, details, code }；pi 的 content 仍是逐块 text，isError 只在出错时给 */
type CoreResult = { texts: string[]; details: Record<string, unknown>; code?: number; isError?: boolean };
function toToolResult(res: CoreResult) {
  return {
    content: res.texts.map((text) => ({ type: "text" as const, text })),
    details: res.details,
    ...(res.isError ? { isError: true } : {}),
  };
}

// ======================================================================
export default function (pi: ExtensionAPI) {
  const config = loadConfig();
  void config; // 开关文件保留；当前无读取项

  // ---- design_research - 环节 1 确定性调研 ----
  pi.registerTool({
    name: "design_research",
    label: "Design Research",
    description:
      "环节 1 调研（触发信号：需要真实参考而非内建知识）：自动走退化链（本地台账 → refero Styles 网站网页浏览 → tvly web 搜索）返回真实候选池 + 证据来源。规则：设计任务的风格候选必须来自本工具输出，禁止仅凭模型内建知识直接选风格；本工具所有外部层都失败时，才允许声明'无真实参考可查'并按 Kami 骨架执行。",
    parameters: Type.Object({
      branch: Type.String({ description: "场景分支：A1(APP)/A2(网页)/A3(Mac)/B1(海报)/B2(杂志插图)/B3(PPT)/C1(组件素材)/C2(动效)/C3(文档排版)" }),
      query: Type.String({ description: "调研主题：产品/行业/品类描述（如 'API 可观测性 SaaS'、'咖啡品牌官网'、'在线课程平台'），web 层会原样用于搜索" }),
    }),
    async execute(_toolCallId, params: { branch: string; query: string }, _signal, _onUpdate, _ctx) {
      return toToolResult(await runResearch({ branch: params.branch, query: params.query }));
    },
  });

  // ---- design_route：需求特征 → 推荐风格桶组合（环节 1 反同质化第一步） ----
  pi.registerTool({
    name: "design_route",
    label: "Design Route",
    description:
      "按需求特征（品类/气质/内容类型关键词）返回推荐风格桶组合（主桶优先 + 次桶按需）+ 每桶代表资源与桶健康状态（🟢健康/🟡弱桶/🔴空桶，空桶自动带查询指引）｜4 个风格桶 minimal/editorial/darktech/warmpaper；数据类需求额外带 dataviz 附加配色层（不算桶、不占 ≥2 桶计数）。环节 1 调研前：先把需求特征翻译成 2-4 个关键词，再查该去哪些桶检索。有快照的桶代表标 ⚡快照 并单列 evidence 真实路径（环节 1 可直接展示、不启浏览器；缺失不输出路径）。关键词不在路由表时返回全部 4 桶 + 各桶代表，由你按需求挑 2-3 桶。桶内差质源自动降权排除。",
    parameters: Type.Object({
      query: Type.String({ description: "需求特征关键词（如：SaaS 落地页 / AI 对话界面 / 数据仪表盘 / 品牌海报 / 文档博客）。可逗号分隔多个。" }),
    }),
    async execute(_toolCallId, params: { query: string }, _signal, _onUpdate, _ctx) {
      return toToolResult(runRoute({ query: params.query }));
    },
  });

  // ---- design_quality：客观质量信号记录/查询（环节 4 收尾写，环节 1 读） ----
  pi.registerTool({
    name: "design_quality",
    label: "Design Quality",
    description:
      "记录或查询参考来源的质量信号（客观、非审美）：dembrandt/hallmark_study_fetch 提取是否成功、候选是否'未验证'、环节 4 回炉次数、网站可达性。质量档：优（多次验证一次通过）/ 良（验证成功）/ 中（提取部分失败或未验证）/ 差（多次回炉或不可达）。动作 report 在任务收尾（环节 4 后）记录；query 在环节 1 查历史。写入边界：仅写本地 ~/.pi/design-router-quality.json（不入 git、不碰工作区），是设计质量反馈闭环的落地点。",
    parameters: Type.Object({
      action: Type.String({ description: "report（记录信号）或 query（查历史）" }),
      slug: Type.String({ description: "资源 slug（如 refero-design / zine-style-library）。query 时可用 'all' 查全部" }),
      quality: Type.Optional(Type.String({ description: "report 时必填：优 / 良 / 中 / 差" })),
      reason: Type.Optional(Type.String({ description: "report 时可选：信号依据（提取失败/未验证/回炉次数/不可达）" })),
    }),
    async execute(_toolCallId, params: { action: string; slug: string; quality?: string; reason?: string }, _signal, _onUpdate, _ctx) {
      return toToolResult(runQuality({ action: params.action, slug: params.slug, quality: params.quality, reason: params.reason }));
    },
  });

  // ---- design_diversity：3 候选差异度机器检查（环节 1 展示前） ----
  pi.registerTool({
    name: "design_diversity",
    label: "Design Diversity",
    description:
      "对 3 个候选的 token 草稿做机器化差异度检查（反同质化）：色相族（暖/冷/中性/多色）、字体气质（衬线/无衬线/等宽/展示）、来源桶/资源。返回两两差异报告 + PASS/FAIL。用于环节 1 候选展示前——3 个候选色相族、字体气质、布局骨架至少两维不同，且来源桶/来源资源不同，否则 FAIL 回炉。",
    parameters: Type.Object({
      c1: Type.String({ description: "候选1 的 token 草稿（色/字/距/质感 + 来源桶 + 来源资源，如：色#4F46E5系/Inter/间距4pt/极简 | 桶minimal/refero）" }),
      c2: Type.String({ description: "候选2 的 token 草稿" }),
      c3: Type.String({ description: "候选3 的 token 草稿" }),
    }),
    async execute(_toolCallId, params: { c1: string; c2: string; c3: string }, _signal, _onUpdate, _ctx) {
      return toToolResult(runDiversity({ c1: params.c1, c2: params.c2, c3: params.c3 }));
    },
  });

  // ---- design_lookup ----
  pi.registerTool({
    name: "design_lookup",
    label: "Design Lookup",
    description:
      "查询 design-mode 资源注册表（R调研源/C约束模板/E执行工具/V校验标准 × 主/次/兜底层级），按分支×环节返回资源+退化链+精确来源。命中的资源若已有快照，额外输出 evidence 的 META 真实路径（capturedAt >90 天标 stale；缺失只 warn、绝不输出不存在的路径）。分支 A1/A2/A3/B1/B2/B3/C1/C2/C3，环节 1调研/2约束/3产出/4校验。设计任务流程中需要'这一步该查什么资源'时使用。",
    parameters: Type.Object({
      branch: Type.String({ description: "场景分支：A1(APP)/A2(网页)/A3(Mac)/B1(海报)/B2(杂志插图)/B3(PPT)/C1(组件素材)/C2(动效)/C3(文档排版)" }),
      stage: Type.Number({ description: "五环节：1 调研 / 2 约束 / 3 产出 / 4 校验（0 意图澄清无资源）" }),
    }),
    async execute(_toolCallId, params: { branch: string; stage: number }, _signal, _onUpdate, _ctx) {
      return toToolResult(runLookup({ branch: params.branch, stage: params.stage }));
    },
  });

  // ---- design_tokens（环节 2：按桶取契约片段，支持 tailwind/shadcn 栈适配、品牌主色注入与 tone 语气扩展） ----
  pi.registerTool({
    name: "design_tokens",
    label: "Design Tokens",
    description:
      "按风格桶取精简 token 契约（≤120 行）：签名 + 四要素 + 变量表 + .ds-btn/.ds-card/.ds-field。支持 domain=true 输出封闭值域 JSON；支持 format=tailwind-v4|tailwind-v3|shadcn|css 直接导出主流前端栈变量（含字体/间距/圆角/阴影/focus-ring/z-* 与语义色），accent=#HEX 注入品牌主色并自动校验对比度，tone=balanced|expressive 切换克制基线或柔和表现力扩展。assets/ 不进上下文，禁止直接读 assets/tokens/*.css。",
    parameters: Type.Object({
      bucket: Type.Optional(Type.String({ description: `风格桶（domain=true 时可省）：${TOKEN_BUCKETS.join("/")}` })),
      parts: Type.Optional(
        Type.String({ description: "要取哪些组，逗号分隔：color,type,space,shape,motion,components（省略=全量）" }),
      ),
      domain: Type.Optional(Type.Boolean({ description: "为 true 时输出封闭值域（字号/圆角/时长/曲线）JSON" })),
      format: Type.Optional(Type.String({ description: "输出格式：contract（默认）| css | tailwind-v4 | tailwind-v3 | shadcn" })),
      accent: Type.Optional(Type.String({ description: "可选品牌主色（如 #10B981），自动计算 --accent-fg 与 WCAG 对比度" })),
      tone: Type.Optional(Type.String({ description: "表现力语气：balanced（默认，克制基线）| expressive（柔和低彩度阴影、微交互上浮提示与静态背景径向光晕）" })),
      semantic: Type.Optional(Type.Boolean({ description: "为 true 时追加语义色（success/warning/danger/info/focus-ring/z-*）" })),
    }),
    async execute(
      _toolCallId,
      params: { bucket?: string; parts?: string; domain?: boolean; format?: string; accent?: string; tone?: string; semantic?: boolean },
      _signal,
      _onUpdate,
      _ctx,
    ) {
      return toToolResult(
        runTokens({
          bucket: params.bucket,
          parts: params.parts,
          domain: params.domain,
          format: params.format,
          accent: params.accent,
          tone: params.tone,
          semantic: params.semantic,
        }),
      );
    },
  });

  // ---- design_kit（3.0 Vibe Coding：内置 6 套 HTML 与 App UI 套件匹配/切片） ----
  pi.registerTool({
    name: "design_kit",
    label: "Design Kit",
    description:
      "查询或匹配内置 6 套 HTML 与 App 套件（mobile-app / desktop-app / interactive-html / launch-page / editorial-reader / metrics-tracker），含空间硬比例、强制状态清单、专属反模式禁令、≤200 行黄金结构切片与预渲染桌面/移动锚点截图。Vibe Coding 优先用内置套件直出源码，不必每次外网调研。",
    parameters: Type.Object({
      id: Type.Optional(Type.String({ description: "套件 ID：mobile-app / desktop-app / interactive-html / launch-page / editorial-reader / metrics-tracker" })),
      query: Type.Optional(Type.String({ description: "需求描述关键词（如 'SaaS 工作台' / '数据监控看板'），用于自动匹配推荐套件" })),
      slice: Type.Optional(Type.Boolean({ description: "为 true 时一并输出黄金结构切片源码（默认 false，先看契约与锚点图路径）" })),
    }),
    async execute(_toolCallId, params: { id?: string; query?: string; slice?: boolean }, _signal, _onUpdate, _ctx) {
      return toToolResult(runKit({ id: params.id, query: params.query, slice: params.slice }));
    },
  });

  // ---- design_audit ----
  pi.registerTool({
    name: "design_audit",
    label: "Design Audit",
    description:
      "对目标文件/目录跑设计反模式机器检查（只读不改）：Hallmark 可机器化 slop gates（1/2/10/14/19/24/26/27/30/33/34/37/38a/39/46/47/50/51 + 40/41 对比度）+ design-mode 环节4 扫描（字重/圆角/渐变/emoji）+ kill-ai-slop 转译子集（KS-03 cozy 暖洗 / KS-04 语义彩虹 / KS-05 单色状态框 / KS-08 衬线乱入 / KS-14 AI 文案腔）+ 资产层 DR-A1 渐变冒充视觉 / DR-A2 资产引用断链。返回带 gate 号的 punch list。用于 hallmark audit 或环节4 校验。当用户说页面很丑/不好看/产物已存在要检查时，可直接调用本工具（独立入口，不需先走调研/约束流程）。",
    parameters: Type.Object({
      target: Type.String({ description: "文件或目录路径（目录会递归收集 html/css/js/tsx/vue 等）" }),
    }),
    async execute(_toolCallId, params: { target: string }, _signal, _onUpdate, ctx) {
      return toToolResult(runAudit({ target: params.target, cwd: ctx.cwd }));
    },
  });

  // ---- design_contrast ----
  pi.registerTool({
    name: "design_contrast",
    label: "Design Contrast",
    description:
      "对目标 CSS/HTML 计算 color/background 配对对比度（WCAG 2.1 为主 + APCA 近似参考），含跨文件 CSS 变量聚合与继承链配对（.card 背景 + .card h2 文字）。检出 <4.5:1 的文本对（大字/图标按 3:1 人工放宽）与 ink-on-ink（文字≈填充）。支持 hex/rgb/hsl/oklch/一层 CSS 变量。",
    parameters: Type.Object({
      target: Type.String({ description: "CSS/HTML 文件或目录路径" }),
    }),
    async execute(_toolCallId, params: { target: string }, _signal, _onUpdate, _ctx) {
      return toToolResult(runContrast({ target: params.target }));
    },
  });

  // ---- design_handoff_check（交付物一致性机械核对；HC-*）----
  // 存在理由见 tools/lib/handoff.mjs 头部：真机上出现过「文书冻结、原型继续迭代、最后仍声明交付完成」
  // → 第三方开发照着文档会写出与原型相反的实现。
  pi.registerTool({
    name: "design_handoff_check",
    label: "Design Handoff Check",
    description:
      "交付物一致性机械核对（只读不改）：支持 designs/ 或 designs/<slug> 子目录向上探测工作区根（HC-1~HC-9：引用路径、文书 vs 原型数值、对比度复算、工具归属、证据新鲜度、未定义令牌、验收自洽、实现映射表）以及 Vibe Coding 轻量契约 .design/SPEC.md（VS-1~VS-4：≤40 行与 4 小节、6 套件与桶名合法、引用磁盘路径真实存在、五态覆盖非空）。**何时跑：声明交付完成（转开发/收尾）之前；有 error 级就先修。**",
    parameters: Type.Object({
      target: Type.String({ description: "designs 或 .design 目录绝对路径（工作区根的 designs/ 或 .design/）" }),
      project: Type.Optional(Type.String({ description: "原项目/工作区目录（designs/ 默认取同级 project/；.design/ 默认取上级目录），用于解析令牌与路径可达性" })),
    }),
    async execute(_toolCallId, params: { target: string; project?: string }, _signal, _onUpdate, _ctx) {
      return toToolResult(runHandoff({ target: params.target, project: params.project }));
    },
  });

  // ---- hallmark_study_fetch ----
  pi.registerTool({
    name: "hallmark_study_fetch",
    label: "Hallmark Study Fetch",
    description:
      "抓取指定 URL 的 HTML/CSS，提取设计 DNA 草稿（字体家族、:root 色值、间距档位、HTML 结构信号）。只做抓取+提取；DNA 的结构化判定、诊断报告与 design.md 产出由模型按 skill 本地 references/study.md 完成。auth-walled/JS SPA/抓取失败会提示改传截图。",
    parameters: Type.Object({
      url: Type.String({ description: "要研究的页面 URL（http/https）" }),
    }),
    async execute(_toolCallId, params: { url: string }, signal, _onUpdate, _ctx) {
      return toToolResult(await runStudy({ url: params.url, signal }));
    },
  });

  // ---- /design-router 命令 ----
  pi.registerCommand("design-router", {
    description: "design-router 状态/重载：/design-router status | reload",
    handler: async (args, ctx) => {
      const cmd = (args || "").trim().toLowerCase();
      if (cmd === "reload") {
        try {
          await execFileAsync("node", [join(baseDir, "scripts/build-registry.mjs")], { timeout: 15000 });
          ctx.ui.notify("registry.json 已重新生成", "info");
        } catch (e) {
          ctx.ui.notify(`重新生成失败：${(e as Error).message}`, "error");
        }
        return;
      }
      // status（默认）
      ctx.ui.notify(statusSummary().join("\n"), "info");
    },
  });
}
