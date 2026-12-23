# 资源注册表 — 三维索引

> **个人路径声明**：本文件（及 workflow.md / 台账）中的 `~/Desktop/Design/...`、`~/resources/design-references.md` 等路径为**个人参考资产引用**（精确来源可复现设计），公开仓库会暴露目录结构但**不含资产内容**；clone 使用需自备对应目录，缺失时按各条退化链兜底。

**维度**：`角色`（R调研源 / C约束模板 / E执行工具 / V校验标准）× `形态`（直引 / 转译 / 规则 / 工具）× `层级`（主 / 次 / 兜底）+ 适用场景 + **退化链** + **精确来源** + **风格桶**（R 角色调研源标注）。

**查法**：`[分支] × [环节] → 找对应格子`。主层级必查，次按需，兜底无匹配才查。
**填法**：新增资源先登记再使用；一条资源可占多行（每行一个格子），但每行只占一格。
**装前规则**：新增资源必须六栏全填（含**精确来源**——URL/仓库/本地路径，禁止只写名称）；与现有资源**同型**（同角色+同形态+同场景）的不装；站不住位置的不装。
**来源规则**：所有资源必须带可复现来源——换电脑后按来源（URL/仓库/路径）可精确找到，禁止仅凭名称。

> **本文件只存共通定义**（资源是什么、怎么用、来源在哪）。本机是否安装、装在哪、版本哈希 = 机器状态，由 skill-router 扫描登记（`catalog.sh matrix` → 私有 inventory 仓库），不写进本文件。
> **本表是资源台账的唯一真源。** 任何消费本表的检索能力都从它派生；若某实现需要生成物（如 JSON 索引），由该实现的构建脚本从本表生成，**禁止手改生成物**。构建命令与实现位置见 `tools.md`。个人台账（`~/resources/design-references.md`）与本表不是同一层，不互相写入。

---

## 风格桶（反同质化索引，环节 1 必用）

`design_route <需求特征>` 按需求返回推荐桶组合（主桶必查 + 次桶按需）；3 候选必须来自 ≥2 个不同桶，refero 等真实产品库每桶只算 1 个候选；候选产出后调 `design_diversity` 机器校验差异度（色相/字体/来源），PASS 才展示，FAIL 回炉。

| 桶 | 视觉特征 | 代表资源 | 查询指引（桶内无 registry 资源时） |
| --- | --- | --- | --- |
| **minimal** 极简现代 | 干净留白/几何/现代无衬线 | refero、VoltAgent、Beautiful UI、Aceternity、21st.dev、minimal.gallery、vibeprompts、Watermelon UI | — |
| **editorial** 编辑杂志 | 网格/衬线/印刷感/克制 | orange-line-illustration、Poster House、Studio Dumbar | kami 编辑向；zine 编辑族 |
| **darktech** 暗色科技 | 深底/霓虹/终端/仪表盘 | Linear、Ghostty | 桶契约 `assets/tokens/darktech.css`；refero 搜暗色工具类产品 |
| **warmpaper** 暖纸人文 | 暖底/书卷气/克制排版 | kami-skeleton、kami-spec、Tw93 博客 | 桶契约 `assets/tokens/warmpaper.css`；本地 kami-design-principles |

> 风格桶从 8 收敛到 4：`bold` / `liquid` / `retro` 已下线（撞色、液态、复古的三个桶契约与路由同步删除，见 ADR-0002）。反同质化的「≥2 个不同桶」只在上面 4 个桶里数。

**附加配色层 `dataviz`（不算风格桶）**：图表 / 规格表 / 信息密度那一层。不算桶、不进 ≥2 桶计数、不参与 `design_diversity` 的跨桶判定；`design_tokens dataviz` 仍可单独取它的色板与高密度刻度，数据类需求由 `design_route` 附带这一层（不占主/次桶位）。代表：SaasUI Dashboard、BoardUI、Dash UI；查询指引 `references/macrostructures/04-stat-led.md`。

**需求路由表**（`design_route` 内建，需求特征关键词 → 主/次桶）：

| 需求特征 | 主桶（必查） | 次桶（按需） |
| --- | --- | --- |
| logo / app icon / 品牌图形 | minimal | editorial、darktech |
| SaaS / 落地页 / 工具 / product / startup | minimal | darktech、editorial |
| AI / agent / chat / 对话 / 智能 / copilot | minimal | darktech、editorial |
| 数据 / dashboard / 仪表盘 / analytics / 报表 | minimal | darktech |
| 文档 / docs / 内容 / article / 博客 / 阅读 | editorial | warmpaper、minimal |
| 海报 / poster / 品牌 / brand / 营销 / 视觉 | editorial | minimal、darktech |
| 电商 / ecommerce / 商城 / shop / 零售 | minimal | warmpaper、editorial |
| 演示 / ppt / slides / deck / 提案 | editorial | minimal、warmpaper |
| 移动 / mobile / app / ios / android | minimal | darktech、editorial |

> 数据 / 仪表盘一组额外带 `palette: dataviz`（附加配色层，不占主/次桶位）。

**空桶/弱桶规则**：`design_route` 输出自动标注桶健康（🟢 健康≥2 源 / 🟡 弱桶=1 源 / 🔴 空桶=0 源）。空桶不报错，改用 `bucketNotes` 查询指引兜底（hallmark 主题/本地资产/相邻桶）；路由表保留空桶条目（可能补回），标注 🔴 提醒。**弱桶优先补源**：新增参考网站时先补弱桶/空桶，再考虑健康桶。

## 质量规则（后验降权，非审美）

资源 `quality` 字段（优/良/中/差/未评估）由**客观信号**决定——提取是否成功、候选是否"未验证"、环节 4 回炉次数、网站可达性。**禁止以用户选择打分**（审美主观）。质量记录落**本地文件、不入 git**（位置见 `tools.md`），任务收尾（环节 4 后）写入；环节 1 由检索能力消费（质量排序、差质沉底、桶代表排除差质源）。

## 维护协议（增删改必走）

| 动作 | 步骤 | 必做校验 |
| --- | --- | --- |
| **增** | 六栏登记 + 打风格桶（仅风格候选资源）+ 挂 routes + 同步台账 | 跑 `design_route` 确认路由命中新桶 |
| **删** | 移除资源 + 清 routes/logoExtra/quality 引用 + 台账 | **跑 `design_route` 查桶健康**——该桶变空/变弱时按空桶规则处理 |
| **改** | 改来源/层级/桶归属 + 更新台账 | 桶归属变了 → 重跑 `design_route` 确认路由；来源变了 → 重置 quality 为未评估 |

**版本号写入规范（防腐烂）**：不写死第三方 CLI 的当前版本——统一写「已装，版本自检 `<cmd> --version`」。确需记录版本时，必须绑日期并标「当时」作历史证据，不得读作当前状态。

> **路由短名单是各仓库自有策划**：本仓库 `ROUTES`（`scripts/build-registry.mjs`）只收「`主` 层级 + 需求特征命中项」，是策划结果而非全量索引（全量目录是本文件）。**不追求与 DSH 侧一致**；跨仓回流只回流**资源行与通用规则**，路由各自主张。

改**技能树任一文件**（`registry.md` / `workflow.md` / `ui-quickfix.md` / `SKILL.md` …——共享件也算）后都要重跑 `node extensions/design-router/scripts/build-registry.mjs`（或 `/design-router reload`）同步 registry.json / manifest.json 指纹；禁止手改这两个生成物。改完还要重装各平台副本：`./install-design-router.sh --all-platforms`（**各平台副本由脚本按自身 TARGETS 分发；共享层 `~/.agents/skills/design-mode` 是真身，各 agent 侧可能是软链，数「要更新几处副本」时别重复计**）。

---

## R 调研源（环节 1：真实产品/作品，回答"别人怎么做的"）

| 资源 | 形态 | 层级 | 适用场景 | 退化链 | 精确来源 |
| --- | --- | --- | --- | --- | --- |
| refero Styles 网站（真实产品设计系统，150K+ 屏幕，网页浏览） | 转译 | 主 | APP / 网页 / Mac | → 用户参考库候选池（台账+registry）→ web_search | 网站 `https://styles.refero.design/`（SPA，需真浏览器；无浏览器能力则用搜索探测 + 精确提取工具验证升级，或人工） |
| Zine 风格库（52 个 AI 海报技能风格配方） | 转译 | 主 | 海报 / 杂志 | → 本地文件直读（无退化） | 本地目录 `~/Desktop/Design/zine-style-references/`（上游合集 README + 样图）；上游合集 `https://github.com/tluy/skill-zine-summary` |
| 海报构图词典（32 种构图：焦点/平衡/几何骨架/动势/分割/网格/图文关系/破格节奏；每条含视线路径/适合/避坑/提示词标签/双渲染；+ 11 项验收清单） | 转译 | 次 | 海报（构图候选池：按内容量×情绪选主构图） | → 本地文件直读（无退化） | 本地 `references/poster-compositions.md`（本 skill 参考文件）；提炼自 Adrian Punk《AI 做海报、HTML 构图手册》上/下册：`https://x.com/i/article/2092171190270087168` / `https://x.com/i/article/2092639663274233856`；上游源自 Müller-Brockmann《Grid Systems》、格式塔理论、Lupton/Samara——二手合成源，精确引用回查原书 |
| Poster House（纽约海报博物馆：展陈海报与馆藏印刷品；Tiempos 衬线 + Futura 展示字，海报即历史的策展视角） | 转译 | 次 | 海报 / 杂志 / 印刷品（印刷网格与策展版式） | → 官网浏览 → web_search | 官网 `https://posterhouse.org/` |
| Flashbak（复古文化档案站：老广告/老照片/旧物剪报，"Everything Old Is New Again"；PT Sans 黑白底 + 青绿点睛） | 转译 | 兜底 | 海报 / 杂志（复古档案、拼贴、旧印刷质感） | → 官网浏览 → web_search | 官网 `https://flashbak.com/` |
| Studio Dumbar（荷兰品牌工作室：实验性字体排印与高饱和配色，DEPT 旗下） | 转译 | 次 | 海报 / 品牌图形 / 网页（撞色大胆、实验排印） | → 官网浏览 → web_search | 官网 `https://www.studiodumbar.com/` |
| VoltAgent awesome-claude-design（68 个真实产品 DESIGN.md 合集） | 直引 | 次 | 网页 / Mac | → 仓库直读 | `https://github.com/VoltAgent/awesome-claude-design` |
| dembrandt（URL→设计 token 提取 CLI：真浏览器渲染读 computed styles，产颜色/字体/间距/圆角/阴影/动效/组件 + DESIGN.md/DTCG/Tailwind/WCAG 多格式） | 工具 | 主 | APP / 网页 / Mac（环节 1 候选验证升级路径：需精确 token 直引 / JS 重站点 / hallmark_study_fetch 或 defuddle 不足时） | → 快验（零依赖）→ 文本抽取 → web 搜索 / 人工核对 | npm 全局 `dembrandt`（MIT；已装，版本自检 `dembrandt --version`、用法自检 `dembrandt --help`；如不在 PATH，按其全局 bin 目录调用）；仓库 `https://github.com/dembrandt/dembrandt`；官网 `https://dembrandt.com/` |
| Beautiful UI（AI-native 界面范式） | 转译 | 次 | APP | → 官网浏览 → web_search | `https://beautifului.dev/`（原 `.ai` 域名已失效） |
| Aceternity UI（落地页组件/区块范式） | 转译 | 次 | 网页 | → 官网浏览 → web_search | `https://ui.aceternity.com/` |
| 21st.dev（shadcn/ui 组件市场） | 转译 | 次 | 网页 | → 官网浏览 | `https://21st.dev/` |
| The Component Gallery（**60 组件 × 95 设计系统 × 2,671 例**的横向对照库） | 转译 | 次 | 通用（组件级任务：先看「同一个组件各家怎么做」再定约束） | → 官网浏览 → web_search | 官网 `https://component.gallery/` |
| minimal.gallery（极简网页灵感） | 转译 | 兜底 | 网页 | → web_search | `https://minimal.gallery/` |
| Uiverse Galaxy（组件/按钮素材） | 直引 | 兜底 | 网页 | → 本地克隆 grep | `https://uiverse.io/` |
| orange-line-illustration（纽约客风编辑插画风格） | 转译 | 次 | 海报 / 杂志 | → 技能本地文件 | skill 仓库 `https://github.com/orange2ai/orange-line-illustration.git` |
| unDraw（开源插画库：可改主色的 SVG；**免费商用且无需署名**） | 直引 | 次 | 网页 / 杂志插图（落地页特性图、空状态图） | → Storyset（免费用**须署名**）→ 人工绘制 / 诚实占位 | 官网 `https://undraw.co/`；授权 `https://undraw.co/license`（**禁** ML 训练 / 整包再分发 / 做同类集成） |
| Unsplash（免费照片库：**可商用、无需署名**） | 直引 | 次 | 网页 / 海报 / 杂志（实景照片） | → Pexels → 诚实占位（灰块 + 说明） | 官网 `https://unsplash.com/`；授权 `https://unsplash.com/license`（已核实：免费商用、无需署名；**禁**未做显著修改即转售、禁用它拼同类/竞争服务） |
| Pexels（免费照片/视频库：中文界面，**可商用、无需署名**） | 直引 | 兜底 | 网页 / 海报 / 杂志 | → 诚实占位 | 官网 `https://www.pexels.com/`；授权 `https://www.pexels.com/license/`（已核实：可免费用与修改；**禁**让可识别人物出现在负面/冒犯语境、禁转售未修改副本、禁暗示代言、禁在同类素材平台再分发、禁作商标/商号） |
| Lucide（图标库·首选） | 直引 | 兜底 | 通用 | → CDN 直引（无退化） | `https://lucide.dev/`；CDN `https://unpkg.com/lucide-static@latest/icons/<name>.svg` |
| Heroicons（图标库·补充） | 直引 | 兜底 | 通用 | → CDN 直引 | `https://heroicons.com/`；`https://cdn.jsdelivr.net/npm/heroicons@latest/24/outline/<name>.svg` |
| Reicon（图标库·补充·多框架/双字重/MCP） | 直引 | 兜底 | 通用 | → CDN 直引（无退化）→ MCP 搜索 | `https://reicon.dev/`；CDN `https://unpkg.com/reicon/cdn/reicon.js`；npm `reicon-react`/`reicon-mcp`（MCP 搜索） |
| Iconify（图标聚合层：一套语法 + 一个 API 覆盖主流开源图标集，**30 万+ 图标**；框架 MIT） | 直引 | 次 | 通用（需要「任意图标集统一调用」时；比逐库引入省事） | → 单库直引（Lucide / Heroicons / Reicon） | 官网 `https://iconify.design/`；API `https://api.iconify.design/`；框架仓库 `https://github.com/iconify/iconify`（MIT） |
| IconPark（字节跳动图标库：**Apache-2.0**，可调粗细/风格，国内可用） | 直引 | 兜底 | 通用（国内项目 / 需要统一线宽时） | → 官网复制 → Iconify（兜底） | 官网 `https://iconpark.oceanengine.com/`；仓库 `https://github.com/bytedance/IconPark`（Apache-2.0） |
| SVG Repo（**50 万+** 开源 SVG 图标/矢量搜索） | 直引 | 兜底 | 通用（要搜"某个具体图形"时） | → Iconify（成套图标）→ Lucide | 官网 `https://www.svgrepo.com/`；授权 `https://www.svgrepo.com/page/licensing/`（已核实：默认 "SVG Repo License" 免署名可 remix，**禁**以类似本站的方式再分发/转售；**站内条目逐条授权不同，用时按图标页标注核对**） |
| Google Fonts（字体源） | 直引 | 兜底 | 通用 | → CDN 直引 | `https://fonts.google.com/` |
| 思源黑体 / 思源宋体（Adobe Source Han：**SIL OFL 1.1**，中文正文/标题最稳的开源字族） | 直引 | 次 | 通用（**中文字族必须显式引入**时首选 —— 见 workflow.md 环节 3 的 CJK 实测规矩） | → 霞鹜文楷（人文向）→ 系统字体栈（气质不可控） | 仓库 `https://github.com/adobe-fonts/source-han-sans`（LICENSE.txt = SIL OFL 1.1）；宋体 `https://github.com/adobe-fonts/source-han-serif` |
| 霞鹜文楷 LXGW WenKai（**OFL-1.1**，基于 FONTWORKS Klee One 衍生：楷体、人文向） | 直引 | 兜底 | 通用 / 海报 / 杂志（楷体标题、书卷气） | → 思源宋体 → 系统楷体（气质不可控） | 仓库 `https://github.com/lxgw/LxgwWenKai`（OFL-1.1） |
| Hero Patterns（SVG 背景纹理） | 直引 | 兜底 | 通用 | → 官网复制 | `https://heropatterns.com/` |
| CSS 渐变工具 | 直引 | 兜底 | 通用 | → 官网 | `https://cssgradient.io/`（或同类） |
| Coolors（调色板生成器：**免费档可用**，含配色方案库与对比度检查；Pro 付费） | 工具 | 兜底 | 通用（环节 2 定色板时的探索工具） | → 官网直接用 → 手写 `oklch()`/`hsl()` 令牌 | 官网 `https://coolors.co/`（已核实免费档功能：生成 5 色板 / 1 万+ 现成配色 / 存 10 个色板；Pro 解锁 AI 与无限存档） |
| DESIGN.md 格式规范（Google spec） | 直引 | 次 | 通用 | → 仓库直读 | 参考实现 `https://github.com/google-labs-code/design.md`（原聚合站 `getdesign.md` 域名已失效：HTTPS 不可用、HTTP 302 到裸 IP，勿再引用） |
| Liquid Gooey（React 液态 UI 效果库：Morph 粘性融合/果冻形变/接触溶解 + Move 液态拖尾） | 转译 | 次 | 网页动效（液态/粘性/果冻效果） | → 官网 demo 浏览 → web_search | 官网 `https://gooey.jakubantalik.com/`；npm `liquid-gooey`；仓库 `https://github.com/Jakubantalik/Libraries` |
| transitions.dev（30+ UI 过渡动画范式库：卡片缩放/数字弹跳/菜单折叠/3D 倾斜/Toast…） | 转译 | 次 | 网页动效（UI 过渡/微交互） | → 官网复制 → web_search | `https://transitions.dev/`（含 agent skill 集成） |
| Codrops（前端创意出版物：教程 + 可跑 demo，偏动效/交互/WebGL） | 转译 | 兜底 | 网页动效 / 通用（找"这个效果怎么做"的思路与实现） | → 官网浏览 → web_search | 官网 `https://tympanus.net/codrops/`（2009 年至今；已核实为教程+demo 出版物） |
| vibeprompts.dev（Tailwind 营销区块库：Auth/Pricing/Features-Bento/Hero/CTA/Stats/Nav） | 转译 | 兜底 | 网页（Tailwind 区块，与 Aceternity/21st.dev 同型） | → 官网浏览 → web_search | `https://vibeprompts.dev/` |
| Recent Design（近期网页设计灵感） | 转译 | 次 | 网页 / 通用 | → web_search | `https://recent.design/` |
| Awwwards（获奖网站评选，含 /websites 子页） | 转译 | 次 | 网页 / 通用 | → web_search | `https://www.awwwards.com/` |
| SiteInspire（精选网页设计） | 转译 | 次 | 网页 / 通用 | → web_search | `https://www.siteinspire.com/` |
| Landbook（落地页灵感画廊） | 转译 | 次 | 网页 / 落地页 | → web_search | `https://land-book.com/` |
| One Page Love（单页网站灵感） | 转译 | 次 | 网页 / 单页 | → web_search | `https://onepagelove.com/inspiration` |
| Lapa Ninja（7300+ 落地页案例） | 转译 | 次 | 网页 / 落地页 | → web_search | `https://www.lapa.ninja/` |
| Muzli（设计灵感聚合 hub） | 转译 | 次 | 网页 / 通用 | → web_search | `https://muz.li/` |
| Inspora（设计灵感） | 转译 | 兜底 | 网页 / 通用 | → web_search | `https://www.inspora.design/` |
| Logggos（Logo 灵感） | 转译 | 次 | logo / App Icon / 品牌图形 | → logo-design-patterns → 上游仓库 | `https://www.logggos.club/` |
| LogoArchive（历史 Logo 档案） | 转译 | 次 | logo / 品牌图形 | → logoinspo → logo-design-patterns | `https://www.logo-archive.org/` |
| Logoinspo（1200+ Logo 灵感） | 转译 | 次 | logo / App Icon | → logo-design-patterns | `https://www.logoinspo.com/` |
| Logosystem（1300+ Logo 含动效） | 转译 | 次 | logo / 动效 logo | → logoinspo → logo-design-patterns | `https://logosystem.co/` |
| Logobook（世界顶级 Logo 符号集） | 转译 | 次 | logo / 品牌图形 | → logo-archive → logo-design-patterns | `https://logobook.com/` |
| Footer（页脚设计画廊） | 转译 | 次 | 网页 / 页脚组件 | → 官网浏览 → web_search | `https://www.footer.design/` |
| CTA.gallery（Call-to-Action 灵感） | 转译 | 次 | 网页 / CTA 组件 | → 官网浏览 → web_search | `https://www.cta.gallery/` |
| Navbar Gallery（导航栏设计） | 转译 | 次 | 网页 / 导航组件 | → 官网浏览 → web_search | `https://www.navbar.gallery/` |
| Supahero（Hero 区块库） | 转译 | 次 | 网页 / Hero 组件 | → 官网浏览 → web_search | `https://supahero.io/` |
| ThreeUI（Three.js 3D 组件/着色器） | 转译 | 次 | 网页 / 3D 组件 / C2 动效 | → 官网浏览 → web_search | `https://threeui.com/browse` |
| Design Spells（设计细节/微交互） | 转译 | 次 | 网页 / 微交互细节 | → 官网浏览 → web_search | `https://designspells.com/` |
| Mobbin（真实 APP 截图库，iOS/Android） | 转译 | 主 | APP / 移动端（A1 重点） | → refero → web_search | `https://mobbin.com/discover/apps/ios/latest` |
| loadmo.re（移动端网页设计归档） | 转译 | 兜底 | 移动端网页 | → web_search | `https://loadmo.re/` |
| UiPedia（设计资源/工具导航） | 转译 | 兜底 | 通用（找设计工具/资源时） | → web_search | `https://www.uipedia.design/` |
| Dribbble 案例（单页链接，具体设计稿） | 转译 | 兜底 | 网页（单案例参考） | → 灵感库聚合 | `https://dribbble.com/` |
| Watermelon UI（开源 React UI 平台：动效组件/区块/Showcases/模板；含 llms.txt/sitemap/OpenAPI/MCP 机器可读入口） | 转译 | 兜底 | 网页（React 组件/区块库；agent 友好机器接口） | → 官网浏览 → web_search | `https://ui.watermelon.sh/`；MCP `https://mcp.watermelon.sh/`；仓库 `https://github.com/WatermelonCorp/watermelon-platform` |
| beUI（React/Next 动效组件库：Framer Motion + shadcn 分发，spring 动效组件/动态岛/磁吸按钮/morphing 弹窗/弹幕 Tab 等） | 转译 | 次 | 网页动效（spring 动效组件；可用 `shadcn add @beui/*` 直接装） | → 官网浏览 → web_search | `https://beui.dev/` |
| BoardUI（React 仪表盘设计系统：72 组件/17 数据图表/8 模板/400+ token；专攻 agentic interface + TanStack Table + React Aria） | 转译 | 次 | 网页（dashboard/数据密集/agentic 界面） | → 官网浏览 → web_search | `https://www.boardui.com/`（商业项目，含 BoardUI Pro 付费档） |
| Linear（高端极简暗色设计系统：近黑 #010102 + 表面阶梯 #0f1011→#191a1b + hairline，单色薰衣草蓝 #5e6ad2，专有 Linear Display/Mono 负字距；Google DESIGN.md spec） | 转译 | 次 | 网页 / APP（暗色高端 SaaS/软件工具；darktech 桶高端极简标杆） | → shadcn DESIGN.md 直读 → web_search | `https://www.shadcn.io/design/linear`（来源 linear.app） |
| Ghostty（终端暗色：真实开发者终端，GPU 渲染，monospace；Warp 同型） | 转译 | 次 | 网页 / 桌面（终端/开发者工具暗色；darktech 桶终端气质） | → 官网浏览 → web_search | `https://ghostty.org/`（⚠️ SPA 抓取失败，属性级借用，未验证） |
| SaasUI Dashboard 模式库（131 个真实 SaaS 产品 dashboard 截图 / 74 家：Linear/Mixpanel/PostHog/Sentry/HubSpot/Amplitude 等；dataviz 真实产品视觉候选） | 转译 | 次 | 网页（dashboard/数据密集/真实产品参考） | → 官网浏览 → web_search | `https://www.saasui.design/pattern/dashboard` |
| Dash UI（多框架 dashboard 设计系统：React/Svelte/Web Components，dark-first 蓝 accent 高数据密度，含 tokens/AGENTS.md/visual-regression 测试；破 React 单一绑定） | 转译 | 次 | 网页（dashboard 设计系统；dataviz 范式+约束两用） | → GitHub 直读 → 官网浏览 | `https://github.com/webbertakken/dash-ui` |
| Tw93 博客（个人技术随笔站：暖纸底 + 宋楷混排 + 克制的卡片列表；Kami/妙言作者的个人站点） | 转译 | 次 | 文档 / 博客 / 阅读（暖纸人文、书卷气、克制排版） | → 官网浏览 → web_search | 官网 `https://tw93.fun/` |
| Blobmaker（有机 blob 形状生成器：拖滑杆实时形变粘性形状，全圆角胶囊控件；现属 Haikei.app） | 转译 | 次 | 网页动效 / 通用（液态/粘性形状、有机 blob 参考） | → 官网浏览 → Haikei 同族生成器 | 官网 `https://www.blobmaker.app/`（z creative labs 出品） |

## C 约束模板（环节 2：规则/令牌，回答"我们怎么做"）

> **C·桶契约（本 skill 自带资产 · 不占 registry 资源条目，扩池不影响它）**：`assets/tokens/<bucket>.css` × 5（各 37 个变量 + `.ds-btn`/`.ds-card`/`.ds-field`）+ `assets/signature.json`（5 份 × 字体对 / 色派 / 留白档 / 标志手法 + `source` + 可测特征）。**字号 / 圆角 / 时长 / 曲线不在 CSS 里手写**：CSS 只声明 `--pick-*` 推导参数，值由 `tools/lib/value-domain.mjs` 的封闭值域算出（见 ADR-0002）。形态=直引 / 层级=主 / 适用场景=所有桶。**只能经 `design_tokens <bucket> [--parts color,type,space,components]` 取片段**（单桶 ≤120 行），assets 本身不进上下文。退化链 → 用户资产 token / 选定候选 DESIGN.md 手写 33 变量 → Kami 骨架（仅 warmpaper 与文档排版桶）。

| 资源 | 形态 | 层级 | 适用场景 | 退化链 | 精确来源 |
| --- | --- | --- | --- | --- | --- |
| Kami 约束骨架（十条不变量 + 设计令牌） | 规则 | 主 | 通用排版（warmpaper 与文档排版桶优先；环节 2 改由桶契约落约束，不再全场景常驻） | → Kami 轻量版 README → 十条不变量心法手动应用 | 本地目录 `~/Desktop/Design/kami-design-principles/`（README.md + design-tokens.css，自 kami 技能 references/design.md 提取） |
| Kami 完整设计规范 | 规则 | 主 | 文档 / 网页 | → 本地文件直读（无退化） | skill 仓库 `https://github.com/tw93/Kami`（规范在 `references/design.md`） |
| Zine 风格族配方（从风格库提炼的色板/质感/排版规律） | 转译 | 主 | 海报 / 杂志 | → style-families.md 直读 | 本地 `~/Desktop/Design/zine-style-references/style-families.md`（⚠️ 该文件是提炼资产，可能未生成——需要时从上游 52 skill README 提炼） |
| 海报构图词典 · 落地页子集（单屏构图约束：03 三分法 / 05 大留白单点 / 13 Z 型 / 16 左右分屏 / 17 上下分屏 / 25 满版主视觉 / 26 大字主导 / 27 图上叠字 / 02 非对称平衡；页面级结构仍用 Hallmark 宏结构，两层正交：宏结构管页面区块节奏，词典管单屏画面组织） | 转译 | 次 | 网页 / 落地页（hero 与首屏的单屏构图；环节 2 约束转译 + 环节 4 视觉自查）。**A3 Mac 桌面应用有意不挂**——构图词典面向"单屏画面组织"（海报/网页首屏），Mac 应用是窗口内多面板布局，属 Hallmark 宏结构管辖，两者不重合 | → 本地文件直读（无退化） | 本地 `references/poster-compositions.md`（本 skill 参考文件）；提炼自 Adrian Punk《AI 做海报、HTML 构图手册》上/下册：`https://x.com/i/article/2092171190270087168` / `https://x.com/i/article/2092639663274233856`；上游源自 Müller-Brockmann《Grid Systems》、格式塔理论、Lupton/Samara——二手合成源，精确引用回查原书 |
| DESIGN.md（选定参考的设计系统文件） | 直引 | 主 | APP / 网页 / Mac | → refero 网站网页浏览拿 → 仓库直读（VoltAgent 合集） | refero 网站（见上）；`https://github.com/VoltAgent/awesome-claude-design` |
| dembrandt 萃取产物（`--design-md` → google-labs 规范 DESIGN.md；`--dtcg` → W3C DTCG tokens） | 直引 | 次 | APP / 网页 / Mac（选定候选验证后的约束素材，等同 refero 网站 DESIGN.md，可回填参考台账） | → refero 网站网页浏览拿 DESIGN.md → 仓库直读（VoltAgent 合集） | 本地运行 `dembrandt <url> --design-md --save-output` 落盘 `output/<domain>/`；仓库 `https://github.com/dembrandt/dembrandt` |
| design-md-skill（Google spec 生成器） | 工具 | 主 | APP / 网页 / Mac（约束生成） | → 手动写约束集（遵循 workflow.md 格式） | skill 仓库 `https://github.com/s-a-s-k-i-a/design-md-skill`；CLI `@google/design.md`（npm） |
| huashu-design 设计哲学（20 条，含反 AI slop） | 规则 | 次 | 网页 / 通用 | → 技能本地文件 | skill 仓库 `https://github.com/alchaincyf/huashu-design` |
| brand-guidelines / theme-factory（anthropics） | 规则 | 兜底 | 通用 | → 手动应用品牌准则 | `https://github.com/anthropics/skills` |
| logo-generator 设计模式库（8 条参数化原则 + 构图模式 + 检查清单） | 规则 | 次 | logo / App Icon / 品牌图形 | → 上游仓库 → 原则人工应用 | 源 `https://github.com/op7418/logo-generator-skill`（`references/design_patterns.md`）；不可达时读本地存档 `~/Desktop/Design/logo-generator-references/design_patterns.md` |
| logo-generator 背景风格库（12 种展示背景规格：色值/噪点/纹理/氛围/饱和度） | 转译 | 次 | 海报 / 展示图 / logo showcase 背景 | → GitHub 直读 → 本地兜底 | 源 `https://github.com/op7418/logo-generator-skill`（`references/background_styles.md`）；不可达时读本地存档 `~/Desktop/Design/logo-generator-references/background_styles.md` |
| logo-generator WebGL 动态背景规格 | 规则 | 兜底 | 网页动态背景 / C2 动效 | → GitHub 直读 → 本地兜底 | 源 `https://github.com/op7418/logo-generator-skill`（`references/webgl_backgrounds.md`）；不可达时读本地存档 `~/Desktop/Design/logo-generator-references/webgl_backgrounds.md` |
| hallmark anti-patterns 约束集（反 AI 生成禁忌：默认字体/渐变文字/emoji 图标/编造指标/假 chrome/标题斜体/transition-all/重绘 UI chrome…） | 规则 | 次 | 网页 / 通用（去 AI 味**前置约束**，环节 2 常驻，产出前转译进约束集） | → 本地 `references/anti-patterns.md` 直读（基线见 MIRROR.md） | 上游 `https://github.com/nutlope/hallmark`；本地抄本 `references/anti-patterns.md`（逐字节相同，见 MIRROR.md） |
| hallmark genre 允许/禁止清单（editorial / modern-minimal / atmospheric / playful 各自的允许项与禁止项） | 规则 | 次 | 网页 / 通用（按 genre 信号加载对应文件） | → 本地 `references/anti-patterns.md` 直读（基线见 MIRROR.md） | 上游 `https://github.com/nutlope/hallmark`；本地抄本 `references/genres/*.md`（见 MIRROR.md） |
| interfaces cheat-sheet 约束集（数值/配方级 craft：只用 woff2 / 语义 token 分层（禁按外观命名/跨角色复用）/ 按钮按压 0.95-0.98 / 图标 cross-fade / hit-area 24-44-40 / hover 包 @media (hover:hover) / text-wrap balance+pretty / 逻辑属性 / 智能标点 / 文案动词开头+每流程一词 / 对比度按实际渲染背景） | 规则 | 次 | 网页 / 通用（细节级 craft，环节 2 转译；机器子集已由 design_audit 的 CS-* 检查覆盖） | → 官网直读（静态文档） → 人工应用 | 官网 `https://interfaces.dev/cheat-sheet`；机器子集（pi/DSH 同源）`https://github.com/haohaiHuang/Design-mode`（`tools/lib/cheat.mjs`） |
| Fluid Functionalism（动效设计哲学/约束：动效服务于功能目的「motion is information, not decoration」，spring 三分级/近场 hover/字体权重过渡/可访问性/Radix-Base UI） | 规则 | 次 | 网页动效（动效原则/纪律——不贡献视觉「候选方向」，只定「为什么动/怎么动」；C2 环节 2 约束） | → GitHub 直读（`skills/review-animations/STANDARDS.md`） → 官网直读（静态文档） → 人工应用转译进约束集 | 源 `https://github.com/emilkowalski/skills`（`skills/review-animations/STANDARDS.md`：频率表/缓动决策序/时长表/物理感，EM-* 机器子集真源）；官网 `https://www.fluidfunctionalism.com/` |
| emilkowalski/skills（动效工程技能集：`review-animations` 的 `STANDARDS.md` = 频率表/缓动决策序/时长表/物理感，即 **EM-* 机器 gate 的真源**；`animate` 实现指导 / `animation-vocabulary` 术语 / `emil-design-eng` 界面工程品味 / `performance-cheatsheet` 性能） | 转译 | 次 | 网页动效（C2 环节 2 约束：动效标准/实现纪律/术语；机器子集见 EM-*） | → GitHub 直读（`skills/review-animations/STANDARDS.md` 等） → 人工转译进约束集 | 源 `https://github.com/emilkowalski/skills` |

## E 执行工具（环节 3：能动手的技能）

| 资源 | 形态 | 层级 | 适用场景 | 退化链 | 精确来源 |
| --- | --- | --- | --- | --- | --- |
| kami 技能（排版骨架 / 视觉语言 → HTML 产物） | 骨架 | 主 | 文档 / 海报排版 / 网页 | → 手写 HTML 遵循令牌（文件导出见下条「文档导出」） | `https://github.com/tw93/Kami`（其 `references/production.md` 写 HTML→PDF 走 WeasyPrint；文件导出改走下条退化链） |
| 文档导出（HTML → PDF / PPTX） | 工具 | 主 | 文档 / 海报 / PPT 交付（产物为文件时） | → **Chrome headless CLI**（实测通过）：`chrome --headless=new --disable-gpu --print-to-pdf=out.pdf --no-pdf-header-footer page.html`（macOS 的 chrome = `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`）——默认就印背景色/背景图（不必 `print-color-adjust`）、认 `@page{size:A4}`、分页与 `@page` 页码计数器均渲染；**旧旗标 `--print-to-pdf-no-header` 已失效，必须用 `--no-pdf-header-footer`** → 需 Chrome 不支持的高级排版（多栏平衡/自动目录/PDF 书签）才 `pip install weasyprint` → 需真 .pptx 文件时 `pip install python-pptx`，否则走 `guizang-ppt-skill`（HTML 演示形态） | Chrome 154 实测（`--headless=new`）；Playwright 的 `chrome-headless-shell` 同命令亦可用（备用）；校验用 `pdf` 技能（pdftoppm 渲染目视审查 / pdftotext 取字 / pdfinfo 查页幅页数）+ pypdf（合并/拆分/取页）；kami `references/production.md` Part 1 写的是 WeasyPrint，改走本退化链 |
| huashu-design（HTML 高保真原型/幻灯片/动画） | 工具 | 主 | 网页 / 通用 | → kami / 手写 HTML | `https://github.com/alchaincyf/huashu-design` |
| baoyu-design（HTML 设计产物：mockup/deck/落地页） | 工具 | 次 | 网页 / 通用 | → huashu-design | 仓库 `https://github.com/JimLiu/baoyu-design`（注意：非 baoyu-ai，npm 无包） |
| frontend-design（anthropics/skills） | 工具 | 次 | 网页 / Mac | → 手写 HTML/CSS | `https://github.com/anthropics/skills`（skill 路径 `skills/frontend-design/`） |
| gpt-image-2（图像生成/编辑） | 工具 | 主 | 海报 / 杂志插图 | → 其他绘图工具 | 源仓库 `https://github.com/Wangnov/gpt-image-2-skill` |
| imagegen（openai/skills 官方图像生成） | 工具 | 次 | 海报 / 杂志插图 | → gpt-image-2 | `https://github.com/openai/skills`（skill 路径 `skills/imagegen/`） |
| Figma 家族（openai/skills：generate/implement/design-system-rules） | 工具 | 次 | APP / 网页 | → HTML 原型 | `https://github.com/openai/skills`（skills/figma-*） |
| guizang-ppt-skill（横向翻页网页 PPT） | 工具 | 主 | PPT | → kami slides 路径 | `https://github.com/op7418/guizang-ppt-skill` |
| motion（Motion.dev 官方，动效） | 工具 | 次 | 通用（网页动效） | → motion-dev-animations / CSS 动画 | `https://github.com/motiondivision/motion`（⚠️ 该仓库为 JS 库非 skill，且与 motion-dev-animations 同型，按装前规则不装） |
| motion-dev-animations（动效补充） | 工具 | 兜底 | 通用（网页动效） | → CSS 动画 | `https://github.com/199-biotechnologies/motion-dev-animations-skill` |
| Anime.js（动效补充） | 工具 | 兜底 | 通用（动效） | → motion | `https://animejs.com/` |
| hyperframes（HTML 渲染视频/动画） | 工具 | 次 | 通用（视频） | → 静态 HTML 分段 | `https://github.com/heygen-com/hyperframes` |
| diagram-design（架构/流程/图表 SVG） | 工具 | 次 | 通用（图表） | → 手写 SVG | `https://github.com/cathrynlavery/diagram-design` |
| theme-factory / brand-guidelines / canvas-design / algorithmic-art（anthropics） | 工具 | 兜底 | 通用 | → 手动应用 | `https://github.com/anthropics/skills` |
| OpenAI imagegen（官方图像） | 工具 | 兜底 | 海报 / 杂志 | → gpt-image-2 | `https://github.com/openai/skills`（skills/imagegen/） |
| OpenMotion（AI 动效导演工具：描述→可编辑场景计划→canvas+timeline→导出视频/WebM/HTML；免费，兼容 Claude Code/Codex 订阅） | 工具 | 次 | 视频动效（品牌片/产品视频/logo 动效/说明片） | → hyperframes（HTML 渲染） → 手动视频工具 | 官网 `https://openmotion.design/`（macOS/Windows） |
| OpenPencil CLI（设计文件工具箱：直读 .fig/.pen 源数据——色板含使用频次/字体栈/间距/组件/页面结构；HTML↔fig 转换桥；软依赖，低频高价值——仅参考或产物为设计文件时接入） | 工具 | 次 | APP / 网页 / Mac（环节 1 参考为 .fig/.pen 时源数据直读，证据等级最高；环节 2 token 导出为约束；环节 3 HTML↔fig 转换；环节 4 .fig 产物机器校验——design_audit 只管 HTML/CSS） | → Figma 家族 / 人工核对（未装时） | 官网 `https://openpencil.dev`；仓库 `https://github.com/open-pencil/open-pencil`（MIT，开源 Figma 替代）；`npm install -g @open-pencil/cli`；版本自检 `openpencil --version`。**实测（2026-09-29，当时 v0.15.1；版本变动请复测，勿套用旧结论）**：可用 = info / tree / find / node / pages / lint / analyze colors-typography-spacing-clusters / variables / export png-svg-html-fig / **import（HTML→fig 已修）** / eval；**不可用** = `export -f png --thumbnail`（共享导出路径未支持）、`query`（XPath `evaluateXPathToNodes is not a function`，用 `find --type/--name` 替代）；桌面端省略文件参数即连实时画布（Live 模式） |

## V 校验标准（环节 4：检查清单）

| 资源 | 形态 | 层级 | 适用场景 | 退化链 | 精确来源 |
| --- | --- | --- | --- | --- | --- |
| Kami 三查（取色 R≥G>B / 品牌色面积 ≤5% / 页面密度 60-80%） | 规则 | 主 | 通用排版 | → 取色器 + 目测 → 三条规则人脑执行 | 本地 `~/Desktop/Design/kami-design-principles/README.md`（三查章节） |
| huashu 5 维评审（设计成品多维度审查） | 规则 | 主 | 网页 / 通用 | → Kami 三查 + 人工评审 | `https://github.com/alchaincyf/huashu-design`（5 维评审章节） |
| Zine 风格一致性自检（对照选定风格族的色板/质感/排版核对） | 规则 | 次 | 海报 / 杂志 | → 人工对照 style-families.md | 本地 `~/Desktop/Design/zine-style-references/style-families.md` |
| design-qa-checklist（UI QA 清单） | 规则 | 主 | APP（交互可用性） | → 手动过导航/状态/反馈三问 | skill 仓库 `https://github.com/Owl-Listener/designer-skills`（子技能 `design-ops/skills/design-qa-checklist/`） |
| 设计研究 UX 方法（design-research 组 12 个，2026-12-09 已从 pi 删除、当前未装：affinity-diagram / card-sort-analysis / diary-study-plan / empathy-map / interview-script / jobs-to-be-done / journey-map / research-repository / summarize-interview / survey-design / usability-test-plan / user-persona；上游共 14，未装 behavioural-analytics / qual-quant-triangulation） | 规则 | 主 | APP / 网页（UX 调研） | → 手动走方法步骤 | 同上仓库 `https://github.com/Owl-Listener/designer-skills` 的 `design-research/skills/`（slug `design-research-methods`） |
| logo-generator 图形质量底线（元素 ≤5-6 / 留白 ≥40% / 线宽 2.5-4px / 单焦点 / 缩放 16-512） | 规则 | 次 | logo / App Icon / 品牌图形 | → 上游仓库 → 原则人工应用 | 源 `https://github.com/op7418/logo-generator-skill`（`references/design_patterns.md` Part 0 + Part 4）；不可达时读本地存档 `~/Desktop/Design/logo-generator-references/design_patterns.md` |
| hallmark slop-test 58 gates（去 AI 味**验收**：视觉/结构/动效/多样性/布局安全/排版/输入态/对比度/导航页脚/诚实文案/chrome/token 纪律/响应式非谈判项） | 规则 | 次 | 网页 / 通用（产出后校验；机器可判定子集已由 design_audit 合并执行，pi/DSH 同源） | → 本地 `references/slop-test.md` 直读（基线见 MIRROR.md） | 上游 `https://github.com/nutlope/hallmark`；本地抄本 `references/slop-test.md`（见 MIRROR.md）；机器子集 `https://github.com/haohaiHuang/Design-mode`（`tools/lib/`） |
| kill-ai-slop 反 AI slop 检测 patterns 转译（KS-* 子集：cozy 暖洗色 / 默认语义彩虹 / 单色状态框 / 衬线乱入 UI / AI 文案腔（含中文词组）；补 hallmark 58 gates 未机器化/未覆盖的 tells；与 gates 重合部分（渐变/卡中卡/编造指标等）不转译） | 规则 | 次 | 网页 / 通用（产出后校验；机器子集 KS-* 已并入反 slop 机器扫描——命中为 warn 级疑似，需人工 Triage；品牌/编辑语境可豁免） | → 无（机器直接执行）→ 模型按环节 4 Triage 确认 | 官网 `https://killaislop.com/`（含多语言 slop 图鉴）；仓库 `https://github.com/yetone/kill-ai-slop`（`skill/references/detection.md`，Apache-2.0）；机器子集 `https://github.com/haohaiHuang/Design-mode`（`tools/lib/kill-slop.mjs`，转译取舍见文件头注释） |

---

## 登记空白区（缺格子 — 待补/待增强）

| 格子 | 状态 | 动作 | 候选 |
| --- | --- | --- | --- |
| R·海报场景·主 | 已有 Zine 风格库 | 无缺 | — |
| R·杂志场景·主 | 已有 Zine 风格库 | 无缺 | — |
| R·Mac 场景·主 | refero 已覆盖（2000+ 产品含桌面） | 无缺 | — |
| R·UX 研究方法 | ❌ 已移除（2026-12-09 从 pi 删掉这 12 个；需要时按上游 `Owl-Listener/designer-skills` 重装） | 待评估：缺 2 个（量化侧） | behavioural-analytics / qual-quant-triangulation |
| R·跳册引用（技能 description 指向未安装的技能，5 处） | ✅ 已核查 | 4 处不装、按方法手工执行；**handoff-spec 已内化为 `designs/DECISION.md` §5 开发交接规格**（2026-09-30 定，不装独立技能） | ux-strategy: information-architecture / experience-map；prototyping-testing: user-flow-diagram / test-scenario；design-ops: handoff-spec——注意与 matt-pocock 的 `handoff` 同名不同能力（后者把**对话**交给下一个 agent，`disable-model-invocation: true`，程序侧仅 `/skill:handoff` 手动调） |
| C·APP 场景·约束模板 | ✅ 已补（design-md-skill：Google spec 生成器，支持 --no-figma） | 无缺 | — |
| V·APP 场景·校验 | ✅ 已补（design-qa-checklist） | 无缺 | — |
| E·Mac 场景·执行 | 依赖通用工具，无原生 SwiftUI 执行链 | 待评估 | frontend-design / 原生 |

## 安装裁定（决策记录 — 为什么装/不装，共通判断）

| 资源 | 裁定 |
| --- | --- |
| Owl-Listener/designer-skills | ✅ 精选安装（非同型全装，只取缺口子技能）：design-qa-checklist + design-research 组 12 个（**这 12 个方法已于 2026-12-09 从 pi 删除，design-qa-checklist 保留**；上游 14，未取 behavioural-analytics / qual-quant-triangulation） |
| s-a-s-k-i-a/design-md-skill | ✅ 安装（Google spec 生成器，替代 wenyen-hsu 版）；其 SKILL.md 在仓库根，无 `skills/` 目录，settings.json 的 packages 机制收不到（`collectManifestFiles` 只扫 `<pkg>/skills/`），加 filter 也无效，**需手动分发（本机装法见私有清单仓）**；已修 `${CLAUDE_SKILL_DIR}` 为该技能内相对路径 |
| op7418/guizang-ppt-skill | ✅ 安装（B3·环节 3 网页 PPT 主路径）；同样根级 SKILL.md，**需手动挂载（本机装法见私有清单仓）**：保留 packages 登记仅供 `pi update` 刷新缓存 |
| wenyen-hsu/design-md-skill | ⛔ 不装（无 SKILL.md + Figma 依赖，已被 s-a-s-k-i-a 版替代） |
| VoltAgent awesome-claude-design | ⛔ 不装（与 refero 同型：R 查询类）；仅登记，需要时拉到 Design 文件夹作离线补充 |
| anthropics brand-guidelines / theme-factory / algorithmic-art | ⛔ 不装（增强非补缺）；仅登记，按需再装 |
| openai imagegen | ⛔ 不装（与 gpt-image-2 同型重合）；仅登记 |
| frontend-design（anthropics） | 🔶 待评估（E·Mac 执行缺格候选） |
| motion（motiondivision/motion） | ⛔ 不装（JS 库非 skill，与 motion-dev-animations 同型）；仅登记 |
| dembrandt CLI | ✅ 已装（全局 npm；版本自检 `dembrandt --version`；候选验证升级工具：真浏览器渲染，与快验/文本抽取类工具非同型；2026-08-24 实测 linear.app 验证通过（当时 v0.28.0）） |
| openpencil CLI | ✅ 已装（源数据直读工具，与 URL 抓取型参考（refero / 精确提取工具 / 快验工具）非同型——读的是设计文件本身；**低频高价值**：仅参考/产物为 .fig/.pen 时接入，不进常驻流程，命令与可用性见 E 表 openpencil 行） |
