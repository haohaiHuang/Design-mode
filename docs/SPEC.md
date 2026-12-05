# SPEC — 设计资产化改造（design-assets）

> 状态：草案 v0.1（2026-11-04）· 待用户拍板「未定项」后转执行
> 上游判断：与 oil-ui 对比得出的三个缺口——缺可执行视觉资产 / 重复加载指令烧 Token / 跨项目一致性无沉淀。
> 本文只定义**做什么、做到什么算完成**；任务拆解与测试清单见 [PLAN.md](./PLAN.md)。

---

## 1. 问题与证据

| # | 缺口 | 证据（本仓可查） | 现状机制 |
| --- | --- | --- | --- |
| P1 | 无可执行视觉资产 | `skills/design-mode/` 下只有 5 个 md，无一份 token / 组件 / 模板 | 环节 2 现场从候选推导色板字阶（workflow.md:165） |
| P2 | 重复加载同一份指令 | 环节 2 常驻读外部 kami 规范（1280 行）+ hallmark theme/genre；环节 3 再读执行技能 SKILL.md | 加载预算铁律 10 只能限流，不能消除 |
| P3 | 一致性无沉淀 | `designs/DECISION.md` 只落在单项目（workflow.md:337）；跨项目零积累 | 铁律 8 结构性反一致性（跨桶差异），无收回机制 |
| P4 | 结构缺陷（顺手修） | 环节 2「Kami 打底（所有场景常驻）」、环节 4「三查 R≥G>B」无分支限定（workflow.md:164,264） | 暖色判定当通用验收尺，冷色桶被自己的尺子判负面 |
| P5 | 机器可判的事靠人看图 | 1c 渲染核对 7 条坑位（workflow.md:250-263）全是可判定项，却要"读规则 + 开浏览器 + 看截图" | 截图 token 成本比文字高一个量级；critic 测不出注释自毁 |

---

## 2. 目标（每阶段一条可验证结果）

| 阶段 | 结果 | 机器可验的判据 |
| --- | --- | --- |
| **A 契约层** | 8 个桶各有一份 `tokens/<bucket>.css` + `signature.json`；环节 2 的常驻输入从"外部规范"换成"一段契约" | 同一桶两次任务的色板/字阶/间距全部命中同一份 CSS；`design_tokens <bucket>` 单次输出 ≤120 行 |
| **B 判定层** | 一条命令覆盖 1c 全部可判坑位，出 PASS/BLOCK | 3 个真实产物上工具结论与人工核对一致；合法写法 0 误报 |
| **C 证据层** | 优质资源带「萃取 tokens + 截图 + 元数据」快照，候选展示零成本 | 环节 1 展示候选 0 次浏览器启动；`design_lookup` 输出的 evidence 路径 100% 存在 |

三阶段合起来的效果：环节 1 外部读取降为 1 次查表；环节 2 从"读规范 + 推导"变成"读契约 + 填 3 空"；环节 4 渲染核对从"人看图"变成"机器判 + 人只看气质"。**一致性是副产品，不是第四个目标。**

---

## 3. 非目标（明确不做）

- **不自研执行引擎**：海报/PPT/图像生成的产出能力（gpt-image-2 / guizang-ppt / zine）继续外部调用——它们每次都不同，属"变动即调用"。
- **不重抄 kami**：只引用它的数值作为 warmpaper 桶的一个来源，不复制它的 1280 行文档。
- **不扩 registry**：不加新资源。C 阶段只对已有 103 条里 quality≥良 的做快照。
- **不做组件库工程**：不出 npm 包、不引构建链、不做 CDN。资产是**可复制粘贴的 CSS 片段**。
- **不改 6 平台分发机制**：assets 随 skill 目录走，`install.sh` 不变。

---

## 4. 总原则

1. **重复即资产，变动即调用**。每次任务都要重新获得的东西 → 压成资产；每次都不同的 → 留给外部能力。
2. **机器判定优先于文字规则**。能写成 gate 的，不写成段落；能一条命令出的，不写"请注意检查"。
3. **跳过必须显式**。环境缺失（无 Chrome / 无网络）时输出 `SKIP: <原因>`，禁止静默通过。
4. **双端同源**。pi extension（`.ts`）与 DSH 插件（`.mjs`）的新逻辑写成一份零依赖 `.mjs` 核心，两侧只做薄壳；可测逻辑放集合根 `tools/lib/`（ADR-0001），`index.*` 只装配。
5. **零依赖**。全仓不引 npm 包。浏览器能力用 Node ≥22 内置 `WebSocket` 直连 CDP（本机已验证 `typeof WebSocket === "function"`）。
6. **资产不入上下文**。`assets/` 下的 CSS/JSON 默认不读；要读必须通过 `design_tokens` 工具取片段。`assets/` 不计入加载预算铁律 10。

---

## 5. 目录布局

```
skills/design-mode/
  assets/                        ← 新增：可执行视觉资产（不进上下文）
    tokens/{minimal,darktech,editorial,bold,warmpaper,liquid,dataviz,retro}.css
    signature.json               8 桶 × 4 不变量 + 来源
    evidence/<slug>/tokens.json  萃取证据（文本，入库）
    evidence/<slug>/META.json    来源/时间/质量/完整性（文本，入库）
~/.dsh/design-evidence/<slug>/*.png   截图（本地，gitignore；DSH_DESIGN_EVIDENCE 可覆盖）
extensions/design-router/
  tools/lib/tokens.mjs           契约校验（纯函数）+ checks/tokens.test.mjs
  checks/render-static.mjs       注释自毁/令牌引用（纯函数）+ render-static.test.mjs
  checks/png.mjs                 PNG 解码 + 颜色计数（纯函数）+ png.test.mjs
  scripts/design-render.mjs      CLI：CDP 渲染核对（零依赖）
  tools/tokens.mjs               工具核心 CLI：从 tokens/<bucket>.css 取精简契约（实现在 tools/lib/design-tokens.mjs）
```

截图不入库（与 `~/.dsh/design-router-quality.json` 同策略：本地状态 + 环境变量覆盖）。换机器靠重新生成，不靠 clone。

---

## 6. 接口契约

### 6.1 Token 契约（`tokens/<bucket>.css`）

**必须**以头注释声明身份，字段供工具解析：

```css
/* design-assets · bucket: minimal · signature: 冷灰留白 · 一处电光蓝 · source: refero/linear, hallmark/modern-minimal */
```

**必填变量集**（缺一项 = 契约不完整，`TOK-1` 判 error）：

| 组 | 变量 |
| --- | --- |
| 表面 | `--bg` `--surface` `--surface-2` `--border` |
| 文字 | `--fg` `--muted` `--accent` `--accent-fg` |
| 字体 | `--font-display` `--font-body` `--font-mono`（拉丁族必须附 CJK 回退族，否则 `TOK-5` error） |
| 字阶 | `--step-1` … `--step-6`（必须单调递增） |
| 间距 | `--space-1` … `--space-8`（4pt 基准，单调递增） |
| 形状 | `--radius-sm` `--radius-md` `--radius-lg` `--shadow-1` `--shadow-2` |
| 动效 | `--dur-fast` `--dur-base` `--ease-out` |

**组件类**：同文件内提供 3 个可复制类（`.ds-btn` / `.ds-card` / `.ds-field`），**只许引用本文件变量，禁止裸 hex/裸 px 字面量**（`TOK-4` error）。这是"改一个变量全桶一致"的保证。

**溯源**：头注释 `source:` 至少 1 个真实来源，且必须能在 `registry.json` 里查到同名资源（`TOK-7` warn，防编造）。

### 6.2 `design_tokens <bucket> [--parts color,type,space,components]`

返回该桶的精简契约：签名一句 + 选定组的变量表 + 组件代码块。上限 120 行，超限即实现不合格（`TOK-8`）。未知桶 → 报错并列出 8 个可选项。

### 6.3 `design-render <file|url>` — 渲染核对

```
node scripts/design-render.mjs page.html [--size desktop,tablet,mobile] [--out shots] [--json] [--min-colors 8]
```

**规则集**（档位沿用 `design_audit` 的 error/warn/info，末尾 `verdict:` 三档措辞与其完全一致，禁止另造词表）：

| 编号 | 规则 | 判据 | 档 |
| --- | --- | --- | --- |
| RND-1 | 注释定界符自毁 | CSS 注释内出现未配对的 `/*` ⇒ 其后的 `:root`/规则被吞；或被吞区域内出现 `:root` | error |
| RND-2 | 逐元素溢出 | `getBoundingClientRect().right > innerWidth + 1`，且祖先非可滚动容器（`overflow:auto/scroll` 且 `scrollWidth>clientWidth` 可豁免；`overflow-x:clip` **不可**豁免） | error |
| RND-3 | 令牌断链 | `var(--x)` 引用但全文档无 `--x:` 定义；`:root` 变量定义但零引用（info） | error / info |
| RND-4 | CJK 字形回退 | 声明的字体族对中文无字形：`document.fonts.check('40px <fam>','暖')===false` 或各族中文宽度完全相同 | warn |
| RND-5 | 截图非空 | 解码 PNG 统计不同颜色数 > `--min-colors`（默认 8） | error |
| RND-6 | 视口断言 | 渲染后 `innerWidth === 目标宽`；不等 ⇒ 判定为通道伪影（375 假图） | error |
| RND-7 | 首屏透明态 | 首屏内 `opacity:0`/`visibility:hidden` 且无入场动画证据 | warn |
| RND-8 | 计算样式快照 | 输出 `h1/.btn/.card/body` 的 font-size/line-height/color/font-family/radius/尺寸 | info |
| RND-9 | 页面身份（拦截页/迁移页） | 截图前用 `checks/evidence.mjs` 的 `pageIdentity` 判 `title` + 正文开头：命中拦截页/迁移页 ⇒ 不截图，报告只留命中措辞与「无截图」 | error |
| RND-10 | 计算样式值域 | 对可见典型控件抽检渲染后的 `fontSize` / `borderRadius` / 非零 `transitionDuration` / `transitionTimingFunction`，比对 `tools/lib/value-domain.mjs` 封闭值域（`0px` / `50%` / `9999px` / 超过半高大胶囊、`0s` / `≤0.1ms` 过渡、`transition-property:none` 豁免） | warn |
| RND-11 | 局部截断与折行 | 数字/KPI 节点（`.metric`/`.ratio`/`.kpi*`/`tabular-nums` 或数字主导文本）含 `text-overflow: ellipsis` 且 `scrollWidth > clientWidth + 1`；顶栏/工具栏短按钮（≤8 字、无换行意图）内容高度 `> 1.8× lineHeight`；`file://` 含 `<script type="module">` 且渲染为空壳时补提示 | warn |

**输出**：逐条 `✅/❌ 编号 规则 位置 → 现象 → 修完要达到的结果`，末尾 `verdict: PASS | PASS-WITH-WAIVER | BLOCK`；`--json` 写 `<out>/render.json`（含每张截图的 `innerWidth`、颜色数、元素清单）。

**环境缺失**：无 Chrome/Chromium/Edge ⇒ `SKIP: no browser (RND-0)` + 非零退出码由 `--allow-skip` 控制（默认非零，逼调用方显式处理）。

### 6.4 快照 META（`evidence/<slug>/META.json`）

```json
{ "slug": "refero-design", "url": "https://styles.refero.design/", "capturedAt": "2026-11-04T06:12:00Z",
  "quality": "良", "bucket": "minimal", "shots": ["desktop","mobile"], "colors": 12,
  "stale": false, "humanEdited": false, "source": "design-render 1.0" }
```

- `capturedAt` 超过 90 天 ⇒ 读取方（`design_lookup`）标 `stale: true`（`EVD-4`）——防"两年前的截图当现状"。
- `humanEdited: true` ⇒ 生成器不得覆盖（`EVD-2`）。
- `tokens.json` 每个值必须带 `selector` 或 `source`，否则 `EVD-1` error（沿用 DR-A2 断链纪律）。

---

## 7. 验收标准

**A 阶段**
1. `node extensions/design-router/checks/run-tests.mjs` 全绿，新增断言 ≥ 30 条。
2. 8 桶契约齐全，`TOK-1..TOK-8` 全部有测试覆盖，且每个测试都有反例（合法写法不报）。
3. `design_tokens minimal` 输出 ≤120 行，含签名 + 变量 + 3 组件。
4. 文档改线完成：workflow.md 环节 2 不再出现「Kami 打底（所有场景常驻）」，环节 4 三查按桶生效（`DOC-1/DOC-2` 钉住）。

**B 阶段**
5. `design-render` 在 3 个 fixture 上结论正确：注释自毁 ⇒ RND-1 error；`overflow-x:clip` 掩盖溢出 ⇒ RND-2 error；375 伪影 ⇒ RND-6 error。
6. 合法页面（含滚动容器内横向溢出、`sr-only` 1px、`content:"/*"` 字符串）零误报。
7. `--json` 报告可被 `design_audit` 的 verdict 词表直接消费，不出现第四种结论词。

**C 阶段**
8. `design_lookup`/`design_route` 输出的 evidence 路径全部 `existsSync`（`EVD-5`）。
9. 重复生成幂等：跑两次不产生第二份、不覆盖 `humanEdited`。
10. 入库体积：`assets/evidence/**` 总量 ≤ 2 MB，单条 ≤ 40 KB。

---

## 8. 风险与处置

| 风险 | 处置 |
| --- | --- |
| CDP 依赖不稳（本机 Chrome 无头曾崩） | B0 先做连通性红线测试；失败即退「iframe 预览壳 + `--dump-dom`」通道，并在 README 记录本机可用通道 |
| Chrome 缺失静默通过 | `RND-0` 显式 SKIP + 默认非零退出（原则 3） |
| 双端漂移（pi `.ts` / DSH `.mjs`） | 新逻辑只在 `checks/*.mjs` 写一份；`index.*` 薄壳；`manifest.json` 记指纹 |
| 仓库膨胀 | 截图不入库；文本类入库存量上限 2 MB（验收 10） |
| 契约变成"模型编的漂亮数值" | `source:` 必须能查到 registry 资源（TOK-7）；签名需人工确认（未定项 O-1） |

---

## 9. 未定项（需拍板后才开工）

| 编号 | 待定 | 影响 | 建议默认 |
| --- | --- | --- | --- |
| **O-1** | 8 桶的 4 个签名不变量（字体对 / 色派 / 留白档 / 标志手法） | 审美决定，决定"像同一个作者"的具体长相 | A4 先出草稿表，你改完再固化 |
| **O-2** | 快照是否入库 | 换机器能否直接用 | 文本入库、截图本地（已写入 6.4） |
| **O-3** | `design-render` 是否包成 agent 工具 | 调用便利 vs 工具表膨胀 | 先 CLI，跑顺后再包（B8 可选） |
| **O-4** | 桶契约是"每桶一套"还是"一套核心 + 桶覆盖层" | 维护成本 vs 一致性强度 | 每桶独立一套（8 × 120 行，比继承层更易校验） |
