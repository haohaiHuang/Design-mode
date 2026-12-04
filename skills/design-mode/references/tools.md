# 工具与数据源（Design-mode 3.0）

## 确定性工具（Extension 工具 × 跨平台零依赖 CLI 同源）

> 无 extension 时（Claude Code / Antigravity / Codex 等），直接用仓库或安装目录自带的零依赖 CLI：`node tools/<cmd>.mjs`（不需 npm install）。

| Extension 工具 | 跨平台 CLI | 用途 | 适用阶段 |
|---|---|---|---|
| `design_kit` | `node tools/kit.mjs [<id>] [--query <词>] [--slice]` | **3.0 Vibe Coding 首选**：匹配/读取内置 6 套前端产品 UI 套件 + 黄金切片 + 预渲染锚点图 | 选型/落码 |
| `design_tokens` | `node tools/tokens.mjs <bucket> [--format tailwind-v4\|tailwind-v3\|shadcn\|css] [--accent #HEX] [--tone balanced\|expressive] [--semantic] \| --domain` | 取单桶契约、导出主流栈变量（含品牌主色注入、自动对比度与表现力语气扩展）、或输出封闭值域 JSON | 约束/落码 |
| `design_route` | `node tools/route.mjs <特征>` | 需求特征 → 命中内置产品套件 + 推荐风格桶组合 + 桶健康度 | 调研/定位 |
| `design_research` | `node tools/research.mjs <branch> <query>` | 外网调研退化链（本地台账 → refero → web 搜索），仅在内置套件未命中或需外站参考时用 | 调研补充 |
| `design_lookup` | `node tools/lookup.mjs <branch> <stage>` | 资源三维索引查询（角色 × 形态 × 层级），输出桶与质量等级 | 按需查源 |
| `design_diversity` | `node tools/diversity.mjs <c1> <c2> <c3>` | 3 候选差异度校验（≥2 桶且来源资源两两不同；`dataviz` 不计入桶数） | 调研收尾 |
| `design_audit` | `node tools/audit.mjs <目标>` | 反模式扫描（Hallmark gates + 动效 EM-* + kill-ai-slop KS-* + a11y DR-A*） | 校验 |
| `design_contrast` | `node tools/contrast.mjs <目标>` | WCAG 2.1 + APCA 对比度校验（含继承链与 CSS 变量） | 校验 |
| `design_handoff_check` | `node tools/handoff.mjs <designs 或 .design>` | 交付物与契约一致性核对（HC-1~HC-9 / `.design/SPEC.md` VS-1~VS-4） | 转开发/收尾 |
| `design_quality` | `node tools/quality.mjs report\|query ...` | 参考来源客观质量信号记账 | 收尾 |
| `hallmark_study_fetch` | `node tools/study.mjs <url>` | URL → DNA 初筛草稿（字体/色值/间距/结构信号） | 参考萃取 |
| —（CLI 专属） | `node tools/check.mjs <目标>` | 值域越界硬门禁（字号/圆角/时长与曲线），退出码 1 即 FAIL | 校验 |
| —（CLI 专属） | `node extensions/design-router/scripts/design-render.mjs <file\|http://localhost:PORT> --size desktop,tablet,mobile --json` | 真浏览器渲染核对（RND-1..10：溢出/注释自毁/令牌断链/CJK 回退/计算样式值域/截图） | 渲染核对 |

**验证升级**：`dembrandt <url> --design-md --save-output`（真浏览器渲染，产精确计算值 + 规范 DESIGN.md）—— `hallmark_study_fetch` 快验不够时用。

## 数据源

- **内置 6 套 HTML 与 App 套件**：`assets/kits/<id>/`（`mobile-app` / `desktop-app` / `interactive-html` / `launch-page` / `editorial-reader` / `metrics-tracker`），含 `kit.json`、`slice.html` 与 `anchor.{desktop,mobile}.png`
- **桶契约**：`assets/tokens/<bucket>.css`（5 份：4 桶 + dataviz 配色层）+ `assets/signature.json`；字号/圆角/时长/曲线由 `tools/lib/value-domain.mjs` 推导
- **资源三维索引**：`references/registry.md`（生成物 `tools/data/registry.json`，**禁止手改**）
- **上游基线**：`MIRROR.md`

## 依赖分层

① **判断**（本 skill）随技能树走；② **执行能力**（浏览器 / 视觉直读 / token 萃取）缺失时不得声称「渲染核对通过」，只能标「未核对」；③ **跨平台退化**：无 extension 时直接跑 `node tools/*.mjs`。**引用能力，不引用宿主机专属路径。**
