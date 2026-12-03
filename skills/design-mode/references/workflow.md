# 环节操作手册 — 五环节动作序列 × 资源调用 × 退化链

> 配合 SKILL.md 路由使用。每环节：目标 → 动作序列 → 资源调用（主→次→兜底）→ 产物格式 → 退化链。
> 方法论来源：事实验证门（环节0 5b）/ 品牌资产门（环节1 1a）/ 候选“看得见”+并排展示（环节1 9a）提炼自 huashu-design 与 baoyu-design 两技能——两 skill 不装 Pi，方法论以规则形式归位本文件。
> 铁律 1：参考必须转译成约束（环节 2），不"看一眼"就产出。
> 铁律 2：信息不全先问询（≤3 问），禁止跳过环节 0。
> 铁律 3：**每个环节产出必须先展示给用户确认，确认后才进下一环节。禁止连续产出多份设计稿再让用户一起看。**
> 铁律 4（冲突裁决）：**显式用户指令 > 既有资产 > 外部参考**。发现资产/参考与显式指令冲突时，标为冲突项展示给用户裁决，禁止悄悄继承、也禁止悄悄改。
> 铁律 5（认真参考）：参考不是"看看"，是"萃取"——完整 DESIGN.md 的每个 section 都要读出具体数值，缺一个 section 不算调研完。禁止凭印象发挥。

---

## 环节 0 · 意图澄清 → Brief

**目标**：把一句话需求变成可执行的四要素 Brief。

**动作序列**：

0. **形态判定（必做第一步，先于一切）**：从技术栈/README/平台关键词判断产物形态：
   - 技术栈含 Electron/Next.js desktop → 桌面应用（产出需模拟窗口，红黄绿交通灯/标题栏）
   - 技术栈含 SwiftUI/AppKit + macOS → macOS 原生应用
   - 纯 HTML/CSS/JS + 无 Electron → 网页
   - 技术栈含 React Native/Flutter/iOS → 移动端（产出需模拟手机框）
   - 图像/印刷任务 → 画布（需定尺寸/媒介）
   - 判断不了 → 问用户，禁止默认当网页
1. 识别场景分支（A/B/C）
2. **盘点项目已有设计资产**（关键！）：若项目已有设计系统/token/品牌资产 → 继承，这是最高优先级参考，禁止"推翻重来"
3. **冲突扫描**：盘点时检查资产是否违反已知显式规则（no-emoji/no-gradient/用户明确要求等）→ 违反则列为冲突项展示，用户裁决后执行（铁律 4）
4. 按分支问询缺口（见 SKILL.md 问询协议），已推断的跳过
5. **风格方向问询（关键，开放指令必做）**：用户未指定风格时（如“做个 XX”“升级一下”），必须问一次：“你参考库里有没有想用的风格方向？”（≤3 问额度内，优先级最高）——先从 `~/resources/design-references.md` 台账 + `references/registry.md` 按场景分支筛候选给用户挑，禁止直接外部搜索定方向。
5b. **事实验证门（涉及具体产品/技术/版本时必做，优先级凌驾问询）**：需求里出现具体产品名/品牌/版本号/规格/发布状态（如“大疆 Pocket 4 发布动画”“某 SDK v3 特性页”）→ **开工前先搜证，禁止凭训练语料断言**。触发句式：“我记得 X 还没发布”“X 大概在…”“据我所知 X 是…”（内心冒出这些 = 停下去搜）。做法：调确定性搜索验证存在性/发布状态/最新版本/关键规格 → 结果写进 Brief 的「事实验证」节（不靠记忆）→ 搜不到或模糊则问用户。成本：搜 10 秒 << 返工 2 小时（反例：凭记忆断言“未发布”做了概念稿，实已发布且官方物料俱在）。**本门先于问询**——事实错了，问什么都是歪的。
6. 输出 Brief：格式 / 渠道 / 受众 / 目标 / 硬约束
7. **形态核对**：确认产物形态（Mac 应用 → 模拟窗口；网页 → 页面；海报 → 画布）——形态错误是最低级却最常见的错误

**产物格式**：

```
场景: A1 APP | 格式: 移动端 UI | 受众: 泛 C 端 | 目标: 转化 | 硬约束: 品牌色已定/双端
已有资产: White Index v0.2 token | 形态: macOS 窗口模拟
```

**资源调用**：无（约束输入）。

**退化链**：无（问询本身就是最轻动作；拒绝用户时给出选项而非空手退出）。

---

## 环节 1 · 调研定位 → 2-3 风格候选

**目标**：拿到 2-3 个真实风格方向候选，每个带 token 草稿（色/字/距/质感）+ 适用理由。**候选必须跨风格桶、来源互异，禁止同质化**。

**动作序列**：

1. **盘点已有资产**（承接环节 0）：项目已有设计系统 → 它就是主参考，外部参考只做增强；无系统才从零调研
1a. **品牌资产门（设计里将出现可识别产品/品牌时必做，先于风格调研）**：任务要在交付物中呈现真实可识别的产品/品牌（对比/榜单/评测 deck、产品发布视觉、设计里点名某品牌/产品）→ **它的官方 logo/产品图/UI 截屏是必需资产，不是“有就用没有拉倒”**。核心理念：**资产 > 规范**——logo/产品图比品牌色值更能让品牌被认出来；只抽品牌色就开做 = 漏了最大识别度。做法：逐列将出现的品牌名 → 取官方 logo（svgl API → simpleicons → Google favicon 三级兑底）→ 产品图走官网/press kit → 下载后 base64 内嵌或本地路径（交付是单文件 HTML 时必须 base64，否则挪目录全员裂图）→ 固化为品牌资产清单供环节 2 消费。清单里有一个没取到 = 停下来补；实在取不到才退诚实占位并明说“X 的 logo 待补”。⚠️ 普通主题名（“咖啡/鹦鹉/健身”）不算品牌——别去找“咖啡的 logo”空转。
1b. **需求路由（反同质化第一步，必做）**：先调 `design_route <需求特征关键词>` 拿推荐风格桶组合（主桶必查 + 次桶按需）。需求特征 = 品类/气质/内容类型（如“SaaS 落地页”→ 主桶 minimal，次桶 darktech/editorial）。拿不准关键词时直接传需求原文，工具返回全部 4 桶（+ 配色层）由你挑。
2. **硬调研步骤（pi：必须调用 `design_research <branch> <query>`；DSH：用 `design_lookup <branch> <stage>` 查注册表 + 本地台账 grep + refero 探测 + web_search；其他平台：等效确定性调研）**：先跑确定性调研取候选池——本地台账 → refero 网站（网页浏览） → web 搜索，每层带**证据来源**。**禁止仅凭模型内建知识直接选风格**——候选必须来自调研输出并标注证据；所有外部层失败才允许声明"无真实参考可查"并按 Kami 骨架执行。
2b. **概念发散模式（补位路径，仅两情况触发；源自 Anshu ideation system）**：
   - **触发条件**：① `design_route` 桶健康度差（🔴/🟡 无主桶可查）或候选池全差质；② 用户显式要“跳出常规/别来常见的/要独特”且常规候选被否。其他情况不走，直接硬调研。
   - **原理**：概念只是“探针”，不是候选——模型发散出的抽象气质（如“工业控制面板”）零证据等级，**必须锚定到真实参照后才算数**。它解决的是“台账/搜索覆盖不到的创造空间”，不破坏“禁止仅凭内建知识选风格”铁律（锚定失败的概念不参与选型）。
   - **动作序列**：
     ① **发散**（带防 AI 味约束，禁止空泛概念/两个抽象词硬拼/不可视觉化词）：`I want a bold, unique design language for my product. List as many ideas as you can, short, high-level, go broad not deep. Each idea must be visualizable — name the palette/texture/structure it implies — and searchable via concrete visual features.`（中文：帮我发散一套大胆独特的设计语言，尽可能多列，简短宏观；每条必须可视觉化——能说清它暗示的配色/质感/结构——且能转成可搜索的视觉特征词）→ 20-30 个概念卡
     ② **人选 1-2 个**（强制，禁止 AI 自选）
     ③ **锚定（关键关卡）**：把选中概念翻译成视觉特征查询 → 走 `design_research` 退化链（本地台账 → refero → web 搜索）找真实执行该概念或气质相近的站点；气质相近算“半锚定”，需标注近似。
     ④ **锚定成功** → 候选按常规走（验证 → 四维标注 → design_diversity → 展示）；**锚定失败（搜不到）→ 概念淘汰或标注“纯概念实验”降权，不参与正式选型**
   - **发散产物不是候选，是“搜索意图”**：模型不闭环，人在“挑概念”和“审锚定结果”两道把关。
   - 概念锚定成功后，与常规候选同池（可跨桶），design_diversity 照跑。
3. **统一候选池（优先于一切外部搜索；真实产品 + Hallmark 形态/气质库同池）**：在确定性调研输出的真实候选基础上，补 Hallmark 组合候选：
   - **真实产品参考**：`~/resources/design-references.md`（台账）+ `references/registry.md` 按场景筛 2-3 个；用户指定风格则直引对应资源。**用户精选资产永远在外部随机搜索结果之前。**
   - **Hallmark 形态/气质库**（软依赖，已装 hallmark 时可用）：21 宏结构 = **形态**维度（页面形状：Bento/Stat-Led/Manifesto…）；4 genre + 21 theme = **气质**维度（editorial/modern-minimal/atmospheric/playful + 具体配色字体）。作为预打包的"形态+气质"实例进同池。
   - 每个候选标注：`形态分 × 气质分 × 行业分 × 防重分`（四维见下方分级表）+ **来源桶 + 来源资源**（design_route 定位、design_lookup 标注）。
   - **选择优先级**：行业+形态+气质全中（真实产品）> 形态+气质（真实产品或 Hallmark 组合）> 只有气质（theme/genre）> 只有形态（macrostructure）> 兜底（catalog 静默，仅用户 go ahead 时）。
3b. **候选多样性硬规则（反同质化核心，必守）**：
   - **3 个候选必须来自 ≥2 个不同风格桶**（桶见 registry.md 或 design_route 输出），来源资源两两不同
   - **refero 等真实产品库只能贡献 1 个候选**（它占"极简现代"桶）；其余候选从其他桶取（zine/kami/hallmark 主题等）
   - 候选间**色相/字体气质/布局骨架至少两维不同**（如：极简冷色无衬线 × 暖纸衬线 × 暗色霓虹展示）
   - 产出 3 候选后**必调 `design_diversity <c1> <c2> <c3>` 机器校验**，PASS 才展示给用户；FAIL 回炉换掉同质候选
   - 每个候选标注「来源桶 + 来源资源 + 证据」，供用户追溯
4. **参考萃取（必须逐 section 读出数值，禁止摘要式浏览）**：完整 DESIGN.md 的每个 section 都要读并记录：
   - Colors → 每色 hex + 角色 + 适用场景
   - Typography → 每种字体的字号/字重/字距/适用场景
   - Spacing / Radius / Shadow → 具体数值档位
   - Do / Don't → 全清单逐条记录
   缺一个 section 就不算调研完，补完才进候选展示
4b. **参考为 .fig/.pen 文件时（源数据直读，最高证据等级）**：不用抓 URL，直接 `openpencil analyze colors/typography/spacing <file>` 取精确色板（含使用频次）/字体栈/间距档位，`openpencil variables <file>` 取已定义 token，`openpencil info` 取字体清单。结果等价于 DESIGN.md 的 Colors/Typography/Spacing 三 section 且数值精确到 hex。未装 openpencil → Figma 家族技能或人工核对。
5. 分支 A：**网页浏览 `https://styles.refero.design/` 搜同品类真实产品**（SPA 需真浏览器；无浏览器能力则走 web 搜索探测或直接抓取验证；全不可用则声明「未核对该参考」）→ 拿完整 DESIGN.md（仅在用户参考库无可匹配候选时）；分支 B：Zine 路由表定位风格族 → 读族详情，**再按内容量×情绪查 `references/poster-compositions.md` 速查表选构图**（主构图 1 个 + 辅助关系 1 条）
6. **搜索失败时走决策树**（见下方「搜索失败决策框架」）
7. 每个候选记录 token 草稿 + 理由（供环节 2 直接消费）
8. **候选验证（硬步骤：对选中的 2-3 个候选逐一验证，退化链——本地设计文件直读 > 抓取快验（秒级、零依赖）；需要精确 token 直引 / 站点 JS 重或 SPA / 快验失败时，升级到真浏览器渲染（产精确计算值 + 规范文档）；再不行 → 文本抽取 → web 搜索 → 人工核对。每一步用哪个实现见 `tools.md`，本技能只要求「按这个顺序退、退到哪一步要声明」）**：
   - **候选是本地 .fig/.pen 文件**（用户参考库里的设计稿）→ 直接 `openpencil analyze/variables/info` 直读，**跳过 URL 抓取**（源数据比渲染推断更精确）
   - 候选是 URL → 先快验 → 失败/需精确值升级到真浏览器渲染
   验证成功（任一引擎拿到精确值）→ 该候选可"直引"（萃取具体数值进约束，dembrandt/openpencil 验证的可直接回填参考台账）；验证失败/抓不到 → 标注"未验证"，只能"属性级借用"（如"暗色仪表盘式"），禁止把未验证候选当直引参考。验证结果一并展示给用户。
4b. **证据归档纪律（`1.extract` 的产物契约，交付前必查）**：token 文档里写下的每个数值，都要能被读者**顺着文档找到出处**。
   - 抓取参考站时**归档所引用的全部样式表**（不是只存一份）；外链 CSS 少则几份、多则几十份，只存一份会让文档里最关键的几节无据可查。
   - 若确实只归档了部分（体积/时间原因），就在**每个数值块旁标注它的确切来源 URL 或文件路径**，不允许把"覆盖不全的文件"标成"最权威来源"。
   - 交付前自检：随机抽 3 个数值，能否按文档标注定位到原文？定位不到 = 归档没做完。
     （实测教训：有交付把 49 份 CSS 里的 1 份存进证据目录，而文档里最强调的一节来自另一份未归档的 CSS —— 内容为真，但溯源链断了。）
9. **展示给用户选（强制）**：用户选定方向后，才能进环节 2。禁止自行拍板。开放指令（用户未指定风格）时此步为硬门槛，候选必须来自用户参考库优先。
9a. **候选要“看得见”，不是文字描述（关键升级）**：展示的候选**必须是能感知的真实视觉**，不是 token 草稿文字——用户只凭文字无法判断风格差异（“选择无效”：用户没看见就选，选的是臆测）。最低要求：候选带**可感知的视觉证据**（参考图/截图/色板条/字体样本）。条件允许时（用户同意 + 有 HTML 产出能力）：为每个候选做一版**真实视觉 demo**——同页并排（一个文件内 3 个 artboard/灰模，可切换对比）优于 3 个散文件；动画/视频类候选用方向板（关键帧静帧 ×1-2 + 色板条 + 一句气质定位），不是文字。
9b. **候选可视化询问（每次展示候选后必问）**：候选仅凭文字难感知差异时，主动询问用户
    「要不要先为 2-3 个候选各做一版 HTML 快速可视化 demo（灰模/占位级，按各候选 token 草稿的
    色/字/距呈现，几分钟内完成，只为辅助选择）？」同意 → 先做 demo 展示，看完再选；拒绝/直接选 → 跳过。
    demo 是辅助选择的手段，不是最终交付物——选中方向后进环节 2 定约束，完整实现仍在环节 3 按约束集做。

**产物格式**：

```
候选1: {来源桶: minimal/refero | 来源: 用户参考库/refero网站/Linear | 气质: 极简 | token草稿: 色#4F46E5系/Inter/间距4pt | 理由: 同品类标杆 | 与已有资产匹配度: 高/中/低}
候选2: {来源桶: warmpaper/kami | 来源: kami 暖纸 | 气质: 暖纸衬线 | token草稿: 色#1B365D墨蓝/衬线/暖纸底 | 理由: 书卷气排版 | 与已有资产匹配度: 高/中/低}
候选3: {来源桶: darktech/cobalt | 来源: hallmark cobalt 主题 | 气质: 暗色科技 | token草稿: 色#0F172A底/霓虹点缀/等宽 | 理由: 工具感 | 与已有资产匹配度: 高/中/低}
差异度: design_diversity 输出 PASS（3 桶 × 色相/字体互异）
```

**匹配精度分级**（四维：形态 × 气质 × 行业 × 防重，决定"命中"的定义）：

| 精度 | 定义 | 采用 |
| --- | --- | --- |
| 完美 | 同行业 + 同形态 + 同气质 | 第一优先 |
| 良好 | 同形态 + 同气质（行业可跨） | 推荐替身 |
| 可用 | 同形态（功能类似）或 同气质（视觉语言） | 可借用 |
| 不可用 | 形态不同且气质不同 | 弃用，继续降级 |

**防重维度（仅 Hallmark 来源候选）**：查 `.hallmark/log.json` 或 CSS 顶部 `/* Hallmark · macrostructure/theme */` 戳，排除连续重复（同一项目连续两次输出不得共享宏结构；主题须满足 paper band / display style / accent hue 三轴至少一个不同）。

**参考类型决定精度需求**：视觉参考（色板/字体/质感）→ 气质匹配优先，行业可跨；UX 参考（流程/交互）→ 形态匹配必须，行业可跨。

### 搜索失败决策框架（直接搜不到时必走）

```
需求 → 直接搜索
  ├─ 命中(同行业+同形态) → 采用
  └─ 未命中 → ①换关键词（同义/双语/行业术语）→ 命中 → 采用
                └─ 未命中 → ②维度拆解
  ② 需求拆解成 4 维：行业 × 形态 × 气质 × 功能
     分维度搜索，按优先级：形态 > 气质 > 行业 > 功能
     命中(形态+气质匹配) → 采用（行业可不同）
                └─ 未命中 → ③跨维度替身
  ③ 找同气质不同形态的替身（品牌视觉语言可借用）
     - 视觉参考：气质必须同，形态/行业可跨
     - UX 参考：形态必须同，行业可跨
                └─ 未命中 → ④兜底
  ④ 声明"无真实参考可查" → 回归 Kami 约束骨架 → 告知用户
     （禁止凭空发挥，宁可不参考也不编造）
```

**资源调用**（按分支）：

| 分支 | 主 | 次 | 兜底 |
| --- | --- | --- | --- |
| A | 用户参考库候选池（台账+registry）→ refero Styles 网站（网页浏览） | Beautiful UI（A1）/ Aceternity（A2） | minimal.gallery |
| B | Zine 风格库（本地） | 构图词典（poster-compositions.md，内容量×情绪选主构图）+ orange-line-illustration | web_search |
| C | 不跑本环节 | — | — |

**退化链**（用户精选资产永远在外部随机之前）：用户参考库（`~/resources/design-references.md` + registry.md）→ **本地 .fig/.pen 设计稿（openpencil 直读，证据等级最高）** → refero Styles 网站（网页浏览——pi / web_search 探测——DSH）→ Beautiful UI / Aceternity / minimal.gallery → web_search → 禁止凭空发挥（告知用户无真实参考可查）。

---

## 环节 2 · 定义约束 → 可校验约束集

**目标**：把环节 1 候选转译成 ≤10 条可执行可校验的约束。

**动作序列**：

1. **按桶取契约（起手动作）**：调 `design_tokens <主桶> [--parts color,type,space,components]` 取该桶契约（37 个变量 + .ds-btn/.ds-card/.ds-field，单桶 ≤120 行）；主桶由环节 1 的 `design_route` 定位。**契约随桶变**，没有一套跨场景常驻的打底——同名变量在不同桶里就是不同的值，这正是换桶不撞车的原因。
2. 从选定候选提取：色板（落到契约的 `--bg/--fg/--accent`，**不再用 R≥G>B 判暖调**——那是暖色桶的尺子）→ 字体栈（`--font-display/--font-body`）→ 间距（`--space-*`，4pt 基准）→ 质感规则（`--radius-*/--shadow-*`）
3. 分支 A 补交互约束层：导航/状态/反馈（A1 用约束模板生成 DESIGN.md；或从 Beautiful UI 范式转译）
4. 输出约束集：每条满足"可执行 + 可校验"，**每条标注来源**（桶契约哪个变量 / 参考 DESIGN.md 哪条规则 / 用户资产哪个 token）——禁止无来源的约束
5. **展示约束集给用户确认**，确认后才进环节 3

**产物格式**：

```
约束集（示例=warmpaper 桶）:
1. 底色 var(--bg) #F4EFE3 暖纸（禁纯白/冷灰）〔来源: 桶契约 --bg / 候选 DESIGN.md〕
2. 唯一彩色 var(--accent) #1B365D（面积 ≤5%，只做信号）〔来源: 桶契约 --accent + 签名「暖纸底 · 衬线正文 · 双细线分隔」〕
3. 字体: display "Source Han Serif SC" / body "Source Serif 4"（禁混第三族）〔来源: 桶契约 --font-display/--font-body〕
4. 留白: --section-gap 9rem / --measure 60ch（XL 档）〔来源: 桶契约留白档变量〕
5. 可测特征: --bg 满足 R>G>B 且亮度 0.6–0.95〔来源: assets/signature.json · warmpaper.feature〕
...
```

**资源调用**：**桶契约 `assets/tokens/<bucket>.css`（C 直引·主·按桶，经 `design_tokens` 取片段；入口见 registry C 段「桶契约」条目）** → refero 网站选定的 DESIGN.md（C 直引·网页浏览取得）→ **参考为 .fig 时 `openpencil variables --json` 直接导出其 token 集合，转译为约束并标注来源（C 数据·次·软依赖；**安装与已知 bug 见 registry E 表 openpencil 行**，未装走 Figma 家族/人工核对）** → **参考为 URL 时 `dembrandt <url> --design-md` 萃取产物可直接作约束来源（C 数据·次·已装，版本自检 `dembrandt --version`）** → design-md-skill（C 生成·A1）→ Zine 族配方（C 转译·B）→ **构图词典（C 转译：B 海报 = 主构图1 + 辅助1 + 破格≤1 + B 配方标签 + 避坑禁项；A 网页 = hero/首屏单屏构图用落地页子集 03/05/13/16/17/25/26/27/02，页面级结构仍用 Hallmark 宏结构——两层正交：宏结构管页面区块节奏，词典管单屏画面组织；来源 poster-compositions.md）**→ **logo/icon 任务必读 design_patterns.md Part 0（C 规则·次：GitHub 源 `op7418/logo-generator-skill` 优先，本地存档 `~/Desktop/Design/logo-generator-references/` 兜底）**→ **去 AI 味前置约束（hallmark 已装且任务为网页/通用时，转译进约束集并标注来源）：anti-patterns.md 禁忌清单 + 对应 genre 的允许/禁止清单（C 规则·次·软依赖，见 registry hallmark-anti-patterns / hallmark-genre-bans）**→ **动效约束（产物含交互/动效时必转译，来源 emilkowalski/skills 动效原则——频率分级/缓动决策序/时长表/物理感，见 inject-map.md craft 约束 Animation 条目；机器子集 EM-* 已进环节 4 audit）**。

**退化链**：桶契约（`design_tokens`）→ 用户资产 token / 选定候选 DESIGN.md 手写 33 变量 → Kami 骨架（仅 warmpaper 与文档排版桶）→ Kami 轻量版 README（本地）→ 十条不变量心法手动应用。

---

## 环节 3 · 产出 → 实际产物

**目标**：严格按约束集产出，禁止临场发挥。

**动作序列**：

1. 按分支调 E 工具（见 SKILL.md 分支 B 表 + registry E 角色）
2. **CSS/HTML 中逐条约束加注释标注**（每条约束对应的代码块前写 `/* 约束N */`）
3. **素材硬性规则**：
   - 图标一律从台账直引（Lucide / Heroicons），**禁止手写 SVG、禁止 emoji**
   - 字体从 Google Fonts 直引，禁止默认字体
   - **中文字形覆盖必须实测，不能只看字体栈声明**：拉丁字体族（Inter / IBM Plex / Source Serif 等）**通常不含 CJK 字形**，声明了也会静默回退到系统字体。实测方法：同一段中文与拉丁样本各测一次宽度，中文在所有族里宽度相同（= 每字等宽 × 字数）说明该族没有中文字形、正在回退。可复跑脚本：
     ```js
     // 在页面里跑（CDP evaluate 或临时 script）：看两件事
     const c = document.createElement('canvas').getContext('2d');
     const w = (font, text) => { c.font = font; return c.measureText(text).width; };
     w('100px "Source Serif 4"', '暖设计系统参考') === w('100px "IBM Plex Sans"', '暖设计系统参考') // true ⇒ 两个族都没有中文字形
     document.fonts.check('40px "Source Serif 4"', '暖')  // false ⇒ 该族无此字形
     ```
     结论：**要中文气质可控，必须显式引入 CJK 字族**（Noto Sans/Serif SC、思源系列）并把它写进字体栈；否则不同平台会各自回退（macOS 落 PingFang/Songti、Windows 落雅黑/SimSun），气质不可控。
   - **中文标题别盲用 `text-wrap: balance`**：它只按行长均衡切分、**不懂中文词边界**，会把词组从中间断开（实测 17 字标题被切成 8+9，断在「工/作」之间）。中文标题要么手动断行（`<br>` / 定宽），要么配合 `word-break: keep-all` / `line-break: strict` 再核对；发现问题回环节 2 改约束，不要就地打补丁。
   - 检查项目既有 DESIGN.md / 规则文件里的 no-emoji / no-gradient 等禁令并执行
4. **形态执行**：严格按环节 0 确认的形态（Mac 窗口 / 页面 / 画布）实现
5. 产出后对照约束集自查一遍再交付

**资源调用**（按分支）：

| 分支 | 执行工具 |
| --- | --- |
| A | 排版实现 / HTML 高保真实现 / Figma 家族 / 动效库（motion）/ **openpencil（软依赖，已装时：HTML 产物要变 .fig → `openpencil import`；.fig 产物要交前端 → `openpencil export -f jsx --style tailwind` / `-f html`；批量建组件/排 auto-layout → `openpencil eval`；未装跳过）** |
| B1 海报 | gpt-image-2（图像）+ 版式实现 |
| B2 杂志 | gpt-image-2（插图）+ 版式网格实现 |
| B3 PPT | 翻页 PPT 形态（任一实现） |
| C1 素材 | Lucide / Fonts / Patterns 直引 |
| C2 动效 | 任一动效库（motion 等） |
| C3 文档 | 手写 HTML 或任一排版实现 |

**退化链**：对应技能 → 手写 HTML/任何绘图工具遵循令牌 → 任何能产出内容的工具。

---

## 环节 4 · 校验 → 达标/回炉

**入口判定**：任务以"产物已存在要审计/迭代"进入（"这页面很丑/很怪/不协调/帮我看看/截图迭代"）→ 直接走本环节，**不读环节 0/1/2 内容**；视觉迭代规则优先读 `references/ui-quickfix.md`（方向锁五维 + grep sibling 复用 + native exception + Aesthetic Review），机器扫描照常跑 design_audit。

**目标**：对照约束集自检，不达标**回环节 2 改约束**（不打补丁）。

**动作序列**：

1. **机器化扫描（必做，禁流于形式）**：
   - 色值白名单：grep 全部 hex，非约束色值逐一解释（禁混入无关色）
   - emoji 扫描：`grep -P '[\x{1F300}-\x{1FAFF}]'` 或 python 检查，项目有 no-emoji 规则必须为 0
   - 字重扫描：grep font-weight，禁 700/600/450（除非约束允许）
   - 圆角扫描：grep border-radius，核对与约束的档位一致
   - 渐变/阴影扫描：grep gradient/box-shadow，核对约束允许范围
   - design_audit 已合并 kill-ai-slop 转译子集 **KS-***（cozy 暖洗色 / 默认语义彩虹 / 单色状态框 / 衬线乱入 UI / AI 文案腔含中文）——warn 级命中 = 疑似，需人工 Triage：品牌/编辑语境合法则豁免（源码标注 deslop-ignore 思路），真 slop 则回环节 2 改约束
1b. **产物为 .fig/.pen 时（design_audit 只管 HTML/CSS，设计文件走 openpencil）**：
   - `openpencil lint <file>` → 命名/auto-layout/硬编码色/无障碍对比度（机器判定）
   - `openpencil analyze colors <file> --threshold 5` → 色板一致性（偏离约束 token 的颜色逐一解释）
   - `openpencil analyze spacing <file> --grid 8` → 间距是否对齐网格
   - `openpencil analyze clusters <file>` → 组件化程度（该抽没抽的重复）
   - `openpencil export <file> -f png --thumbnail` → 视觉评审截图
   - 任一不达标 → 回环节 2 改约束，与 HTML 产物同一裁决
   - **未装 openpencil → 导出 PNG + Figma 家族技能或人工核对**
1c. **渲染核对（与「机器扫描」「独立评审」并列的第三件事，不能互相替代）**：用任一能渲染并出截图/计算样式的手段，取桌面 + 移动两档

    规则集 RND-1..8、退出码 0/1/2 与证据目录只认 `docs/design-assets/SPEC.md` §6.3，这里不复制规则表。工具负责机器可判项（注释自毁、逐元素溢出、令牌断链、CJK 回退、截图非空、视口伪影、首屏透明态、计算样式快照）；**机器扫描只能读文本，看不见"代码看着对、渲染出来是坏的"**，所以这一步必须真跑。剩下的三件事工具做不到：
   - **图表读数逐项对齐（机器闸门完全看不见）**：闸门只读 CSS/文本，**几何与数值编码不在检查面内**——闸门全绿不等于图对。每个图的每一段（弧长 / 扇区 / 柱高 / 点位 / 占比条）都要量一遍是否等于标签里的数字。典型陷阱：半环 / 仪表盘按「百分比 × 360°」取端点 → 读数约为标签值的 2 倍，且值弧与轨道不同心（接缝处可见折点）。顺带核**定义域是否收紧**：曲线挤在画布下 1/3、轴范围远大于数据波动 = 纵向空间被浪费，收紧 y 域或降图高。
   - **视觉模型的结论必须回源码核对**：本地视觉模型会**凭空报出**圆角、阴影、渐变、纹理这类"看起来该有"的东西（实测两例：报出"亚麻纹理"而原图纯平；报出"8px 圆角 / 轻微阴影 / 线性渐变"而源码 grep 计数为 0）。凡是"有没有某属性"这类可判定问题，一律用 `grep`/计算样式定论，视觉模型只用于"气质/观感"这类无法 grep 的判断。
   - **成品导出（HTML → PDF，与截图通道分开，别互相借用）**：`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --print-to-pdf=out.pdf page.html`（2026-09-30 实测通过，当时 Chrome 154；Playwright 缓存的 `chrome-headless-shell` 同命令亦可；**另一台机器要复测**）。**实测结论**：默认就印背景色/背景图（**不需要** `print-color-adjust: exact`——早期误记，实为探针落在页边白区）、认 `@page{size:A4}`（输出 594.96×841.92pt）、`page-break-*` 分页与 `@page` 页码计数器（`@bottom-center{content: counter(page) "/" counter(pages)}`）都能渲染。**坑**：旧旗标 `--print-to-pdf-no-header` 已失效（页眉日期照印），必须用 `--no-pdf-header-footer`。WeasyPrint **不必装**（kami `references/production.md` 写的是它）——只有需要 Chrome 不支持的高级排版（多栏平衡/自动目录/PDF 书签）时才上。导出后照例核一遍：`pdfinfo` 看页数/页幅、`pdftoppm` 渲染目视、`pdftotext` 核文字是否齐。
   - **无浏览器时**：CLI 会打印 `SKIP: no browser (RND-0)` 并非零退出（SPEC §6.3），把跳过如实写进结论，**不要把人看截图当成替代结论**。刻意保留的证据块仍用 `slop-ignore: <理由>` 豁免，理由必须非空。
2. **三查按桶生效（不是通用验收尺）**：warmpaper 桶（及文档排版）照跑 Kami 三查——取色 R≥G>B / 品牌色面积 ≤5% / 页面密度 60-80%；其余桶改查自己的桶契约：`design_tokens <桶>` 输出的「可测特征」一条 + 色值白名单是否全落在该桶变量上。**冷色桶（darktech / dataviz / liquid）禁用 R≥G>B 判暖调**——旧尺子会把深蓝紫 accent 判成不合格（实测 `#5E6AD2`：R94 < G106），这是 P4 记录过的误伤。
3. 风格一致性：逐条核对约束集（色板/质感/排版）；分支 B 补构图验收（poster-compositions.md 11 项：入口/焦点/主次比例/共同边线/沟槽/留白/破格≤1/图文层级/裁切安全/响应式）
4. 分支 A 补 UX QA：导航/状态/反馈可用性（design-qa-checklist）
5. **成品视觉评审——默认用独立评审，不用产出者自评（关键纪律）**：产出者自评不客观（它看自己的代码/rationale 会自我辩护），且产出者与评审同分布 → 自评只是“自查语法”，不是品味判断。**注意：评审也替代不了步骤 1c 的渲染核对**——评审看的是截图，而"注释自毁导致令牌全失效""`clip` 掩盖的溢出"这类问题在截图里可能看着正常（实测两轮评审都没看出注释自毁，是计算样式核对抓到的）；**渲染核对、机器扫描、独立评审是三件事，都要做**。**起用边界**：① **必须做** —— 完整审计迭代（产出参考原型/修改方向）、从零新建收尾、任何要交给开发当视觉基准的产物；② **可省** —— 纯查/纯萃取（只产报告或 token 文档）、单项微调的一条建议、纯事实核查；③ **不确定就做**：做一次独立评审的成本远低于把一个视觉缺陷交出去。评审动作：用任一能渲染的手段出成品截图（多视口：桌面+移动+关键状态）→ **在全新上下文里另起评审（不携带约束集推导过程）**，前提是评审模型能力 ≥ 执行模型且支持视觉直读，否则审的是文字转述、能力降级，必须声明 → 只喂截图路径 + {方向锁产物} + 环节 1 选定的真实参考/范例图当 moodboard（评审方不知晓产品 PRD，防止“功能正确性”污染审美判断）→ 按四维**列出问题**：方向保真 / 执行质量（对照工作室线）/ AI 味残留 / 克制度。**评审 prompt 里不写入通过线/验收线**，也**不让评审打分**（知道分数线 = 分数朝线虚胖；打分同理，见铁律 14）——输出是问题清单，通过与否由你在验收决定里判。独立评审管 gates 管不了的“整体气质”判断。（无法另起独立上下文时退化：自评四维 + 截图 + 视觉模型复核，并**明示这是自评降级**）

**critic 评审提示词（换行处即变量位置；中文见括号）**：

```text
You are an independent design critic. The chosen direction: {阶段3方向产物}.
Moodboard (baseline, NOT a copy target): {环节1选定的真实参考截图/范例图}
Screenshots to review: {桌面+移动+关键状态截图}

Judge on: 1) direction fidelity — did it stay true to the chosen direction or quietly safer-ize? 2) execution against a top studio bar — composition, hierarchy, type, color, restraint; 3) AI-tell residue; 4) restraint — what could be removed without losing the direction.
Score /10 and list the biggest 3 gaps. Do not suggest changing the direction.

（你是独立设计评审。既定方向：{阶段3方向产物}；参考情绪板（基线非照抄）：{环节1真实参考}；待审截图：{多视口}；判四维：方向保真/执行质量/被 AI 味残留/克制度；给 10 分制 + 最大 3 差距；不要建议换方向）
```
6. 任一不达标 → 明确写"回环节 2：改哪条约束"，不静默打补丁
7. **自检结果展示给用户**（扫描输出 + 对照表），让用户看到每项的依据
8. **质量信号记录（环节 4 完成后、收尾前，必做）**：对本任务用到的参考来源逐个调 `design_quality report`，按客观信号定档：
   - 用任一验证手段（精确 token 提取 / 快验 / 文本抽取）验证成功且一次通过 → `良`（多次累积升 `优`）
   - 提取部分失败/候选标注"未验证" → `中`
   - 环节 4 FAIL 且回炉 2 次仍不过 → `差`
   - 网站不可达/404 → `差`
   - **禁止以用户审美选择定档**（偏好主观）；只依据机器可验证信号
   - 记录后，下次环节 1 该来源自动降权（lookup 沉底 / route 排除代表）
9. **减法 pass（Deliver，环节 4 达标后、收尾前，推荐跑；源自 Anshu “AI 爱加不爱减”）**：克制是“不像 AI”的最大标志，打磨 AI 设计的大部分功夫在删。减法分两类管法不同：
   - **Type A（约束执行类）**：违反已定规则的元素（粉光/随机高亮/渐变冒充视觉——必然不在约束集/token 里）。**机器抓**：design_audit（DR-A1/DR-A2 + 约束扫描）+ 色值白名单。到这一步才人肉删 = 上游环节 2/3 漏了，正确动作是回环节 2 改约束，不是在此打补丁。
   - **Type B（判断类）**：合规但仍多余的元素（如“图片已传达信息，标签仍存在”）。**没有任何规范能预先写出**，只能人定清单；每条删除必须带理由（服务哪条约束 / 服务哪个内容必要性——两者皆无 = 不允许删）。
   - **跑偏防护（双向）**：减过头 = 把 Define 刚注入的个性资产（图/3D/视频/标志性字体）当噪音删掉——AI 用克制之名行平庸之实；减错 = 删掉承载方向气质的元素。防法：DESIGN.md/约束集管合规（Type A），**方向锁管不跑偏（Type B 删除理由必须含“不破坏 {阶段3方向产物}”）**。
   - **减法 prompt（换行处即变量；中文见括号）**：

```text
Look over this design and ask yourself what really needs to be there.
For every element you propose to remove, state the reason: which constraint it
violates, or which content necessity it fails to serve. No reason = keep it.
- Remove gradients, glows, and unnecessary containers
- Remove random colors and highlights on text
- Remove labels and empty space where images already communicate the info
- Prefer native components over custom buttons and text fields
- Simplify the layout into an image-centric grid
- Aim for a truly minimalist aesthetic
Do NOT remove elements that carry the chosen direction's personality
({阶段3方向产物}) unless they serve no content purpose.

（审视这个设计，问什么才是真正必须存在的；每个要删的元素说明理由——违反哪条约束或没服务哪个内容必要性，说不出理由就保留；去掉渐变/发光/多余容器、随机高亮、图片已传达的冗余标签、自定义控件换原生；但禁止删承载 {阶段3方向产物} 个性的资产，除非它们不服务任何内容目的）
```

**产物格式**：

```
校验结果: PASS / FAIL
机器扫描: 色值10个全在约束白名单 ✅ | emoji 0 ✅ | 字重 400/500 ✅ | 圆角 999/8/16 ✅ | 渐变 0 ✅
FAIL 项: {约束3: 品牌色面积超8% | 修正: 回环节2 收紧点缀色规则}
```

**资源调用**：桶契约可测特征（V 规则·主·按桶，经 `design_tokens`）/ Kami 三查（V 规则·主，仅 warmpaper 与文档排版桶）/ 自评四维（V 规则·主）/ design-qa-checklist（V 规则·A）/ Zine 风格一致性（V 规则·B）/ 构图 11 项验收（V 规则·B，poster-compositions.md）/** 视觉迭代/审美投诉任务优先读 ui-quickfix.md（V 规则·次·源自 Waza /ui，产物已存在时的方向锁 + grep sibling + native exception + Aesthetic Review）** / **logo/icon 任务必读 design_patterns.md Part 4 图形质量底线（V 规则·次：GitHub 源优先，本地存档兜底）**。

**四段校验分层（每层管的东西不同，全跑）**：
1. **机器层**：`design_audit`（pi 的 design-router extension / DSH 的 my-agent 预设插件，同源工具）跑可机器判定的 slop gates + 色值/emoji/字重/圆角/渐变扫描（合并了环节 4 机器扫描与 hallmark 机器子集）+ **动效 EM-* 子集**（grep 可查：EM-1 `transition: all` / EM-2 入场 `scale(0)` / EM-3 入场 `ease-in` / EM-4 刻意动画用内置 `ease-out` / EM-5 UI 时长 >300ms 无理由 / EM-6 keyframes 用于 toast/toggle 等快速触发 / EM-7 动 width/height/margin/padding/top/left / EM-8 缺 `prefers-reduced-motion` / EM-9 hover 无 `(hover:hover) and (pointer:fine)` 门控 / EM-10 锚定弹层 `transform-origin: center` / EM-17 `will-change` 用在非合成属性（只应用 transform/opacity/filter）；来源 emilkowalski/skills `skills/review-animations/STANDARDS.md`（勿写成裸 `STANDARDS.md`——该仓根目录无此文件），需精确值直引时读 ~/Desktop/DSH/Chat/Design-Agent/… 或 https://github.com/emilkowalski/skills/blob/main/skills/review-animations/STANDARDS.md）。**机器实现映射**：EM-2/EM-3/EM-5/EM-17 为 design_audit 独立 gate；EM-1 由 gate 10 覆盖、EM-7 由 gate 14 覆盖、EM-8 由 gate 27 覆盖（同语义不重复输出）；EM-4/6/9/10 为 grep 自查。**编号段位**：EM-1~EM-10 + EM-17 为机器层，EM-11~EM-16 为视觉层自查号；新增机器 gate 从 EM-18 起往后追加，不改既有号
2. **品牌层（按桶）**：warmpaper → Kami 三查（取色 R≥G>B / 品牌色面积 ≤5% / 页面密度 60-80%）；其余桶 → 该桶契约的可测特征 + accent 面积 ≤5%
3. **视觉层**：hallmark slop-test 58 gates 全量（V 规则·次·软依赖——机器子集已由第 1 层跑，视觉/上下文类由模型按 slop-test.md 自查：gate 6/8/28/29/31/32/35/36/44/45/52-54/56/57）+ **动效视觉自查**（EM-11 频率档匹配——高频区是否仍有动画 / EM-12 目的能否命名——说不出目的即删 / EM-13 crossfade 是否干净（脏则 blur(2px)<20px 遮盖）/ EM-14 stagger 30–80ms 节奏 / EM-15 退出路径与进入对称 / EM-16 慢放验证——2–5× 或 DevTools 动画检查器看缓动/原点/同步）；A 分支 hero/首屏可加构图 11 项自查（poster-compositions.md，与 gates 去重：焦点/主次比例/留白帮助阅读）
4. **UX 层**：design-qa-checklist（导航/状态/反馈可用性）

**退化链**：脚本检查 → 取色器 + 目测 → 三条检查规则人脑执行。

---

## 交付收尾与职责边界（环节 4 达标后）

**环节 4 达标即视为设计完成，进入收尾**，不再向下滑入开发：

- **交付物**：设计产物（HTML 原型/demo/幻灯片/信息图/动画）+ **设计规范文档 `designs/DECISION.md`**。归档到项目 designs/ 等子目录。
- **设计规范文档（收尾必生成，硬性要求）**：每次任务收尾**必须**写 `designs/DECISION.md`，五段结构（第 5 段仅在“要转开发”时写）：
  ```
  # DECISION.md — 设计决策与页面规范
  ## 1. Brief（环节 0）      场景分支/格式/受众/目标/硬约束
  ## 2. 候选与选择理由（环节 1）  2-3 候选（token 草稿+理由）+ 用户选定项与理由
  ## 3. 页面规范/约束集（环节 2） 最终确认的 ≤10 条约束，每条带来源标注
  ## 4. 校验结果（环节 4）    design_audit 输出 + 按桶三查对照（warmpaper: Kami 三查 / 其余: 契约可测特征）+ PASS/FAIL
  ## 5. 开发交接规格（仅转开发时写）  七类字段，见下
  ```
  规范供开发交接直接用，候选理由供追溯；该文档即开发交接包的主体。
- **§5 开发交接规格的七类字段（仅“要转开发”才写，不转开发不写）**——借 design-ops `handoff-spec` 骨架（上游未装，内容已内化到本段，不另建第二个交接物）：
  1. **视觉规格**：间距/尺寸/色（写 token 名不写 hex）/字阶/圆角/阴影/响应式断点行为
  2. **交互规格**：各状态清单（default / hover / focus-visible / active / disabled / loading / error / success 中适用的）+ 动效参数（属性/时长/缓动，直接引约束集的 EM-* 数值）+ 键盘交互
  3. **内容规格**：字符上限与截断、动态内容 min/max、empty/loading/error 文案
  4. **资产交付**：字体文件、图标（SVG 命名约定）、图片分辨率与格式变体
  5. **边界情况**：最短/最长内容、各断点行为、a11y（ARIA / 键盘可达 / 读屏）
  6. **实现注记**：可复用组件、数据结构假设、API 依赖、性能注意
  7. **实现映射表（必填，仅转开发时）**：把每个可见元素映射到**可执行的实现物**，写成 markdown 表：

     | 元素 | 语义角色 | 目标项目已有实现 | 等价实现 | 状态 | 证据 |
     | --- | --- | --- | --- | --- | --- |
     | 顶部指标卡 | 指标摘要 | `Card` + `Heading` | `.metric-card` | default / loading / empty | `reference-x.html:42` |

     - **两列实现至少填一列**：目标项目没有该组件时，必须给等价实现（否则交接失去自包含性，开发照此实现会落空）。
     - **证据必须写成 `文件:行号`**，且文件在交付包内可达、行号不越界；指向文书自身时可用 `§N`。
     - **状态列必填**：default / hover / focus / disabled / loading / error / empty 中适用的那几个。（机器只在列存在但整列为空时告警，整列缺失不报——缺列靠人看）
     - **覆盖度不机器判定**（静态解析分不清布局容器与可见块，硬判必误报），交环节 4 `critique` / 盲测。
     - 写完先跑交付一致性机械核对 ——HC-9 机器能验的是**表头三串 / 两列实现至少一列 / 状态列非空 / 证据文件可达且行号不越界**（`文件:行号` 的行号段是可选的，写不写它不报错），**error 级清零再交**；它同时跑 HC-1~HC-8（引用路径可达 / 文书 vs 原型数值互斥 / 对比度可复算 / 工具归属 / 证据新鲜度 / 未定义令牌 / 验收自洽性 / 反向断言）——这些是 `design_audit` 看不到的，`design_audit` 只扫原型自己的 CSS，不比对文书与原型。

     为什么：数值对了不等于可执行。开发拿到「圆角 12 / 内边距 16」仍要自己推组件与状态——这正是盲测里 A-3「依据不可达」的形状。
  **详略分界**：产物为 HTML/CSS 时，1–2 类可直接指向源码/token 文件（不重抄数值）；产物为静态图/Figma（.fig/.pen）时才需写全精确值（即真正的 redline 场景）。
- **默认不进入开发**：设计完成 ≠ 开始开发。除非用户**显式**要求（"开始开发/实现上线/继续做下去"），否则本流程止于设计交付——不写生产代码、不搭后端、不做工程化。
- **转开发的条件与方式**：用户要求开发时，`designs/DECISION.md` 作为开发交接包（含设计文件清单），建议交给开发 Agent/流程执行；不默认自己动手写生产代码。
- **收尾动作**：确认交付物齐全归档（designs/）+ DECISION.md 已生成 → 极简总结（做了什么、caveats、下一步可选方向，含"如需开发可转交"）。
