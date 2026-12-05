# V3-CONTEXT — Design-mode 3.0 升级决策与新会话上下文

> 创建时间：2026-12-03 · 基线提交：`bc73abe`（`v1.3.1`）→ 工作区当前未提交改动即 **Design-mode 3.0**（`extensionVersion: "3.0.0"`）。
> 目的：让在 `/Users/huanghaohai/Desktop/Design-mode` 新开的会话直接继承本次全部诊断、取舍理由、改动清单与下一步待办，无需重新梳理上下文。

---

## 1. 起因与 v1.3.1 审计算出的核心问题

在对 `v1.3.1` 全仓源码、测试、playbook 与工具层逐行检查后，定位到以下问题并在 3.0 中一并修复：

1. **铁律 14（禁打分）与 Critic Prompt 自相矛盾**
   - `invariants.md`、`README` 与 `workflow.md:262` 明文禁止模型打分，但 `workflow.md:272-274` 模板仍写着 `Score /10` / `给 10 分制`，`agents/design-critic.md` 也强制输出 `Score: X/10`，且写死了 `model: GLM/glm-5.3-flash` 与 pi 专有工具名。
   - **已修**：移除所有评分要求，改为四维缺陷清单 + Top 3 差距；去除写死的模型与宿主工具列表。
2. **`runDiversity` 跨桶判定与 `dataviz` 计数 bug（`tools/core.mjs`）**
   - 文档要求「3 候选来自 `≥2` 个不同桶，来源资源两两不同，且 `dataviz` 不算桶」，但旧实现只抽桶名（把 `dataviz` 也算进去）并对三对两两强迫桶名不同，相当于强迫必须凑齐 3 个不同桶。
   - **已修**：在 `tools/core.mjs` 拆开 `bucket`（仅 `minimal|editorial|darktech|warmpaper`）与 `resource`，校验资源两两不同且总桶数 `≥2`。
3. **工具接口漂移与死变量**
   - `extensions/design-router/index.ts` 的 `design_tokens` 描述写了 `--domain`，但 schema 没暴露 `domain` 参数；`tools/core.mjs` 中 `runAudit` 算了 `ignoreNote` 却未拼回返回文本；`statusSummary` 工具数与检查器列表滞后。
   - **已修**：已全部补齐与对齐。
4. **幽灵引用、重复编号与本机路径残留**
   - `links.test.mjs` 只检查 `](*.md)`，漏掉了纯文本里的 `docs/design-assets/SPEC.md`、`inject-map.md`、`SKILL.md 问询协议`、缺失的 `design-qa-checklist.md`、`workflow.md` 重复 `4b.` 编号以及 `~/Desktop/DSH/...` 等本机路径。
   - **已修**：已补齐 `references/design-qa-checklist.md` 并清理所有断链与宿主机路径泄漏。
5. **非 pi 平台拿不到零依赖 CLI 工具 + `findAssetsDir()` 顺序倒挂**
   - `install-design-router.sh --all-platforms` 原先只分发 `skills/design-mode/` 不带 `tools/`；`findAssetsDir()` 先查 `~/.agents/` 再查仓库自身，导致本地开发时误读本机旧安装目录。
   - **已修**：`findAssetsDir()` 改为仓库相对路径优先；`install-design-router.sh` 会一并分发零依赖 `tools/`。

---

## 2. 产品定位演进与「6 套套件」二次转向决策

### 2.1 从静态原型审批流 → Vibe Coding 设计工程护栏
- 原有 7 条路重「先问询 + 外网调研 + `designs/<slug>/` 静态 HTML 沙盒」，适合外包设计评审，但会卡住 Vibe Coding 的 **Prompt → 源码 → 浏览器实时预览** 节奏。
- 新增第 8 条主路径 **`skills/design-mode/playbooks/vibe-product.md`**：嗅探工程栈 → 秒级命中内置套件 → 编译栈原生 Token（Tailwind v4/v3 / shadcn / CSS）→ 直接写入源码并锁定轻量 `.design/SPEC.md` → `audit` + `check` + `design-render` 闭环。
- 去掉 `SKILL.md` 中的 `disable-model-invocation: true`，让渐进披露在跨平台下都能正常触发，同时把 `SKILL.md` 严控在 **942 字符以内**（满足 `EN-2 ≤ 1000`）。

### 2.2 为什么把初版 6 套重构为「HTML + App」方向
- 最初设计的 6 套是 `workbench / dashboard / data-crud / settings-flow / docs-reader / launch-page`。
- **用户明确反馈**：这批名称与场景偏企业后台/管理台，而用户个人实际高频开发的是 **HTML 页面与客户端 App（移动端 / 桌面端）**。
- **最终拍板的 6 套（已全部替换为该版本并完成预渲染截图）**：
  1. `mobile-app`（`minimal`）：移动端 App / H5 客户端（430px 框、44px+ 触控热区、胶囊筛选、底部 Tab Bar）
  2. `desktop-app`（`darktech`）：桌面 / Mac 客户端应用（窗口标题栏、236px 侧栏、主列表、300px 属性检查器）
  3. `interactive-html`（`minimal`）：单页 HTML 工具 / AI 微应用（零侧栏聚焦双栏：参数输入 + 实时计算输出/代码复制）
  4. `launch-page`（`editorial`）：产品官网 / 作品集 / 落地页（≤25 词首屏 + 实测对比标本）
  5. `editorial-reader`（`warmpaper`）：长文 / 博客 / 文档与 HTML 报告（62ch 暖纸衬线版心 + Callout + 代码块 + TOC）
  6. `metrics-tracker`（`dataviz`）：数据统计 / 追踪面板（时间筛选 + 克制 KPI + 比例柱图 + `tabular-nums` 明细表）

---

## 3. 关键文件改动索引

- **技能入口与规则**：`skills/design-mode/SKILL.md`、`playbooks/vibe-product.md`、`references/design-qa-checklist.md`、`references/tools.md`、`references/workflow.md`、`references/ui-quickfix.md`、`references/brand-mark.md`、`MIRROR.md`、`agents/design-critic.md`
- **内置套件资产**：`skills/design-mode/assets/kits/{mobile-app,desktop-app,interactive-html,launch-page,editorial-reader,metrics-tracker}/{kit.json,slice.html,anchor.desktop.png,anchor.mobile.png,render.json}`
- **工具与适配层**：`tools/lib/kits.mjs`、`tools/kit.mjs`、`tools/lib/design-tokens.mjs`、`tools/tokens.mjs`、`tools/core.mjs`、`extensions/design-router/index.ts`、`extensions/design-router/scripts/design-render.mjs`、`extensions/design-router/scripts/build-registry.mjs`
- **测试与数据**：`extensions/design-router/checks/kits.test.mjs`、`tool-smoke.test.mjs`、`routing.test.mjs`、`fixtures/routing-cases.json`、`tools/data/manifest.json`
- **文档与安装**：`README.md`、`README.zh.md`、`install-design-router.sh`、`docs/adr/0003-v3-vibe-coding-and-html-app-kits.md`

---

## 4. 当前验证基线与新会话待办

### 已实测通过（2026-12-03）
- `node extensions/design-router/scripts/build-registry.mjs`：正常生成 `registry.json`（110 条资源，9 分支路由）与 `manifest.json`（`extensionVersion: "3.0.0"`）。
- `node extensions/design-router/checks/run-tests.mjs`：**26/26 个测试文件通过，共 1005 条断言**。
- 6 套套件 `slice.html` 均已通过 `tools/check.mjs`（0 越界）、`tools/audit.mjs`（0 error / 0 warn）、`tools/contrast.mjs`（0 error）与真实 Chromium `design-render.mjs`（`RND-1..9` 全绿）。

### 新会话建议的下一步
1. **核对 diff 并安装到本地各平台**：
   - `git status` / `git diff` 审阅改动
   - `./install-design-router.sh --all-platforms` 同步本机技能与零依赖 `tools/`
2. **提交并打 `v3.0.0` tag**：提交到 GitHub `haohaiHuang/Design-mode`。
3. **可选演进方向（3.1 backlog）**：
   - 将 `workflow.md`（45KB）按环节拆成独立小文件，进一步压低按需阅读时的上下文消耗；
   - 把 `design-render.mjs` 对真实本地 React/Next/Vue dev server 的计算样式检查扩展出「计算后值域抽检」（对 DOM 渲染后的 `fontSize` / `borderRadius` 做 `value-domain` 校验，覆盖 Tailwind utility class）。

---

## 5. Design-mode 3.1 第三步（收官）完成记录（2026-12-03）

### 已落地改造
1. **6 套黄金切片升级为离线可交互产品切片（均严格 ≤ 200 行，零外部依赖）**：
   - `mobile-app`（165 行）：顶部分段胶囊筛选联动列表与计数、内联快速新建表单 + 空态 CTA、底部 Tab Bar（`今日 / 周统计 / 我的`）多视图切换与内联 SVG 图标。
   - `desktop-app`（156 行）：左侧收藏夹导航与音频列表点击选中、右侧检查器实时刷新文件名/波形 SVG/采样率/LUFS/dBTP 与导出提示。
   - `interactive-html`（159 行）：拾色器与 Hex 输入/预设胶囊实时计算 WCAG 对比度、AA 状态标签、自动切换 `--accent-fg`、更新 `:root` 代码并支持「复制 CSS」即时反馈。
   - `launch-page`（164 行）：首屏右侧升级为双状态 SVG 结构标本（`已约束` vs `无约束` 实时切换 + 指标条），保留单一 Primary Action 独占 `--accent`、无梯度渐变（`DR-A1`）。
   - `editorial-reader`（117 行）：左章节树与右 TOC 锚点点击高亮同步、Info/Warning 双语义提示框、代码块一键「复制」即时反馈。
   - `metrics-tracker`（144 行）：`24 小时` / `近 7 天` 实时切换 KPI、严格等比柱状图与明细表；柱条支持 hover/focus 准确读数提示与右对齐 `tabular-nums`。
2. **真实 Chromium 锚点重绘与门禁全绿**：
   - `design-render.mjs --selftest` 通过（89 条自检断言）。
   - 6 套 `slice.html` 均已通过 `tools/check.mjs`（0 越界）、`tools/audit.mjs`（0 error / 0 warn）、`tools/contrast.mjs`（0 error），并以真实 Chrome 重绘更新 `anchor.desktop.png`、`anchor.mobile.png` 与 `render.json`，同时验证 `tablet`（1024×768）视口 0 溢出、0 `RND-10` 越界。
3. **测试与文档对齐**：
   - `skills/design-mode/playbooks/vibe-product.md` 同步更新视觉锚点与 `RND-1..10`（含 `tablet` 1024px）核对指引。
   - `extensions/design-router/checks/kits.test.mjs` 新增内联 JS 语法/离线无 CDN/SVG/反假数据、`render.json` 与 `anchor.{desktop,mobile}.png` 完整性断言（单文件 146 断言）。
   - `/tmp/` 临时工程完成 PM 端到端全链路实跑（`kit.mjs` → `tokens.mjs` → `.design/SPEC.md` + `page.html` → `handoff.mjs` `VS-1..4` → `check.mjs` → `audit.mjs` → `design-render.mjs --size desktop,tablet,mobile` 全绿后已清理）。
   - `build-registry.mjs` 刷新 `registry.json` / `manifest.json`（110 条资源，9 个分支路由）；`run-tests.mjs` **26/26 个文件通过，共 1118 断言**。

---

## 6. Design-mode 3.2 加固记录（2026-12-05）

### 已落地改造
1. **P0 · 五处工具误报与盲区修复（`tools/lib/*`）**：
   - `contrast.mjs`：`collectAllVars` 跨全量文件聚合 CSS 变量（`:root`/`html`/`body` + `@theme`），消除拆分 `tokens.css` + `main.css` 时的 `contrast-unverifiable` 误报并真检出跨文件对比度违规；
   - `layout.mjs` & `cheat.mjs`：项目级 CSS 汇总判定 `gate 51` / `gate 34` / `CS-3` / `CS-7`，消除孤立扫描 `.js` 模板字符串或 JS 解构引发的误报；
   - `layout.mjs` `gate 56`：统计 Hero 叙事词数前剥离 `<form>`/`<button>`/`<select>`/`<nav>`/`<label>` 等交互控件文本；
   - `value-check.mjs`：豁免 `@media (prefers-reduced-motion: reduce)` 块内声明与 `ms <= 0.1` 减动效复位（如 `0.01ms !important`）；
   - `handoff.mjs`：传入 `designs/<slug>` 子目录时向上探测包含 `designs/` 的工程根目录，避免路径重复拼接。
2. **P1 · 移动端视觉门禁 `RND-11` 与规则同步**：
   - `design-render.mjs` 新增 `RND-11`（KPI/数字节点 `ellipsis` 截断、顶栏短按钮折行、`file://` `<script type="module">` 空壳提示）并更新 `docs/SPEC.md` §6.3；
   - 同步更新 `design-qa-checklist.md`（375px 自查条）、`vibe-product.md`（ESM 首屏静态骨架/HTTP 服务要求）、`fix-existing.md` / `component-tweak.md` / `tools.md`（只读模式下禁将 `--out` 指向工作区根 `.design-evidence/`）。
3. **P2 · 上下文试错优化 & 原生 `--json`**：
   - `tools.md` 补全全部 CLI 精确 Flags 与 `--json` 支持，明文禁止读取 `tools/*.mjs` 或 `extensions/` 源码试错用法；
   - `tools/cli.mjs` 为 `audit.mjs`、`check.mjs`、`contrast.mjs`、`handoff.mjs` 统一原生支持 `--json`（输出 `{ tool, code, findings, text }`）。
4. **版本、文档与盲测收口**：
   - `build-registry.mjs` 升级 `extensionVersion: "3.2.0"`，同步更新 `README.md`、`README.zh.md`、`extensions/design-router/README.md`、`SKILL.md`、`MIRROR.md`；
   - 全量单测 **26/26 文件、1161 断言**全绿，Chrome 真机 `--selftest` **89/89** 通过，3 路独立盲测会话（Vibe Coding + ESM / 只读 `designs/<slug>` 原型 / 独立审计官）全 PASS。
