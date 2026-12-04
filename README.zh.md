# Design-mode 3.0

[English](./README.md) | **中文**

面向 **Vibe Coding 前端产品设计** 的确定性设计技能与零依赖工程工具链。

在 **3.0** 中，Design-mode 从偏重「先开几轮审批会 + 外网找参考 + 写独立静态原型」的工作室流程，升级为 **Vibe Coding 前端设计工程护栏**：内置 6 套产品级 UI 套件、主流栈 Token 编译器（Tailwind v4/v3、shadcn）、真实感与五态完整性约束，以及直连开发服务器的浏览器视觉门禁（`design-render`）。

## 3.0 核心升级

- **新增 Vibe Coding 主路径（`playbooks/vibe-product.md`）**：先嗅探当前工程栈（`package.json` / Tailwind / 已有组件）→ 秒级命中内置 6 大产品套件之一 → 导出栈原生 Token → 直接写项目源码（配工作区内 <40 行的 `.design/SPEC.md` 锁契约）→ 跑代码审计与真实浏览器核对。不再强制先问 3 轮或先做外网爬虫。
- **内置 6 套 HTML 与 App 套件（`skills/design-mode/assets/kits/`）**：每套包含 `kit.json` 空间硬比例与反模式禁令、`≤200` 行黄金结构切片 `slice.html`、以及经真实 Chromium 预先验证的桌面（`1440×900`）与移动（`375×812`）锚点截图（0 溢出 / 0 对比度错误 / 0 值域越界）：
  - `mobile-app`（移动端 App / H5 客户端）
  - `desktop-app`（桌面 / Mac 客户端应用）
  - `interactive-html`（单页 HTML 工具 / AI 微应用）
  - `launch-page`（产品官网 / 作品集 / 落地页 HTML）
  - `editorial-reader`（长文 / 博客 / 文档与 HTML 报告）
  - `metrics-tracker`（数据统计 / 追踪面板）
- **栈原生 Token 适配与品牌主色自动对色**：`design_tokens`（`tools/tokens.mjs`）支持 `--format tailwind-v4|tailwind-v3|shadcn|css`，自动补全产品语义变量（`--success` / `--warning` / `--danger` / `--info` / `--focus-ring` / `--z-*`），支持 `--accent #HEX` 注入并自动推算符合 WCAG 对比度的 `--accent-fg`。
- **全平台开箱即用**：`install-design-router.sh --all-platforms` 会连同零依赖 `tools/` 一并同步，Claude Code、Codex、Antigravity、Trae 与 pi 都能直接运行 `node tools/kit.mjs`、`audit.mjs`、`check.mjs`、`tokens.mjs`。
- **一致性修复**：彻底清除了 `agents/design-critic.md` 与 `workflow.md` 中残留的 `Score /10` 评分提示（严格落实铁律 14 禁打分）；修复 `design_diversity` 跨桶判定与 `dataviz` 误计入桶数的 bug；补齐 pi 工具层 `design_tokens` 的 `domain` 等参数并修正断链引用。

## 守则

1. **不重头返工**：已有项目源码或原型时，对齐现有体系接续改造，不从零重跑。
2. **封闭值域硬约束**：字号、圆角、时长、曲线统一由 `tools/lib/value-domain.mjs` 推导（`node tools/tokens.mjs --domain`），越界即被 `tools/check.mjs` 拦截。
3. **区分直出源码与静态原型**：Vibe Coding 开发产品走 `vibe-product.md`；要求不动源码只出静态原型走 `fix-existing.md` / `component-tweak.md`；纯评审走 `audit-only.md`。
4. **单轮止损 ≤ 2 轮**：同一产物最多「检查 → 修复」2 轮，第 3 轮前必须停下来交由用户拍板。
5. **禁止自评分**：只输出具体缺陷与依据的 gate 编号，绝不打 `X/10` 分数。

## 八条路径

| 你的需求 | 走的路 | 产物落点 |
| --- | --- | --- |
| Vibe Coding 做前端产品（工作台/看板/后台/设置/文档/首页） | `vibe-product` | 项目 `src/` + `.design/SPEC.md` |
| 「这页很丑 / 很怪」「帮我审计设计」 | `audit-only` | 仅回复报告（0 文件改动） |
| 按明确意见改既有页面（不出源码，只出原型） | `fix-existing` | `designs/<slug>/` |
| 单按钮 / 单卡片 / 改个色（原型） | `component-tweak` | `designs/<slug>/` |
| 一次性媒介交付（海报 / PPT / 杂志） | `deliverable` | `designs/<slug>/` |
| 只萃取参考网站或截图风格 | `reference-study` | `designs/studies/<slug>-dna.md` |
| 从零做独立静态原型（兜底） | `greenfield-page` | `designs/<slug>/` |
| 转开发前核对文书与原型一致性 | `handoff` | `designs/DECISION.md` |

## 11 个工具（Extension × 零依赖 CLI 同源）

| 工具 / CLI | 作用 |
| --- | --- |
| `design_kit` / `node tools/kit.mjs` | 匹配或读取内置 6 套产品 UI 套件、黄金切片与预渲染锚点图 |
| `design_tokens` / `node tools/tokens.mjs` | 取桶契约、导出 `tailwind-v4`/`tailwind-v3`/`shadcn`/`css`、品牌色注入、输出 `--domain` JSON |
| `design_route` / `node tools/route.mjs` | 需求特征 → 命中内置套件 + 风格桶组合 + 本地快照 |
| `design_research` / `node tools/research.mjs` | 外网补充调研退化链（本地台账 → refero → web 搜索） |
| `design_lookup` / `node tools/lookup.mjs` | 资源三维索引查询（`branch × stage`） |
| `design_diversity` / `node tools/diversity.mjs` | 校验 3 候选是否来自 ≥2 个不同桶（`dataviz` 不计入）且来源资源互异 |
| `design_quality` / `node tools/quality.mjs` | 记录/查询参考源客观质量信号 |
| `design_audit` / `node tools/audit.mjs` | 主扫描器（Hallmark gates + 动效 `EM-*` + `KS-*` + a11y `DR-A*` + 对比度） |
| `design_contrast` / `node tools/contrast.mjs` | WCAG 2.1 + APCA 对比度校验 |
| `design_handoff_check` / `node tools/handoff.mjs` | 交付一致性机械核对（`HC-1..HC-9`） |
| `hallmark_study_fetch` / `node tools/study.mjs` | URL → 初筛 DNA 提取 |
| `node tools/check.mjs <文件\|目录>` | 值域越界硬门禁（字号 / 圆角 / 时长与曲线） |
| `node extensions/design-router/scripts/design-render.mjs <文件\|URL>` | 真浏览器渲染核对（`RND-1..9`：逐元素溢出 / 注释自毁 / 令牌断链 / CJK 回退 / 截图） |

## 安装

```bash
./install-design-router.sh                   # 装到 pi（extension + tools + skill）
./install-design-router.sh --all-platforms   # 连同零依赖 tools/ 分发到全部已登记平台
./install-design-router.sh --with-hallmark   # 可选：安装第三方 hallmark 素材库
```

## 验证

```bash
node extensions/design-router/checks/run-tests.mjs
```

修改 `skills/design-mode/` 下任一文件后，重跑 `node extensions/design-router/scripts/build-registry.mjs` 更新 `tools/data/manifest.json` 指纹。
