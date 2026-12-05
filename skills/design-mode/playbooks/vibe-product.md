# vibe-product — Vibe Coding 前端产品设计（3.2 主路径）

**何时**：存在前端源码工程且用户意图是“直接做/改产品”（涵盖从零新建 HTML / CSS / React / Next.js / Vue / Tailwind 网页或客户端 App，以及**既有页面的视觉/组件改版**）。
**落点**：直接写入或修改项目源码（`src/` / `app/` / `index.html` 等），并在工作区根生成轻量契约 `.design/SPEC.md`（≤40 行，替代漫长前置审批）。**仅当**用户显式要求「不动源码、只出评审原型」或无前端源码工程时 → 切 `fix-existing.md` / `component-tweak.md` / `greenfield-page.md`（落 `designs/<slug>/`）。

## 步骤

1. **工程嗅探（只读，≤30 秒）**：读 `package.json`、样式入口（Tailwind `@theme` / `tailwind.config` / 全局 CSS）和 1–2 个已有组件（改版场景先看既有 token 与 sibling 组件）。**已有组件库/设计体系时直接对齐复用，绝不另起 `.ds-*` 类名。**
2. **产品结构快速对齐（≤30 秒）**：写源码前先收口 3 项产品级要素；上下文已明确时直接推断并写出，信息缺失时**一次合并追问（只问业务与流程，不问字体/圆角/风格术语）**：
   - ① **核心视图清单与跳转流**：主视图 + 详情抽屉/弹窗 + 表单/新建页（怎么进、做完怎么回）；
   - ② **首屏唯一主动作（Primary Action）**：用户进页面最该点哪一个核心按钮（独占 `--accent`）；
   - ③ **必须覆盖的业务状态面**：`populated` / `loading` / `empty` / `error` / `focus-visible` 各自对应的业务文案与重试/兜底动作。
3. **命中内置套件（零外网调研）**：调 `design_kit --query "<需求>"`（或 CLI `node tools/kit.mjs --query "<需求>"`）命中 6 套之一（`mobile-app` / `desktop-app` / `interactive-html` / `launch-page` / `editorial-reader` / `metrics-tracker`），再带 `--slice` 取可交互黄金结构切片 + 查看预渲染 `anchor.desktop.png` / `anchor.mobile.png` 确认首屏视觉锚点与 SVG 图标比例。仅当需求明确点名外站参考或完全未命中时，才走 `design_research`。
4. **编译栈原生 Token + 落盘 `.design/SPEC.md`**：调 `design_tokens <bucket> --format tailwind-v4|tailwind-v3|shadcn|css`（有品牌色时加 `--accent #HEX` 自动算对比度；需语义色加 `--semantic`），直接落进项目样式文件。禁止手写封闭值域外字号/圆角/时长（`node tools/tokens.mjs --domain` 可查全集）。同步按下方模板写入工作区根 `.design/SPEC.md`（≤40 行）。
5. **直接编码 + 真实感与五态强制清单**：
   - 严格沿用命中套件的空间比例与反模式禁令（见 `kit.json`）。
   - **反假数据**：禁止 `Lorem ipsum`、`Test User`、`Acme Corp`、`Item 1`；用符合业务语境的长短参差数据（含长标题截断 `min-width: 0` + 数字 `tabular-nums`）。
   - **五态必齐**：数据容器/表单一次写全 `populated` / `loading`（匹配高度骨架）/ `empty`（原因 + CTA）/ `error`（保留现场 + 重试）/ `focus-visible`。
6. **实时校验与多轮微调**：
   - 跑代码扫描：`design_audit` + `design_contrast` + `node tools/check.mjs <目标目录>`（值域 0 越界、🔴 error 必须清零）。
   - 跑真实渲染：`design-render <file|http://localhost:PORT> --size desktop,tablet,mobile --json`（`RND-1..11` 全过、0 横向溢出、计算样式值域 0 越界、移动端无数字截断与短按钮折行；命令与参数见 `tools.md`）。原生 `<script type="module">` 应用应在 `index.html` 预置首屏初始 `populated` 骨架/数据，或走本地 HTTP 服务跑 `design-render`。无浏览器时如实标「未渲染核对」。
   - 视觉核对与止损：对照套件 `anchor.*.png` 做无打分 4 维审视（方向保真 / 信息密度 / AI 味残留 / 克制度）。**单轮内「机器/评审报错 → 模型自修」最多 2 轮**（第 3 轮前停下问用户，铁律 13）；**用户主动发起的多轮口语化审美/需求微调不受 2 轮限制**，模糊反馈按 `ui-quickfix.md` 速查表直译为工程参数。

## `.design/SPEC.md` 标准模板（≤40 行）

```markdown
# .design/SPEC.md — <产品/页面名称>

## 1. 产品核心流与视图清单
- **主视图**：`<路由/页面文件>` · 首屏唯一主动作：`<Primary Action>`（独占 `--accent`）
- **二级视图**：`<详情抽屉 / 弹窗 / 表单页>`（触发入口 → 提交/关闭后返回主视图）
- **核心流**：`<入口> → <核心操作> → <反馈与落点>`

## 2. 选用套件与桶皮肤
- **套件**：`<mobile-app | desktop-app | interactive-html | launch-page | editorial-reader | metrics-tracker>`
- **桶皮肤**：`<minimal | darktech | editorial | warmpaper>`（可选 `+ dataviz` · `--accent: #HEX`）
- **方向约束**：`<1 句气质锁 + 保留的关键比例/禁令>`

## 3. 样式 / Token 落盘路径
- **Token 文件**：`<如 src/styles/tokens.css 或 app/globals.css>`（`design_tokens` 格式：`<tailwind-v4|tailwind-v3|shadcn|css>`）
- **复用/新增组件**：`<既有 sibling 路径或新建组件路径>`

## 4. 关键交互与五态覆盖位置
- **populated / empty / error**：`<文件:组件/区域>`（empty 含原因+CTA；error 保留现场+重试）
- **loading / focus-visible**：`<骨架文件:区域>` / `<全局或组件 :focus-visible 规则位置>`
```

## 读

`tools.md` · `ui-quickfix.md`（多轮微调口语映射）· `design-qa-checklist.md` · `verdict-tiers.md`（按需）。不整读 `workflow.md` / `slop-test.md` / `study.md`。

## 不做

不先开三轮确认会才写代码；不向用户追问字体/圆角等设计术语；不把产品工作台写成营销居中 Hero；不发明值域外的字号/圆角/曲线；不给自己打分。
