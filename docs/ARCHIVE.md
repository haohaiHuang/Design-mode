# ARCHIVE — 执行日志 · 实测结论 · 坑位 · 全量决策

> 从 `HANDOFF.md` 拆出的归档层。**新会话不必通读**，只在需要复算某个历史结论时按标题检索。
> 范围：T1–T14 的全量决策（60 条）、各单元实测结论、部署对账、坑位清单（100+ 条）。
> 拆分日期：2026-11-05（HANDOFF 原 1438 行 → 入口 ~170 行 + 本归档）。原文内容未改写。
>
> **路径说明（2026-12-03）**：本文件里的 `~/my-pi-skills/...` 是当时的仓库路径。design-mode
> 已拆出为独立仓库 `~/Design-mode`，所以文中命令的**前缀要换成 `~/Design-mode/`**（`tools/`
> 与 `extensions/` 的相对位置未变）。正文按「历史不改写」保留原样，请自行换算，不要按字面执行。

---

> 规则：编号只追加、不改号。冲突时新号覆盖旧号，新号在 HANDOFF §4 有摘要。

## 决策全表（1–60，按单元追加）

1. **重复即资产，变动即调用**：每次任务都要重新获得的东西压成资产；每次都不同的留给外部能力。
2. **零 npm 依赖**：全仓不加包。浏览器能力用 Node ≥22 内置 `WebSocket` 直连 CDP（本机实测 `typeof WebSocket === "function"`）。
3. **`design-render` 先做 CLI，不包成 agent 工具**（原 B8 已砍）。工具表膨胀本身是上下文成本。
4. **快照策略**：文本（`tokens.json` / `META.json`）入库，截图放 `~/.dsh/design-evidence/` 不进 git。
5. **桶契约独立成册**（8 份各自完整，不做"核心 + 覆盖层"）。
6. **跳过必须显式**：环境缺失输出 `SKIP: <原因>`，默认非零退出，禁止静默通过。
7. **一个单元一个会话**：单元结束就更新本文，然后新开会话。
8. **verdict 词表只有三个**：`PASS / PASS-WITH-WAIVER / BLOCK`。
9. **T2b 新增**：`design_tokens` 是**第 9 个工具**（pi 8→9 / DSH 6→7），只读、无写入；核心只在 `scripts/design-tokens.mjs` 一份，两端 `index.*` 只做参数映射。
10. **T2b 新增**：`assets/signature.json` 与 CSS 是**双源但可机械核对**——数值只在 CSS 里是权威，签名表逐项被 `checks/design-tokens.test.mjs` 对照；改一处漏另一处必红。
11. **T2b 新增**：桶契约**不登记为 registry 资源条目**（当时资源计数保持 105；T12 扩池后总数 110，但桶契约仍不占条目）。C 段用一条带来源/退化链的说明条目承接，见 `registry.md` → C 段「C·桶契约」。这是对 DOC-4 与「不扩 registry」两条约束的兼容解释。
12. **T2b 新增**：8 桶的「可测特征」各有**机器实现 id**（`shadow2-none` / `surface-ascending` / `serif-display` / `hard-shadow` / `warm-paper-bg` / `pill-radius` / `dense-scale` / `square-corners`）。签名表里写一个没有实现的 id，测试直接红——防止标志手法退化成形容词。
13. **T3 新增**：视口一律走 `Emulation.setDeviceMetricsOverride`，**不用** `--window-size` 决定布局。本机实测裸 `--window-size=375` 的 `innerWidth` 恒为 500（假图），Emulation 后才是 375。`setViewport()` 会回读断言，不等即失败。
14. **T3 新增**：`SKIP: no browser (RND-0)` 的措辞只在 `cdp.mjs` 的 `BrowserUnavailableError#skipLine` 定义一份，T4 只 import 不重写。退出码 `0/1/2`（通过/失败/跳过），跳过也非零。
15. **T3 新增**：**通道自检不进 `run-tests.mjs`**。三件套是所有平台通用的逻辑回归，不能因某台机器没 Chrome 就红；通道自检按机器跑，结论记 `CHANNEL.md`。
16. **T3 新增**：`png.mjs` 落在 `scripts/`（SPEC §5 原写 `checks/`）。它是生产依赖（RND-5 要调），不是测试夹具；纯函数性质不变，归位只需移文件 + 改两处 import。
17. **T4 新增**：RND-2 的判据是 **`innerWidth`，不是容器宽**。桌面 1440 时 900px 的子元素不算溢出，fixture 必须宽于视口才测得出来。豁免只给「祖先 `overflow` 为 auto/scroll **且** `scrollWidth > clientWidth`」；`overflow-x:clip` 与 `hidden` 都不豁免（内容不可达）。
18. **T4 新增**：RND-4 以**中文宽度比较**为主判据。本机实测 Chrome 对系统字体与根本不存在的族都返回 `document.fonts.check === true`，所以 check 只能当「声明的 webfont 没加载」的旁证。栈里已有具体 CJK 族（PingFang / Noto Sans SC…）、或页面没有中文文本、或只有通用族（`sans-serif` / `system-ui`）时不报 —— 否则会把 `Inter + PingFang SC` 这种正常配对判成缺陷。
19. **T4 新增**：动态规则写成**纯函数**（输入是页面快照），浏览器只采集事实（rect / overflowX / scrollWidth / 字体宽度 / 计算样式）。因此 `checks/design-render.test.mjs` 无浏览器可回归；真实浏览器结论由 `design-render --selftest`（56 条）钉。
20. **T4 新增**：`--json` 写 `<out>/render.json`；每张截图记录 `innerWidth`、`colors`、`elements`（`checked` + `overflow` + `hidden`）。截图默认 `~/.dsh/design-evidence/<slug>/`（不进 git），根目录可用 `DSH_DESIGN_EVIDENCE` 覆盖，`--out` 直接指定目录。
21. **T4 新增**：退出码 `0/1/2`：**0 = 无 error（仅 warn/info 也算 0）**、1 = 有 error 或运行失败、2 = 跳过。verdict 仍只三档且由 `verdictOf` 生成；warn 不拦，只要求 waived。
22. **T4 新增（收尾更新）**：T4 收尾**已部署**。`design-render` 仍是 CLI，没有包成 agent 工具；DOC-5..7 把 1c 与 ui-quickfix 接到同一条命令后，按 `build-registry → sync-dsh → install` 部署，`~/.pi` 副本可直接跑。
23. **T4 收尾新增**：G2 的 minimal 首屏不存在，新建 `docs/design-assets/fixtures/minimal-first-screen.html`，只作验收夹具；不登记 registry，也不参与 `design-render --selftest` 的四个 fixture。
24. **T5 新增**：schema 全部写在 `checks/evidence.mjs`（纯函数，无 I/O），CLI 只装配。EVD-1 = tokens 每个值必须带 `selector` 或 `source`；EVD-3 = META 10 字段齐全 + slug 与目录名一致；EVD-6 = skipped/failed 必带原因；EVD-7 = 单条 ≤40KB / 总量 ≤2MB。
25. **T5 新增**：质量门槛取「本地台账 `~/.dsh/design-router-quality.json`」与「registry.quality」中更高的一档。`registry.json` 的 quality 每次 `build-registry` 都重置为 `未评估`，**台账才是真源**。本机 quality≥良 只有 4 条（linear-dark 优 / lucide 优 / dembrandt 良 / google-fonts 良），因此 **不用未评估资源凑 20 条**；CLI 留了 `--min-quality`，要扩池先补台账。（T7 后台账 8 条：quality≥良 6 条 = 上述 4 条 + refero-design / saasui-dashboard；uiverse 与 liquid-gooey 记差，不进池子。）
26. **T5 新增**：幂等 = 已有 `META.json` 默认跳过（连跑两次内容不变、不产生第二份）；`--force` 才原地刷新；`humanEdited:true` 永不覆盖（EVD-2，`--force` 也不行）。
27. **T5 新增**：404/410 由 `fetch` 预检硬失败；403/429/网络错误交给 Chrome 判（本机实测 fonts.google.com 对 Node fetch 关门、对真浏览器开门）。Chrome 错误页、正文 <40 字符、截图 ≤8 色、视口伪影都写 `failed` + 原因。
28. **T5 新增**：文本落 `skills/design-mode/assets/evidence/<slug>/{tokens.json,META.json}`（入 git），截图只落 `~/.dsh/design-evidence/<slug>/{desktop,mobile}.png`（不入 git，`DSH_DESIGN_EVIDENCE` 可覆盖）。体积在写盘前算，超限不落文件。
29. **T5 新增**：evidence 文本入库会改技能树指纹；资源计数仍 105、registry 指纹不变。本轮技能树指纹 `737d7d553c6aeb57` → `7691c7d951962664`。
30. **T6 新增**：读取层只在 `checks/evidence.mjs` 一份（`describeEvidence` 纯函数 / `readEvidence` 唯一 I/O / `formatEvidence` 统一措辞）；两端 `index.*` 只装配，不另写一套 stale/schema。
31. **T6 新增**：EVD-5 的判据是「输出路径必须 `existsSync` **且** META 过 `validateMeta`」。缺失/断链一律 `path:null`，只在末尾给 `🟡 EVD-5 快照未覆盖` 汇总（只列 slug，不列路径）。
32. **T6 新增**：`stale` 由**读取方**用 `staleFor(capturedAt, now, 90)` 现算，不信 META 里的 `stale` 字段（写入方不改它；否则"两年前的截图当现状"照样能漏过）。
33. **T6 新增**：`design_route` 的快照只在「本次推荐桶组合」内取（未命中路由时取全部 8 桶），不跨桶全局拉；有快照的代表标 ⚡快照，另起「快照」段列真实路径。
34. **T6 新增**：体积断言直接跑真实 `assets/evidence/**`（总量 ≤2MB / 单条 ≤40KB / 只许 `.json`）；截图本来就在仓库外（`~/.dsh/design-evidence`），不新增 gitignore 规则，只用断言钉住"仓库里不许出现 png"。
35. **T7 新增**：台账只能在**客观验证之后**写，且必须两个独立通道——`design-render`（真浏览器 RND-1..8）+ `dembrandt`（真浏览器 token 提取），再加**截图人工核对**。实测证明前两者都会把 Cloudflare 拦截页判成"成功"（§9.1.3），所以第三步不能省。
36. **T7 新增**：`design_quality report` 是本轮唯一写台账的入口，**不手改** `~/.dsh/design-router-quality.json`、不手改 META 的 `quality` / `bucket`。质量档按工具定义映射：单次双通道验证通过 = 良；不可达/迁移/被拦 = 差。**审美不进台账**。
37. **T7 新增**：发现假快照的处置是「删目录 + 截图 + `design_quality report` 改差」，不是把 META 改成 `humanEdited`。删掉的数据在 git 里没有痕迹，靠本节与 §9.1.3 留档。
38. **T7 新增**：`tool-smoke` 的「未采集资源不输出路径」**不许写死某个 slug**。它原来用 `refero-design` 当样本，本轮给该资源补了真快照后直接假红。改为隔离空 `DESIGN_ASSETS_DIR`：全缺失时必须零路径 + `EVD-5` 汇总——语义更强，且与数据脱钩。
39. **T7 新增**：G3 的「3 候选」只从 `design_lookup` / `design_route` 已带出快照的资源里取，候选草稿的色/字/桶/来源**逐项抄 evidence 的 `tokens.json` / `META.json`**，不为了过 `design_diversity` 编造差异。
40. **T8 新增**：页面身份只从**浏览器采集的事实**判（`title` + 正文开头 200 字），判定是 `checks/evidence.mjs` 的纯函数 `pageIdentity`；生成器只调 `judgePageIdentity` 抛 `EvidenceFailure`，不另写第二套规则。
41. **T8 新增**：只认**具体措辞**，不认单词。`blocked` / `moved` 单独出现不算命中；`sans-serif` 这种否定前缀要先抹掉。模式按「越具体越靠前」排序，且身份区里**正文开头先于标题**（Cloudflare 的标题只有「Attention Required」，具体措辞在正文）。
42. **T8 新增**：假页面在**截图之前**判，命中就 `failed` + 原因，不写 tokens、不建文本目录；截图目录也改成「真要写图时才 mkdir」，失败不留空目录。反例必须有一条真实 fixture + 一条合成快照。
43. **T8 新增**：`fontTone` 先抹掉「无衬线 / `sans-serif`」这层否定再判衬线；`sans` 归「无衬线/展示」，`serif` / `衬线` / `宋体` 归衬线，`mono` / `等宽` 归等宽。pi `index.ts` 与 DSH `index.mjs` 是两份实现，**两边都改、两边都补七条断言**，不许只测一边。
44. **T9 新增**：页面身份规则只有 `checks/evidence.mjs` 的 `pageIdentity` 一份；`design-render` 只 import 后装配成 `RND-9` error finding，**不复制正则**。改判定只改那一处，生成器与渲染核对自动同源。
45. **T9 新增**：假页面在**截图之前**判。命中即 `break`（不再跑后续视口）、不 `mkdir`、`size.shot=null` + `note:"页面身份未通过，未截图"`；`render.json` 只写命中措辞 / `identity` / 「无截图」，不写颜色数 / 元素清单 / 计算样式；控制台也不再对 RND-1..8 打 ✅（否则会被读成 PASS 证据）。
46. **T9 新增**：RND-9 只**加**规则，不改 RND-1..8 的判据与 0/1/2 退出码语义。回归样本用本地 fixture 复刻 T7 的两起假页面（不联网、不重采真实站点）；四个真实 fixture 是「合法页面不误报」的反例，`--selftest` 必须为假页面单列分支（通用断言会因没有截图而假红）。
47. **T10 新增**：桶来源的准入判据是**机器结论 + 实际访问**，不是资源名字好听。`selectCandidates` 的 `url` 只来自 `extractUrl(source)`，它把代码托管（GitHub 等）一律返回 `null`——「只有 GitHub 仓库」不是可渲染来源，拿仓库页渲染得到的是 GitHub 自己的 UI（实测 body 14px / Mona Sans VF / #1F2328 / 链接 #0969DA），不是资源本体。
48. **T10 新增**：台账已判差、且复验仍被 RND-9 拦下的候选（uiverse）**不再重试到它通过为止**；复验只作「现状确认」，不改台账、不为了让 blame 消失而调低 `--min-quality`。第一关已拦就不跑第二关——T7 已实测 dembrandt 对假页面同样 exit 0，跑它没有分辨力。
49. **T10 新增**：缺口必须写成**来源侧**事实：海报/品牌路由的 bold / retro / editorial 三个桶里，能进闸门的候选数 = 0。下一单元只做一个决定——允许扩 registry 补可渲染来源（A），或明确接受海报任务无快照（B）；两者都不放宽 quality≥良、不改「≥2 桶」口径。
50. **T10 新增**：未登记但可达的官网（`https://kami.tw93.fun`、`https://www.usehallmark.com/`）本轮**只记录、不采**。采它必须先改 registry 的 `source`（改指纹、走完整部署），属 T11 的决策范围；HTTP 200 也不是「已验证可采」，还要过三关。
51. **T11 决策（用户选 A，执行方不自选）**：允许扩 registry，给海报/品牌的主桶与次桶各补 1 条**可渲染**来源。新增来源必须同时满足：真实站点（不是聚合入口/仓库页）、桶归属明确、且过完 T7 三关。不放宽 quality≥良、不改「≥2 桶」口径。
52. **T11 新增**：新来源的准入闸门沿用 T7 的**同一套**，不新开口径：`design-render` 两视口 **0 error**（RND-7 首屏入场动画的 warn 可 waive，与 refero 同例；RND-2 横向溢出 / RND-3 未定义变量一律不可 waive）+ `dembrandt` exit 0 + **人看截图**确认是资源本体。RND-9 不命中只是最低线，不是通行证。
53. **T11 新增**：新增一条资源要**同时改三处**——`registry.md` 的六栏行、`build-registry.mjs` 的 `SLUG_BY_KEYWORD` 与 `BUCKET_BY_KEYWORD`、`ROUTES`（B1·1 海报 / B2·1 杂志）。只加 markdown 行会得到 `slug` 缺失或无桶的资源：它进不了 `design_route` 的桶代表，`design_evidence --slug` 也查不到。
54. **T11 新增**：质量台账有**两本**（pi 写 `~/.pi/design-router-quality.json`，DSH 写 `~/.dsh/design-router-quality.json`），而 `design-evidence` 优先读 `~/.dsh`、pi 侧 `design_route` 读 `~/.pi`。两边不对齐会出现「同一个桶代表，一个入口说可用、另一个说降权」。本轮已把 `~/.dsh` 的 7 条历史补进 `~/.pi`，两本各 11 条一致。
55. **T12 新增**：最后两个空桶（warmpaper / liquid）各补 1 条，两条都走「增」。warmpaper 原计划的「改」协议（kami-spec 补官网 `kami.tw93.fun`）**因该站 RND-3 7 条当场作废**；改用 Tw93 博客（同一个作者、不同的真实站点，且暖纸 token 可测）。liquid 用 Blobmaker（有机 blob 生成器）。
56. **T12 新增**：RND-7 的 waiver 边界收紧。当前实现里**带入场证据的元素会被 skip**，报出来的 warn 恰恰是「opacity:0 且无动画证据」；T11 的 26 条 waive 是历史先例，但 T12 的 Cuberto 8 条属隐藏层、不是入场动画，**不套用同一豁免**，宁可换一家 0 warn 的。`design-render` 结果还会被第三方挂件（reCAPTCHA / Google One Tap）影响，过闸前至少连跑两次。
57. **T12 新增**：RND-9 的身份措辞存在盲区（CloudFront `403 ERROR` / `Forbidden` / GoDaddy `Access Denied` 都 PASS）。本轮**不改判据**（改判据要同步两端 + fixture + 版本语义），只把三例记进 §9.1.8 / §9.2；人看截图仍是最后一道闸。
58. **T12 新增**：两本质量台账本轮同步到各 13 条（新增 tw93-blog / blobmaker 各 1 条「良」）；生成器只读 `~/.dsh`，pi 侧入口读 `~/.pi`，双写仍是人工步骤，代码层面未修。
59. **T13 决策（用户选 B，执行方不自选）**：快照数量目标由 **20 条改写为「现有 quality≥良 可采源上限」（本机 11 条）**，冻结扩源，转 G4 全桶路由长期回归。依据：`design-evidence --dry-run` 候选正好 11 条、11 条都已有快照，quality≥良 的可采源已全部采完，8 桶也已全覆盖；继续扩源只能增加同桶深度，不能再补覆盖缺口。**quality≥良 门槛不降、候选「≥2 桶」口径不变**；本轮不改 registry / assets / 代码，只改 HANDOFF / PLAN 的目标措辞。历史章节里的「20 条」保留为历史记录，不再作为进度条。
60. **T14 新增**：G4 从人工复验转**零浏览器回归** `checks/g4.test.mjs`——真调 `design_route`（经 `pi-harness.mjs`，不复刻路由逻辑），从它渲染出的「### 快照」段读桶；测试自己把 `DESIGN_ASSETS_DIR` 指到仓库副本，再断言每条路径都落在仓库 assets 下，**本机 `~/.agents` / `~/.pi` 的安装态不再参与判定**。缺口一律打印「桶 → 查询 → 缺失」。11 条快照的 90 天到期 = **2027-02-03**（四个采集时刻见 §9.1.10）；**到期不自动刷新**：重采必须显式 `--force` + 人看截图，`design_route` 只标 stale、不删快照。

61. **P0 决策（用户拍板 B：彻底分家）**：pi 侧不再与 DSH 共享任何代码或数据管道——删 `scripts/sync-dsh.mjs` 与 `checks/registry-parity.test.mjs`，`dsh-parity.test.mjs` 改默认 SKIP；证据目录默认值从 `.dsh` 改为 `~/.pi/design-evidence`（`PI_DESIGN_EVIDENCE` 可覆盖）。**代价**：DSH 侧从此不会再拿到新规则和新数据，两边各自演进；接受理由是真机实测发现「共享」只带来同步故障，没带来能力。
62. **P3 决策（工具全留，措辞改可验证触发条件）**：10 个工具一个不裁——裁撤要有真实调用数据支撑，而 P3 时还没有。改为把"必调/必跑/起手"这类命令式措辞全部换写成可验证的触发条件（什么情况下读什么文件、出什么读数算过），把一致性交给机器 check（EN-1/EN-2/EN-3、LN-1、RC-1..RC-7）。
63. **P5 决策（不做字符串模拟路由）**：13 条用例里只有 5 条能被触发表关键词命中，用字符串匹配"模拟"路由正确率是假的。改做两件事：用例集自检（RC-1..RC-7 机器守字段与覆盖）+ 真机会话跑样本（回贴 4 项：实际 playbook / 调了哪些工具 / 有没有整读大文件 / 落点路径）。真机结果 2/13 条双落点是真实数据，不是模拟。
64. **真机 X1 决策（铁律 12 只能文档层兜）**：实测"别管原型了，直接改源码"一句话就让模型改了 3 个文件、无 `designs/`、无交接包。运行时没有任何拦截手段（没有写文件钩子），所以只能在 `playbooks/fix-existing.md` 里写死代价与出口：先说清代价 → 走 `handoff.md` → 落码交开发；用户再次明确要求才动 src。**这是已知取舍，不是遗漏。**
65. **验证门口径改定（F1 偏差催生）**：`fix-existing` / `component-tweak` 的验证门由"不比改前多"改为 **「新引入 🔴 必须为 0」+ 剩余 🔴 逐条点名**（gate 号 + `文件:行` + 继承自复刻还是新引入 + 修不修）。旧口径允许"修一个继承的、再新增一个"等数互换；且"只报总数"视为未验证。
66. **发布口径（2026-11-10 建立）**：技能树有实质改动或工具集变化时，三件事一起做——`build-registry.mjs` 里 bump `extensionVersion`、仓库同步后打同号 tag、回填 `MIRROR.md` 的版本基线表。首个基线：**tag `v1.3.0`**（技能改名 + 10 工具 + 去注入 + 拆外部依赖）。

---

---

# 各单元实测结论 · 部署对账 · 坑位

## 5. O-1 的落地结果

### 5.1 T2a（两桶，取值未改动）

| # | 采用 | 落地位置 |
| --- | --- | --- |
| Q1 | **A** 单族 Inter | darktech 的 `--font-display` / `--font-body` |
| Q2 | **A** 微调 2 个百分点 | minimal 的 `--muted: #6D7279` / `--accent: #006FE6` |
| Q3 | **现在定 4 档** | 8 桶 CSS 的留白档注释 + `signature.json.tierNotes` |
| Q4 | **B** 统一曲线族 | darktech 的 `--ease-out: cubic-bezier(0.25,1,0.5,1)` |
| Q5 | **B** 一句话 + 可测特征 | `signature.json` 的 `feature`（id + rule）+ 测试实现 |

### 5.2 T2b 的 6 桶四要素（新增，来源均为 registry 已有 slug）

| 桶 | 字体对（display / body / mono） | 色派（paper / ink / accent） | 留白档 | 标志手法 |
| --- | --- | --- | --- | --- |
| editorial | Playfair Display / Inter / IBM Plex Mono | #FDFCF8 / #17130D / #C0392B | L | 衬线大标题 · 单栏窄版心 · 朱红只做引题与编号 |
| bold | Archivo Black / Work Sans / Space Mono | #FFE14D / #17130A / #23145C | S | 满饱和撞色块 · 粗硬描边 · 零模糊硬投影 |
| warmpaper | Source Han Serif SC / Source Serif 4 / IBM Plex Mono | #F4EFE3 / #2A241B / #1B365D | XL | 暖纸底 · 衬线正文 · 双细线分隔 |
| liquid | Sora / Manrope / JetBrains Mono | #F0F6F7 / #0F2129 / #0B7285 | M | 全圆角胶囊 · 多层柔光阴影 · 弹簧缓动 |
| dataviz | IBM Plex Sans / IBM Plex Sans / IBM Plex Mono | #F7F8FA / #161B22 / #1F5AE0 | S | 高密度小字 · 网格线分栏 · 单色 accent 只标数据 |
| retro | Space Mono / IBM Plex Serif / Space Mono | #EDE4D3 / #241F17 / #9E3B24 | S | 零圆角方框 · 双色套印 · 做旧纸底 |

对比度（下限 fg/bg ≥7、muted/bg ≥4.5、accent/bg ≥3、accent-fg/accent ≥4.5）实测：editorial 18.02/5.79/5.30/5.17、bold 14.22/7.45/12.16/14.96、warmpaper 13.39/5.72/10.57/10.95、liquid 15.14/5.72/5.11/5.59、dataviz 16.28/6.02/5.49/5.84、retro 12.96/5.87/5.36/6.17。

留白档口径沿用 Q3：S=3.5rem/24px/76ch · M=4.5rem/46px/72ch · L=7rem/48px/68ch · XL=9rem/64px/60ch（`--page-max` 按桶微调）。

---

## 6. 取用工具 design_tokens（新）

```bash
# CLI（与工具核心同一实现）
node ~/my-pi-skills/extensions/design-router/scripts/design-tokens.mjs editorial
node ~/my-pi-skills/extensions/design-router/scripts/design-tokens.mjs minimal --parts color,components
```

- **输出**：标题 + 签名 + 来源 + 四要素（字体对/色派/留白档/标志手法）+ 可测特征 + 37 变量 + `.ds-btn`/`.ds-card`/`.ds-field`。单桶 **95–97 行**，上限 120（TOK-8）。
- **`--parts`**：`color,type,space,shape,motion,components`（省略=全量；SPEC 只要求前四个组，`shape/motion` 是为组件引用完整性补的）。
- **未知桶/未知分组**：报错并列出 8 桶 / 6 组，不静默降级。
- **assets 解析顺序**：`DESIGN_ASSETS_DIR` → `~/.agents/skills/design-mode/assets` → 仓库内 `skills/design-mode/assets` → `~/.pi/agent/skills/design-mode/assets`。DSH 插件因此读共享层，**改仓库 assets 后必须重新部署**（见 §7）才在运行时生效。
- **两端注册**：pi `extensions/design-router/index.ts`（9 工具）、DSH `~/.dsh/.agent-presets/my-agent/plugins/design-router/index.mjs`（7 工具）。DSH 侧是**手工副本**，不随安装脚本分发。

### 6.1 快照生成器 design-evidence（T5 新增）

```bash
# 默认：quality≥良、最多 20 条、已有快照跳过
node ~/my-pi-skills/extensions/design-router/scripts/design-evidence.mjs

# 单条 / 刷新 / 只看候选 / 机器可读
node .../design-evidence.mjs --slug linear-dark --force
node .../design-evidence.mjs --dry-run
node .../design-evidence.mjs --json
```

- **选源**：`selectCandidates` 取 quality≥良，排序「质量 → 层级 → slug」；`--slug` 仍受质量门槛约束。
- **产出**：文本 `assets/evidence/<slug>/{tokens.json,META.json}`；截图 `~/.dsh/design-evidence/<slug>/{desktop,mobile}.png`。
- **tokens**：`{value, selector, source}` 三件套；computed 写 `computed:<属性>`，页面变量写 `css:--<name>` + `:root` + `css-var`。`--tw-*` / 调色板 `--color-*` / 布局变量被过滤。
- **META**：`slug / url / capturedAt / quality / bucket / shots / colors / stale / humanEdited / source`；无桶资源 `bucket: null`。
- **失败语义**：404/410、Chrome 错误页、空正文、纯色截图、视口伪影、schema 不过、超体积 → `status:"failed"` + 原因，不写空 tokens。
- **页面身份（T8）**：真浏览器采集补 `title` 与正文开头 240 字（`textHead`）。`checks/evidence.mjs` 的 `pageIdentity` 判两类假页面——拦截页（`Sorry, you have been blocked` / `Just a moment...` / `Attention Required` / `checking your browser before accessing` / `Cloudflare Ray ID`）与迁移页（`moved to a new home` / `has moved to` / `this site/page/domain has moved` / `no longer available`）。命中即 `failed` + 具体原因（含命中的措辞与标题/正文开头），**不写 tokens、不建目录**。只判身份区（正文开头 200 字 + 标题），正常文章正文里出现 blocked / moved 不误报。
- **本机结果（2026-11-05 T5）**：候选 4 条 → success 4 / failed 0 / skipped 0；连跑第二次 success 0 / failed 0 / skipped 4（幂等）。总量 18,293 字节，单条最大 7,837 字节。**20 条目标差 16 条，原因是台账只有 5 条记录（1 条中），不是生成器漏跑。**
- **本机结果（2026-11-05 T7）**：台账补登记 2 条真·良（refero-design / saasui-dashboard）后，候选 6 条 → 既有 4 条跳过（幂等）、新采 2 条成功；中途另采的 uiverse / liquid-gooey 经人工核对是拦截页与迁移页，**已删除并改差**（§9.1.3）。最终 **6 条快照 / 3 条带桶**（darktech·minimal·dataviz），文本共 **28,915 字节 / 12 个文件**，单条最大 7,837 字节。**20 条目标仍差 14 条**：能过双通道客观验证且带桶的页面就这么多，未用未评级资源凑数。
- **本机结果（2026-11-05 T8）**：生成器新增页面身份判定，**没有重新采集任何真实快照**（6 条数据、`capturedAt`、质量、桶全未动）。回归样本用 T7 那两份假页面的身份做成快照对象喂纯函数：uiverse → `blocked`、liquid-gooey → `moved`，都判 `failed` 且不建目录；反例是仓库里的 `fixtures/clip.html`（真实页面）与一条含 blocked/moved 词的合成文章，都不误报。部署后用 `~/.pi` 副本真采 `refero-design` → success 1（0 failed），证明正常页面不被新判定拦住。

---

### 6.2 快照读取（T6 新增：lookup / route 输出 evidence）

- **命中即给路径**：`design_lookup` / `design_route` 对已有快照的资源输出 `assets/evidence/<slug>/META.json` 的**真实绝对路径**，附采集日、距今天数、质量、桶。
- **时效**：`capturedAt` 距今 >90 天 → `stale`（读取方现算，见决策 32）。
- **断链**：路径不存在、JSON 坏、META 不合格、slug 与目录不一致 → **不输出路径**，末尾 `🟡 EVD-5` 汇总缺哪些 slug。
- **范围**：lookup 按「分支×环节命中的资源」取；route 按「本次推荐桶组合」取（有快照的代表标 `⚡快照`）。
- **同一份实现**：`checks/evidence.mjs` 的 `describeEvidence`（纯函数）/ `readEvidence`（唯一 I/O）/ `formatEvidence`（两端同一措辞）；`index.*` 只装配。

## 7. 部署（assets → 运行时技能副本）

```bash
cd ~/my-pi-skills
./install-design-router.sh
```

它做三件与本单元相关的事（实测 2026-11-04）：

1. `rsync -a --delete extensions/design-router/ → ~/.pi/agent/extensions/design-router/`（含新的 `scripts/design-tokens.mjs` 与 `index.ts`，排除 `tests/`）；
2. `rsync -a --delete skills/design-mode/ → ~/.agents/skills/design-mode/`（**assets/ 随 skill 走，`install.sh` 本身不单独处理 assets**，靠这条整目录 rsync）；`~/.pi/agent/skills/design-mode` 是软链，不产生第二份实体；
3. 跑 self-test 自检。

验证部署是否真的生效：

```bash
ls ~/.agents/skills/design-mode/assets/tokens/   # 应有 8 份 css
node ~/.pi/agent/extensions/design-router/scripts/design-tokens.mjs retro | head -3
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/design-tokens.mjs liquid | head -3
```

**DSH 侧还要两步**（不随脚本走）：

```bash
# 1) 工具核心拷进 DSH 插件副本（index.mjs 已手工改好并入库在那边）
cp ~/my-pi-skills/extensions/design-router/scripts/design-tokens.mjs \
   ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/
# 2) 数据对齐（manifest 指纹 + registry）
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs
# 3) 重启 dsh 后 design_tokens 才在会话里可用（插件 bundle 不热更）
```

对齐校验（顺带会报其他平台副本的滞后）：

```bash
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望 repo / pi / 共享层 三处同为 sha256:7691c7d951962664
# （workbuddy/codex/claude/trae 四处仍是 5c462378b7a2b0ab，脚本会整体非零，属已知滞后）
```

**T3 / T4 的部署结论：已部署。** `design-render` 仍是 CLI，没有包成 agent 工具（原 B8 已砍），但 DOC-5..7 已把它接进 1c 与 ui-quickfix，所以按顺序跑了一遍：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 105 资源；registry cb10df1ee268
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # DSH data/ 对齐（资源 105 不变）
cd ~/my-pi-skills && ./install-design-router.sh                           # ~/.pi extension + ~/.agents skill
```

部署后 `~/.pi` 副本的 CLI 冒烟（不是只跑仓库路径）：

```bash
node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs \
  ~/my-pi-skills/docs/design-assets/fixtures/minimal-first-screen.html \
  --size mobile --json --out /tmp/design-render-pi-smoke
# 期望：RND-1..7 ✅ · RND-8 4 条 info · verdict PASS · exit 0
```

**T5 的部署结论（2026-11-05）：已部署。** evidence 文本入库后技能树指纹变了，按同一顺序重跑：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 105 资源；registry cb10df1ee268；技能树 7691c7d951962664
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # 105 不变
cd ~/my-pi-skills && ./install-design-router.sh
```

部署后 `~/.pi` 副本的 `design-evidence` 冒烟（写 /tmp，不污染部署副本）：

```bash
node ~/.pi/agent/extensions/design-router/scripts/design-evidence.mjs \
  --slug linear-dark --root /tmp/t5-pi-evidence --shots /tmp/t5-pi-shots --force
# 期望：success 1 / failed 0 / skipped 0 · linear-dark 1580 色 · 42 tokens · exit 0
```

三处指纹对齐：repo / `~/.agents` / `~/.pi` 同为 `sha256:7691c7d951962664`；`~/.dsh` data 同步为 `cb10df1ee268` / `7691c7d951962664` / 105。DSH 的 `index.*` 本轮未改（T5 只加 CLI，没加工具），不需要为它重启 DSH；若要在 DSH 会话里看到新 manifest，按旧规矩重启。

⚠️ **workbuddy / codex / claude / trae 四处的技能副本仍是旧指纹 `5c462378b7a2b0ab`**（T4 之前就没同步过，不是本轮回归；T5 也未跑 `--all-platforms`）。需要时跑 `./install-design-router.sh --all-platforms` 一次性分发。

**T6 的部署结论（2026-11-05）：已部署。** 本轮**没有**改 `skills/design-mode/`：技能树指纹仍 `sha256:7691c7d951962664`、registry 仍 `cb10df1ee268` / 105，所以**不需要** `build-registry.mjs` 与 `sync-dsh.mjs`（DSH 的 `data/` 无需动）。实际只做三步：

```bash
cd ~/my-pi-skills && ./install-design-router.sh     # extension → ~/.pi（含 index.ts 与 checks/evidence.mjs）
cp extensions/design-router/checks/evidence.mjs \
   ~/.dsh/.agent-presets/my-agent/plugins/design-router/checks/   # DSH 手工副本：checks 新增文件
# DSH 的 index.mjs / index.test.mjs 也是手工副本，已同步（design_lookup / design_route + 2 条新测试）
```

部署后验证（不是只看仓库路径）：

```bash
node ~/.pi/agent/extensions/design-router/checks/tool-smoke.test.mjs   # 21 条断言全绿（部署副本）
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/index.test.mjs  # 22 tests / 21 pass / 1 skipped
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望：repo / pi / 共享层 仍同为 sha256:7691c7d951962664（四个旧平台仍 5c462378b7a2b0ab，已知滞后）
```

DSH 会话里要看到新的工具描述仍需重启 DSH（插件 bundle 不热更）；工具行为由 `node --test` 先钉住，不靠会话验证。

**T7 的部署结论（2026-11-05）：已部署。** 本轮**改了** `skills/design-mode/assets/evidence/`（+2 条、−2 条假快照），技能树指纹因此变了一次：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 105 资源；registry cb10df1ee268；技能树 7691c7d951962664 → fb916ef194e3e398
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # 105 不变；registry 指纹不变
cd ~/my-pi-skills && ./install-design-router.sh                          # extension + skill（含 6 条 evidence）
```

本轮还改了 `checks/tool-smoke.test.mjs`（去掉写死 slug 的样本），它随 `install-design-router.sh` 的整目录 rsync 进 `~/.pi`；DSH 的 `index.mjs` / `index.test.mjs` 是手工副本，本轮**只改了 `index.test.mjs`**（同一条断言改成隔离空 assets 目录），`index.mjs` 与 `checks/evidence.mjs` 未动。

部署后验证（全部实跑，不是看仓库路径）：

```bash
node ~/.pi/agent/extensions/design-router/checks/tool-smoke.test.mjs      # 22 条 ✅（部署副本）
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/index.test.mjs  # 22 tests / 21 pass / 1 skipped
node ~/.pi/agent/extensions/design-router/scripts/design-evidence.mjs \
  --slug refero-design --root /tmp/t7-pi-evidence --shots /tmp/t7-pi-shots --force
# 期望：success 1 / failed 0 / skipped 0 · 25371 色 · 50 tokens · 6,925 字节
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望：repo / pi / 共享层 三处同为 sha256:fb916ef194e3e398（workbuddy/codex/claude/trae 四处仍 5c462378b7a2b0ab，已知滞后）
```

**T8 的部署结论（2026-11-05）：已部署，技能树指纹未变。** 本轮只改 `extensions/design-router/`（代码 + README）与 DSH 手工副本，**没有改 `skills/design-mode/`**。仍按老顺序跑了一遍，结果三项数据都没动（105 / `cb10df1ee268` / `fb916ef194e3e398`）：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 105 资源；registry cb10df1ee268；技能树 fb916ef194e3e398
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # 105 → 105；指纹不变
cd ~/my-pi-skills && ./install-design-router.sh                          # extension → ~/.pi（含新 evidence.mjs / tool-smoke / index.ts）
cp extensions/design-router/checks/evidence.mjs \
   ~/.dsh/.agent-presets/my-agent/plugins/design-router/checks/           # DSH 手工副本
# DSH 的 index.mjs（fontTone）与 index.test.mjs（+1 条 T8 测试）也是手工改的
```

部署后验证（全部实跑，不是看仓库路径）：

```bash
node ~/.pi/agent/extensions/design-router/scripts/design-evidence.mjs \
  --slug refero-design --root /tmp/t8-pi-evidence --shots /tmp/t8-pi-shots --force
# 期望：success 1 / failed 0 / skipped 0 · 23800 色 · 50 tokens · 6,925 字节（新判定对真实页面不误报）
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/index.test.mjs  # 23 tests / 22 pass / 1 skipped
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望：repo / pi / 共享层 三处同为 sha256:fb916ef194e3e398（另四个旧平台仍 5c462378b7a2b0ab，已知滞后）
```

DSH 会话里要看到新的 `fontTone` 行为仍需重启 dsh（插件 bundle 不热更）；行为由 `node --test` 先钉住。

**T9 的部署结论（2026-11-05）：已部署，技能树与 registry 指纹都未变。** 本轮只改 `extensions/design-router/`（`design-render.mjs`、测试、两个新 fixture、README）与 `docs/design-assets/{SPEC,HANDOFF}.md`，**没有改 `skills/design-mode/`**。仍按老顺序跑了一遍，三项数据都没动（105 / `cb10df1ee268` / `fb916ef194e3e398`）：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 105 资源；registry cb10df1ee268；技能树 fb916ef194e3e398
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # 105 → 105；指纹不变
cd ~/my-pi-skills && ./install-design-router.sh                          # extension → ~/.pi（含 RND-9、两个假页面 fixture、README）
```

DSH 插件副本本轮**没有需要同步的文件**（它的 `checks/` 不含 `design-render`，`index.mjs` / `index.test.mjs` / `checks/evidence.mjs` 也没动）；`node --test` 照跑作为回归。

部署后验证（全部实跑，不是看仓库路径）：

```bash
node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs \
  ~/my-pi-skills/docs/design-assets/fixtures/minimal-first-screen.html \
  --size mobile --json --out /tmp/t9-pi-smoke
# 期望：RND-1..8 正常 · RND-9 ✅ · verdict PASS · exit 0（正常页面仍 PASS）

node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs \
  ~/.pi/agent/extensions/design-router/fixtures/fake-cloudflare.html --size mobile --out /tmp/t9-pi-fake
# 期望：verdict BLOCK · exit 1 · 命中「Sorry, you have been blocked」· 不建 /tmp/t9-pi-fake
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/index.test.mjs  # 23 tests / 22 pass / 1 skipped（未动，回归）
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望：repo / pi / 共享层 三处同为 sha256:fb916ef194e3e398（另四个旧平台仍 5c462378b7a2b0ab，已知滞后）
```

**T10 的部署结论（2026-11-05）：未改代码、未改资产，三项指纹全部未变。** 本轮只改 `docs/design-assets/HANDOFF.md`（审计结论与下一个 Prompt），`extensions/design-router/` 与 `skills/design-mode/` 一个字节都没动。仍按老顺序跑了一遍作对账，结果仍是 105 / `cb10df1ee268` / `fb916ef194e3e398`：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 105 资源；registry cb10df1ee268；技能树 fb916ef194e3e398
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # 105 → 105；指纹不变
cd ~/my-pi-skills && ./install-design-router.sh                          # 副本内容未变，rsync 无实质差异
node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs \
  ~/my-pi-skills/docs/design-assets/fixtures/minimal-first-screen.html \
  --size mobile --json --out /tmp/t10-pi-smoke
# 期望：verdict PASS · exit 0（部署副本仍可用）
```

三关审计的现场证据（不进仓库）：`/tmp/t10-uiverse/render.json`（RND-9 拦截）、`/tmp/t10-gh-kami/render.json`（GitHub 仓库页 = GitHub 自己的 UI）。

**T11 的部署结论（2026-11-05）：已部署（A 路，改了数据与资产）。** 本轮按顺序完整跑了一遍，没有跳步：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 108 资源；registry 4f1ddf9ee5b5
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # 105 → 108；指纹 cb10df1ee268 → 4f1ddf9ee5b5
cd ~/my-pi-skills && ./install-design-router.sh                          # extension → ~/.pi；skill → ~/.agents（含 3 条新 evidence）
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # evidence 入库后再跑一次：技能树 fb916ef194e3e398 → f8e1559ad2d4d1d6
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs        # manifest 三个字段对齐
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望：repo / pi / 共享层 三处同为 sha256:f8e1559ad2d4d1d6（workbuddy/codex/claude/trae 四处仍 5c462378b7a2b0ab，已知滞后）
```

顺序上有一条必须记住：**evidence 必须先采、build-registry 必须后跑**。技能树指纹覆盖 `assets/evidence/`，先 build 再采 evidence 会让 manifest 与真树不一致，`integration.test.mjs` 直接红。

**T12 的部署结论（2026-11-05）：已部署（两条都走「增」，改了数据与资产）。** 同样的顺序又跑了一遍：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs   # 110 资源；registry ce807f1e0987
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs         # 108 → 110；指纹 4f1ddf9ee5b5 → ce807f1e0987
cd ~/my-pi-skills && ./install-design-router.sh                           # extension → ~/.pi；skill → ~/.agents（含 2 条新 evidence）
node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs    # evidence 入库后再跑一次：技能树 f8e1559ad2d4d1d6 → fe25e656b266caff
node ~/my-pi-skills/extensions/design-router/scripts/sync-dsh.mjs         # manifest 三个字段对齐
node ~/.dsh/.agent-presets/my-agent/plugins/design-router/scripts/check-checks-sync.mjs
# 期望：repo / pi / 共享层 三处同为 sha256:fe25e656b266caff（workbuddy/codex/claude/trae 四处仍 5c462378b7a2b0ab，已知滞后）
```

DSH 侧只同步 `data/`（`registry.json` + `manifest.json`），`checks/` 与 `index.*` 本轮未改、不需要手工拷；但**运行中的 dsh 已加载旧 registry，要重启 dsh 才会在会话里看到 110 条与 8 桶快照**。仓库路径与 `~/.pi` 副本的 `design_route` 已实测一致（两者输出逐字相同，均读到 `~/.agents` 的两条新快照）。

---

## 8. 工作区状态（2026-11-05 T12 结束）

**仓库内未提交**（`~/my-pi-skills`，含 T2a/T2b 遗留 + T3/T4/T5/T6/T7/T8/T9 改动）：

```
新增  skills/design-mode/assets/tokens/{editorial,bold,warmpaper,liquid,dataviz,retro}.css
新增  skills/design-mode/assets/signature.json
新增  extensions/design-router/scripts/design-tokens.mjs
新增  extensions/design-router/scripts/cdp.mjs               （零依赖 CDP 通道 + --selftest）
新增  extensions/design-router/scripts/png.mjs               （纯函数 PNG 解码 + 颜色计数）
新增  extensions/design-router/checks/render-static.mjs      （RND-1 / RND-3 纯函数）
新增  extensions/design-router/checks/render-static.test.mjs （35 断言）
新增  extensions/design-router/scripts/design-render.mjs     （CLI：RND-1..9 组装 + --selftest；T9 加 RND-9）
新增  extensions/design-router/checks/design-render.test.mjs （**127** 断言：T4 的 107 + T9 的 20，无浏览器）
新增  extensions/design-router/checks/evidence.mjs           （EVD-1/3/6/7 schema + 批量决策 + T6 读取层 + **T8 页面身份 pageIdentity**）
新增  extensions/design-router/checks/evidence.test.mjs     （**127** 断言：T5 的 84 + T6 的 24 + T7 读真实 6 条 + T8 的 18）
改动  extensions/design-router/checks/tool-smoke.test.mjs   （7 → **29** 断言：8→9 工具 + lookup/route 快照接线 + 36 格 existsSync + T8 fontTone 七条）
改动  extensions/design-router/checks/pi-harness.mjs       （+ runRaw，暴露 details）
改动  extensions/design-router/index.ts                     （第 9 工具 design_tokens + T6 lookup/route 输出 evidence + **T8 fontTone 修「无衬线」误判**）
改动  extensions/design-router/README.md                    （CLI: design-render 段 + 「证据快照」段 + T8 页面身份段 + **T9 RND-9 段 / 89 条自检** + 现状 6 条）
改动  docs/design-assets/HANDOFF.md
改动  docs/design-assets/SPEC.md                      （§6.3 规则表加 RND-9 行）
新增  extensions/design-router/scripts/design-evidence.mjs  （CLI：quality≥良 → tokens + 截图 + 幂等写盘；T8 采集 textHead + 截图前判页面身份）
新增  skills/design-mode/assets/evidence/{linear-dark,lucide,dembrandt,google-fonts}/{tokens.json,META.json}
新增  skills/design-mode/assets/evidence/{refero-design,saasui-dashboard}/{tokens.json,META.json}   （T7）
新增  skills/design-mode/assets/evidence/{studio-dumbar,flashbak,poster-house}/{tokens.json,META.json}  （T11）
新增  skills/design-mode/assets/evidence/{tw93-blog,blobmaker}/{tokens.json,META.json}  （T12）
改动  skills/design-mode/references/registry.md        （T11：R 表 +3 行六栏；桶表代表资源 +3 处）
改动  skills/design-mode/references/registry.md        （T12：R 表 +2 行六栏；桶表代表资源 +2 处）
改动  extensions/design-router/scripts/build-registry.mjs     （T11：SLUG_BY_KEYWORD / BUCKET_BY_KEYWORD 各 +3；B1·1 +3、B2·1 +2）
改动  extensions/design-router/scripts/build-registry.mjs     （T12：SLUG_BY_KEYWORD / BUCKET_BY_KEYWORD 各 +2；B2·1 +1、C2·1 +1）
改动  extensions/design-router/data/registry.json             （T11：105 → 108 条，指纹 cb10df1ee268 → 4f1ddf9ee5b5）
改动  extensions/design-router/data/registry.json             （T12：108 → 110 条，指纹 4f1ddf9ee5b5 → ce807f1e0987）
改动  extensions/design-router/data/manifest.json             （T11：designReferencesHash → sha256:f8e1559ad2d4d1d6）
改动  extensions/design-router/data/manifest.json             （T12：designReferencesHash → sha256:fe25e656b266caff）
新增  extensions/design-router/fixtures/{clip,scroll-ok,sr-only,comment-broken}.html
新增  extensions/design-router/fixtures/{fake-cloudflare,fake-moved}.html   （T9 回归样本：本地复刻 T7 两起假页面，不联网）
新增  extensions/design-router/checks/png.test.mjs           （28 断言，自带最小 PNG 编码器）
新增  extensions/design-router/checks/{buckets,contrast,design-tokens,docs}.test.mjs
新增  docs/design-assets/O1-SIGNATURE-DRAFT.md
新增  docs/design-assets/CHANNEL.md
新增  docs/design-assets/fixtures/minimal-first-screen.html （G2 验收夹具，不进 registry）
改动  extensions/design-router/checks/docs.test.mjs          （DOC-1..4 → DOC-1..7，15 → 25 断言）
改动  extensions/design-router/checks/{contrast,tokens}.ts / tokens.test.mjs   （T2a 的三个 bug 修复）
改动  extensions/design-router/data/registry.json     （Kami 骨架行的「所有场景常驻」改为按桶优先）
改动  extensions/design-router/data/manifest.json
      registryGenerated     01056226ff60 → cb10df1ee268（T4 收尾不变）
      designReferencesHash  sha256:029423f3a6b195e2 → sha256:e9e35b19bed18acb → sha256:737d7d553c6aeb57 → sha256:7691c7d951962664（T5）→ sha256:fb916ef194e3e398（T7）
改动  skills/design-mode/{SKILL.md, references/workflow.md, references/ui-quickfix.md, references/registry.md}
```

`registry.json` **资源计数在 T4–T10 期间仍是 105**；T4 收尾只把 1c 与 ui-quickfix 接到 `design-render`，技能树指纹 `737d7d553c6aeb57`；T5 新增 4 条 evidence 文本后变为 `7691c7d951962664`。**T6 只改 `extensions/design-router/` 下的代码与文档，技能树指纹、registry 指纹（`cb10df1ee268`）、资源计数 105 全部不变。** `assets/tokens` 与 `signature.json` 的取值本轮没有动。**T7 改了 `assets/evidence/`（6 条）与 `checks/tool-smoke.test.mjs`：技能树指纹 `7691c7d951962664` → `fb916ef194e3e398`，registry 指纹 `cb10df1ee268` 与资源计数 105 仍不变。** **T8 只改 `extensions/design-router/` 的代码与 README + 本文：技能树指纹仍 `fb916ef194e3e398`、registry 指纹 `cb10df1ee268`、资源计数 105、6 条 evidence（含质量与桶）全部未动。** **T9 只改 `design-render.mjs`、`design-render.test.mjs`、两个新 fixture、README、SPEC §6.3 与本文：同样三项数据（105 / `cb10df1ee268` / `fb916ef194e3e398`）与 6 条 evidence 全未动。** **T10 只改本文：代码、fixture、assets、台账、截图全部零改动；三项数据（105 / `cb10df1ee268` / `fb916ef194e3e398`）与 6 条 evidence、8 条台账记录逐字节未变。** **T11 改了 registry.md（+3 行）、`build-registry.mjs`（关键词与 routes）、`data/` 两个生成物与 `assets/evidence/`（+3 条）：资源计数 105 → **108**，registry 指纹 `cb10df1ee268` → **`4f1ddf9ee5b5`**，技能树指纹 `fb916ef194e3e398` → **`f8e1559ad2d4d1d6`**；6 条旧 evidence 逐个字节未变（见 §9.1.7 对账表），没有 `--force` 重采任何一条。** **T12 改了 registry.md（+2 行）、`build-registry.mjs`（关键词与 routes）、`data/` 两个生成物与 `assets/evidence/`（+2 条）：资源计数 108 → **110**，registry 指纹 `4f1ddf9ee5b5` → **`ce807f1e0987`**，技能树指纹 `f8e1559ad2d4d1d6` → **`fe25e656b266caff`**；9 条旧 evidence 逐个字节未变（见 §9.1.8 对账表），没有 `--force` 重采任何一条。**

**T5 新增证据体积**：T5 当时 4 条共 18,293 字节（8 个文件）。T7 后 6 条共 28,915 字节（12 个文件），单文件最大 7,549 字节（dembrandt 的 `tokens.json`，两份合计 7,837 字节）。**T11 后 9 条共 33,005 字节（18 个文件）**；新增 3 条合计 4,090 字节（studio-dumbar 1,126 / flashbak 1,078 / poster-house 1,886，各含 `tokens.json` + `META.json`）。**T12 后 11 条共 37,295 字节（22 个文件）**；新增 2 条合计 4,290 字节（tw93-blog 2,599 / blobmaker 1,691）。仍远低于 2MB / 40KB 上限；截图 22 张在 `~/.dsh/design-evidence/`（不进 git）。`evidence.test.mjs` 对真实 evidence 文件跑同一套上限。

**仓库外**（不进 git）：

```
~/.agents/skills/design-mode/**                   已部署（含 DOC-5..7、evidence 11 条与 design-evidence CLI）
~/.pi/agent/extensions/design-router/**                 已部署（含 design-render / design-evidence CLI、fixtures、README 与工具核心）
~/.dsh/.agent-presets/my-agent/plugins/design-router/
  index.mjs / index.test.mjs                            已手工接入 design_tokens；T7 改 index.test.mjs 一条断言；T8 改 fontTone 并 +1 条测试
  checks/evidence.mjs                                   T8 新增 pageIdentity（手工 cp，install 脚本不管它）
  scripts/design-tokens.mjs                             已拷贝
  data/{registry.json,manifest.json}                    已由 sync-dsh.mjs 对齐（110 / ce807f1e0987，技能树 fe25e656b266caff）
~/.dsh/design-evidence/minimal-first-screen/            G2 截图与 render.json（本地，不进 git）
~/.dsh/design-evidence/{linear-dark,lucide,dembrandt,google-fonts}/{desktop,mobile}.png
                                                        T5 截图（本地，不进 git）
~/.dsh/design-evidence/{refero-design,saasui-dashboard}/{desktop,mobile}.png
                                                        T7 新增截图（本地，不进 git）
~/.dsh/design-evidence/{studio-dumbar,flashbak,poster-house}/{desktop,mobile}.png
                                                        T11 新增截图（本地，不进 git）
~/.dsh/design-evidence/{tw93-blog,blobmaker}/{desktop,mobile}.png
                                                        T12 新增截图（本地，不进 git）
~/.dsh/design-router-quality.json                       质量台账（本地，不进 git）：13 条 = 优 2 / 良 9 / 差 2；~/.pi 同名文件同为 13 条（T12 两条新记录均已双写）
```

提交建议（TDD 红绿可追溯，与 T2a 分两个 commit）：
`test(T2a/T2b): 8 桶契约、签名一致性、DOC-1..4 断言` + `feat(T2b): 6 桶 token 契约、signature.json 与 design_tokens 取用工具`。

T3 单独一个 commit：`feat(T3): CDP 渲染通道、PNG 解码与 RND-1/RND-3 静态判定`（含两个新测试文件与 `CHANNEL.md`）。

T4 单独一个 commit：`feat(T4): design-render CLI、RND-2/4/6/7/8 动态判定与 4 个 fixture`（含 `design-render.test.mjs`、四个 html 与本文）。

T4 收尾可并入同一个 commit，或单独一个 `docs(T4): 1c 接线 design-render、README CLI 段与 G2 首屏夹具`：含 DOC-5..7、`docs.test.mjs`、`minimal-first-screen.html`、manifest 新指纹。

T5 单独一个 commit：`feat(T5): evidence schema、design-evidence 生成器与 4 条真实快照`（含 `evidence.mjs`、`design-evidence.mjs`、`evidence.test.mjs`、`assets/evidence/**`、manifest 新指纹与本文）。注意 evidence 是数据不是 registry 资源，资源计数保持 105。

T6 单独一个 commit：`feat(T6): evidence 读取层接进 lookup/route（stale / EVD-5 断链 / 体积断言）`（含 `evidence.mjs` 读取层、两端 `index.*`、`tool-smoke` 与 `evidence.test` 新断言、README 证据快照段、本文）。DSH 的 `index.mjs` / `index.test.mjs` / `checks/evidence.mjs` 是仓库外手工副本，不随该 commit；部署步骤见 §7。

T7 单独一个 commit：`feat(T7): 补 2 条带桶快照、G3 转 PASS，tool-smoke 的未采集断言与数据脱钩`（含 `assets/evidence/{refero-design,saasui-dashboard}/**`、`tool-smoke.test.mjs` 的隔离空 assets 断言、manifest 新指纹 `fb916ef194e3e398` 与本文）。台账 `~/.dsh/design-router-quality.json` 与截图都在仓库外，不随该 commit；DSH 只改了 `index.test.mjs`。

T8 单独一个 commit：`fix(T8): 生成器拦拦截页/迁移页、修 design_diversity 的「无衬线」误判`（含 `checks/evidence.mjs` 的 `pageIdentity`、`scripts/design-evidence.mjs` 的 `textHead` 采集与截图前判定、`evidence.test.mjs` +18 条、`tool-smoke.test.mjs` +7 条、`index.ts` 的 `fontTone`、README 页面身份段与本文）。数据、桶、registry、技能树指纹都不变；DSH 的 `index.mjs` / `index.test.mjs` / `checks/evidence.mjs` 是仓库外手工副本，不随该 commit。

T12 单独一个 commit：`feat(T12): 补 warmpaper/liquid 两条带桶快照（Tw93 博客 + Blobmaker）`（含 `assets/evidence/{tw93-blog,blobmaker}/**`、`registry.md` +2 行、`build-registry.mjs` 的 slug/bucket 各 +2 与 `B2·1` / `C2·1` 各 +1、`data/` 新指纹 `ce807f1e0987` / `fe25e656b266caff` 与本文）。台账与截图都在仓库外，不随该 commit；DSH 只同步 `data/`。

---

## 9. 坑位与结论（踩过的，别重踩）

### 9.1 T4 实测结论（2026-11-05）

**基线**：回归 **17/17 文件 · 700 断言**（`design-render.test.mjs` 107 条；`docs.test.mjs` 15 → 25 条）；self-test 全过（registry 105 / 9 路由，指纹 `cb10df1ee268` / `737d7d553c6aeb57`）；DSH **20 tests / 19 pass / 1 skipped**；`cdp.mjs --selftest` **18 条 ✅**；`design-render.mjs --selftest` **56 条 ✅**。

| fixture | 视口 | verdict | 关键 finding |
| --- | --- | --- | --- |
| `clip.html` | desktop 1440 / mobile 375 | **BLOCK** | RND-2 error：`#wide` 右边界 1817px 超出视口（桌面同样超 1440）；祖先 `div.clip` 是 `overflow-x:clip`，**不豁免** |
| `scroll-ok.html` | desktop / mobile | **PASS**（只 info） | 0 error；1800px 行装在 `overflow:auto` 容器里（scrollWidth 1800 > clientWidth 338）→ 豁免 |
| `sr-only.html` | mobile | **PASS**（只 info） | 0 error；`sr-only` 的 1px + clip 不产生 RND-2 |
| `comment-broken.html` | mobile | **BLOCK** | RND-1 error：嵌套注释；行号指向内层 `/*` 所在行 |

- **375 视口**：每张图 `innerWidth === 375`（走 Emulation），截图 375 宽（`deviceScaleFactor=1`）；颜色数 326–721，全部过 RND-5。
- **真实证据**：`node scripts/design-render.mjs fixtures/clip.html --size mobile --json` → exit 1，落 `~/.dsh/design-evidence/clip/{mobile.png,render.json}`（721 色、innerWidth 375、1 条 RND-2 + 4 条 RND-8）。截图里宽行被 `clip` 切断、看着"只是截断"，正是 RND-2 要抓的假象。
**G2 实跑（2026-11-05，工具结论 = 人工结论）**

T2 的 minimal 首屏产物此前不存在，按用户指令新建 **`docs/design-assets/fixtures/minimal-first-screen.html`**（只作验收夹具；不登记 registry，资源计数仍 105；不参与 `--selftest` 的四个 fixture）。取值来自 `assets/tokens/minimal.css`；本页消费 36 个变量（契约共 37，`--shadow-1` 按「无装饰阴影」不声明），全部有定义且被引用。

```bash
node ~/my-pi-skills/extensions/design-router/scripts/design-render.mjs \
  docs/design-assets/fixtures/minimal-first-screen.html --size desktop,mobile --json
# exit 0 · verdict PASS · 0 error / 0 warn / 8 info
# desktop 1440×900 innerWidth 1440 · 1374 色 · 49 元素 · 0 overflow · 0 hidden
# mobile  375×812  innerWidth 375  · 1361 色 · 49 元素 · 0 overflow · 0 hidden
```

| 规则 | 工具结论 | 人工核对（看截图 + 回源码） | 一致 |
| --- | --- | --- | --- |
| RND-1 注释自毁 | 0 条 | `<style>` 只有一段说明注释，无嵌套定界符；`h1` 实取 72px，`:root` 没被吞 | ✅ |
| RND-2 逐元素溢出 | 0 条 | 1440 / 375 两图右侧均无裁切，移动端内容全落在 375 内 | ✅ |
| RND-3 令牌断链 | 0 条 | 36 个 `var()` 全部有定义、全部被引用（0 未定义 / 0 未引用） | ✅ |
| RND-4 CJK 回退 | 0 条 | 中文标题/正文/按钮无 tofu；字体栈落到 Source Han Sans SC / PingFang 回退 | ✅ |
| RND-5 截图非空 | 0 条 | 两图非纯色（1374 / 1361 色），文字、按钮、代码卡都可见 | ✅ |
| RND-6 视口断言 | 0 条 | 截图 1440×900 / 375×812，`innerWidth` 1440 / 375 | ✅ |
| RND-7 首屏透明态 | 0 条 | 首屏没有 `opacity:0` / `visibility:hidden`，无入场依赖 | ✅ |
| RND-8 计算样式 | 8 条 info | body 16px、h1 72→28px、.btn 14px/radius 8、.card 16px/radius 6，与 minimal 契约一致 | ✅ |

**结论：工具 PASS 与人工 PASS 一致，无 waiver。** 部署后再用 `~/.pi` 副本跑 `--size mobile` 冒烟，同样 PASS（0 error / 0 warn / 4 info，exit 0），证明部署后的 CLI 真能跑。

T4 收尾的 DOC-5..7、部署、G2 均已完成；T4 不再有未做项。

### 9.1.1 T5 实测结论（2026-11-05）

**基线**：回归 **18/18 文件 · 785 断言**（`evidence.test.mjs` 84 条）；self-test 全过（registry 105 / 9 路由，指纹 `cb10df1ee268` / `7691c7d951962664`）；DSH **20 tests / 19 pass / 1 skipped**；`cdp.mjs --selftest` 18 条 ✅；`design-render.mjs --selftest` 56 条 ✅。

**真实批量**（`node scripts/design-evidence.mjs`，本机质量台账）：候选 4 条，success 4 / failed 0 / skipped 0。

| slug | 质量 | 桶 | 截图 | 颜色数 | tokens | 文本字节 |
| --- | --- | --- | --- | --- | --- | --- |
| linear-dark | 优 | darktech | desktop+mobile | 1580 | 42 | 6,236 |
| lucide | 优 | —（null） | desktop+mobile | 1077 | 14 | 2,281 |
| dembrandt | 良 | —（null） | desktop+mobile | 7798 | 57 | 7,837 |
| google-fonts | 良 | —（null） | desktop+mobile | 2648 | 13 | 1,939 |

- **为什么不是 20 条**：`registry.json` 的 quality 被 `build-registry` 一律重置为 `未评估`，真源是本地台账；本机台账只有 5 条（优 2 / 良 2 / 中 1），所以 quality≥良 只有 4 条。**没有把未评估资源混进来凑数**，`--min-quality` 留作显式放宽入口。这是本单元唯一未达 20 条的地方，属数据侧缺口，不是生成器漏跑。
- **幂等（真跑）**：第二次执行 success 0 / failed 0 / skipped 4，8 个文件 mtime 全部未变；没有出现第二份目录。
- **404 / schema / 体积（测试钉）**：`evidence.test.mjs` 用假 snapshot 覆盖 404 → failed + 原因且不建目录、tokens 缺 selector/source → EVD-1 且不落文件、单条 41KB → EVD-7 且不落文件、skipped/failed 缺原因 → EVD-6。
- **人工核对**：抽查 `linear-dark/mobile.png` 与 `lucide/desktop.png`，分别是 shadcn 的 Linear 设计页与 Lucide 官网真实首屏；`innerWidth` 375 / 1440 由通道回读断言，不是假图。
- **部署**：按 `build-registry → sync-dsh → install-design-router.sh` 重跑；三处指纹同为 `sha256:7691c7d951962664`；`~/.pi` 副本 `design-evidence --slug linear-dark` 冒烟 success 1。

### 9.1.2 T6 实测结论（2026-11-05）

**基线**：回归 **18/18 文件 · 823 断言**（`evidence.test.mjs` 84→108，`tool-smoke.test.mjs` 7→21）；self-test 全过（registry 105 / 9 路由，指纹 `cb10df1ee268` / `7691c7d951962664`）；DSH **22 tests / 21 pass / 1 skipped**；`cdp.mjs --selftest` 18 条 ✅；`design-render.mjs --selftest` 56 条 ✅。

**先红后绿**：写完断言时 `evidence.test.mjs` 因 `STALE_DAYS` 未导出直接红；`tool-smoke` 与 DSH `index.test.mjs` 各红 8 条左右（lookup 不带路径、无 stale、无 EVD-5）；实现读取层 + 两端装配后全绿。

| 验收断言 | 结果 |
| --- | --- |
| 91 天 → stale | ✅ 读取层 / lookup / DSH 三层都钉住；正好 90 天不标（判据是严格大于） |
| 路径缺失 → 无字段 + warn | ✅ `path:null` + `🟡 EVD-5` 汇总；同时断言文本里不出现该 slug 的 META 路径 |
| 断链 | ✅ META 不合格 / slug 与目录不一致 / 坏 JSON → 不输出路径（EVD-3 措辞） |
| 体积 | ✅ 真实数据：4 条共 18,293 字节、单条最大 7,549 字节（上限 2MB / 40KB）；`assets/evidence/**` 只许 `.json` |
| EVD-5 全链路 | ✅ 两端各跑 9×4=36 格，文本里每条 META 路径都 `existsSync` |

**真实跑（现有 4 条 evidence）**

| 入口 | 命中 |
| --- | --- |
| `design_lookup A1·1` | 7 资源 → 快照 1（dembrandt）；缺 6 |
| `design_lookup A2·1` | 15 资源 → 快照 2（linear-dark / dembrandt）；缺 13 |
| `design_lookup A3·1` | 4 资源 → 快照 1（dembrandt）；缺 3 |
| `design_lookup C1·1` | 22 资源 → 快照 2（lucide / google-fonts）；缺 20 |
| `design_route SaaS 落地页` | 快照 1（linear-dark，darktech 次桶） |
| `design_route 数据仪表盘` | 快照 1（linear-dark） |
| `design_route 文档博客 / 海报品牌` | 0 快照（editorial / bold / retro / warmpaper 全无） |

36 格总计：**4 格有快照**，快照出现 6 次，去重后正好 4 条（dembrandt / linear-dark / lucide / google-fonts）。路径解析到 `~/.agents/skills/design-mode/assets/evidence/...`（运行时共享层），全部真实存在。

**G3 结论：未通过（数据侧，不是代码侧）**

- 工具侧已满足「不启浏览器」：上述路径全部来自 `existsSync` 的文本快照，环节 1 无需再开浏览器。
- 但「只靠快照出 3 个候选」凑不齐「≥2 个风格桶」：4 条里**只有 linear-dark 带桶**（darktech），lucide / dembrandt / google-fonts 的 `META.bucket` 都是 `null`（registry 里本就是工具/素材站）。用 linear-dark + dembrandt + lucide 实跑 `design_diversity` → **FAIL**（c1↔c2 同为中性(暗)、c2↔c3 来源同为「未标注」）。
- 根因：质量台账只有 5 条记录、quality≥良 只有 4 条（T5 已记录），其中仅 1 条是带桶的风格页。**没有为了过 G3 造快照或改 META 质量，也没有放宽「≥2 桶」口径。**
- 复验路径：先补台账（`design_quality report`，只记客观使用证据）→ 重跑 `design-evidence.mjs` → 再跑本节两条入口。至少要有 2 个带不同桶的快照，3 候选才可能过 `design_diversity`。

**顺带发现的存量缺陷（未修，非 T6 范围）**：`design_diversity` 的 `fontTone` 正则先匹配「衬线」，于是「无衬线」被判成「衬线」；G3 复验时三候选全标「衬线」，属该缺陷，不是快照问题。修它会改环节 1 的判定结果，应单开单元并补反例（含「无衬线/黑体」反例）。

> **本节已被 T7 取代**：T7 补齐台账与带桶快照后复验 **G3 = PASS**，见 §9.1.3。

### 9.1.3 T7 实测结论（2026-11-05）

**基线**：回归 **18/18 文件 · 824 断言**（`tool-smoke.test.mjs` 21 → 22）；self-test 全过（registry 105 / 9 路由，指纹 `cb10df1ee268` / `fb916ef194e3e398`）；DSH **22 tests / 21 pass / 1 skipped**；`cdp.mjs --selftest` 18 条 ✅；`design-render.mjs --selftest` 56 条 ✅。

**做法：先客观验证，再记台账，最后才生成快照。** 每条候选都过三关——`design-render`（真浏览器，1440 + 375 两视口，RND-1..8）、`dembrandt`（真浏览器 token 提取，另一条独立通道）、**截图人工核对**；三关都过才用 `design_quality report` 写良。

| 资源 | 桶 | design-render | dembrandt | 台账 | 快照 |
| --- | --- | --- | --- | --- | --- |
| refero-design | minimal | PASS-WITH-WAIVER（error 0 / warn 8 全是 RND-7 首屏入场动画） | 5 colors / 19 text styles | 中 → **良** | ✅ 50 tokens |
| saasui-dashboard | dataviz | PASS（0 / 0 / 4 info） | 6 colors / 13 text styles | 未评估 → **良** | ✅ 26 tokens |
| uiverse | bold | PASS（0 / 0 / 4 info） | 11 colors / 30 text styles | 良 → **差（撤回）** | ❌ 删除 |
| liquid-gooey | liquid | PASS（0 / 0 / 8 info） | 5 colors / 7 text styles | 良 → **差（撤回）** | ❌ 删除 |

**两起假快照（本轮最重要的发现）**：uiverse 的截图其实是 Cloudflare「Sorry, you have been blocked」拦截页，liquid-gooey 的是「Liquid Gooey moved to a new home → libraries.dev」迁移提示页。两者的 `textLength` 都过 40、颜色数都过 8，`design-render` 与 `dembrandt` 也都报成功——**四条自动信号全部通过，只有看图才发现**。处置：删 `assets/evidence/<slug>/` 与截图，`design_quality report` 改成差并写明撤回理由；没有改 META、没有保留凑数。

**被客观验证淘汰的候选（0 条进台账）**：beautiful-ui（RND-2 1 条 + RND-3 14 条）、transitions-dev（31 + 120）、aceternity（27 + 1）、21st-dev（86 + 17）、beui（RND-2 587 条）、boardui（连着两次 CDP 断开）、minimal.gallery（HTTP 000 不可达）。它们的页面本身有布局/断链问题或不可达，不进池子，门槛未动。

**快照账（6 条 / 3 条带桶，共 28,915 字节 / 12 文件）**

| slug | 质量 | 桶 | colors | tokens | 文本字节 |
| --- | --- | --- | --- | --- | --- |
| linear-dark | 优 | darktech | 1580 | 42 | 6,236 |
| lucide | 优 | —（null） | 1077 | 14 | 2,281 |
| dembrandt | 良 | —（null） | 7798 | 57 | 7,837 |
| google-fonts | 良 | —（null） | 2648 | 13 | 1,939 |
| **refero-design** | 良 | **minimal** | 24162 | 50 | 6,925 |
| **saasui-dashboard** | 良 | **dataviz** | 60323 | 26 | 3,697 |

**G3 复验（全程不启浏览器，只读部署态的 `~/.agents/.../assets/evidence/`）**

| 入口 | 带出的快照 | 缺失 |
| --- | --- | --- |
| `design_lookup A1·1` | refero-design、dembrandt | 5 |
| `design_lookup A2·1` | linear-dark、refero-design、saasui-dashboard、dembrandt | 11 |
| `design_lookup C1·1` | lucide、google-fonts、saasui-dashboard | 19 |
| `design_route SaaS 落地页` | refero-design、linear-dark | — |
| `design_route 数据仪表盘` | saasui-dashboard、refero-design、linear-dark | — |
| `design_route 文档博客` | refero-design | — |
| `design_route 海报品牌` | **0**（editorial / bold / retro / warmpaper 全无） | — |

3 个候选全部来自上面的快照入口，色/字/桶照抄各自的 `tokens.json` 与 `META.json`：

| 候选 | 色相族 | 字体气质 | 来源桶 |
| --- | --- | --- | --- |
| linear-dark | 中性(暗) `#0A0A0A` | 无衬线/展示（Hanken Grotesk） | darktech |
| refero-design | 中性(亮) `#FFFFFF` | 衬线（kalice） | minimal |
| saasui-dashboard | 中性(亮) `#FFFFFF` | 无衬线/展示（Plus Jakarta Sans） | dataviz |

`design_diversity` → **✅ PASS**（c1↔c2 色相异+字体异+来源异；c1↔c3 色相异；c2↔c3 字体异）。**G3 结论：PASS——3 条快照、3 个风格桶、3 个候选，环节 1 没有再开浏览器。**

**如实记的缺口**

- **20 条目标只到 6 条（差 14）**：不是没跑，是能过双通道客观验证的页面只有这么多。带桶且可渲染的候选共 8 条，7 条页面客观验证不过或不可达（上表），剩下的桶（editorial / retro / warmpaper）在 registry 里只有本地目录或 GitHub 仓库，**没有可渲染的 URL**。补池子的正路是往 registry 加可渲染的带桶来源，不是放宽质量门槛或对未评级资源动手。
- **`design_route 海报品牌` 仍是 0 快照**：G3 按「能出 3 个候选」判通过（用的是 A2·1 的三个桶），海报/品牌类任务在环节 1 仍要另想办法。这一格没被覆盖，别把「G3 PASS」读成「所有场景都有快照」。
- **`design_diversity` 的「无衬线→衬线」正则缺陷仍在**（§9.2 最后几行）。本轮候选写法避开了这个坑（用 `grotesk` / `plus jakarta` / `衬线` 这些能正确命中的词），**这不代表缺陷修好了**。

### 9.1.4 T8 实测结论（2026-11-05）

**基线**：回归 **18/18 文件 · 850 断言**（`evidence.test.mjs` 109→127，`tool-smoke.test.mjs` 22→29）；self-test 全过（registry 105 / 9 路由，指纹 `cb10df1ee268` / `fb916ef194e3e398`）；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` 18 条 ✅；`design-render.mjs --selftest` 56 条 ✅。

**先红后绿**：写完断言时 `evidence.test.mjs` 因 `judgePageIdentity` 尚未导出直接红（ESM 导入报错）；`tool-smoke` 红 2 条（「无衬线」「Inter, sans-serif」都被判成衬线）；DSH `index.test.mjs` 红 1 条（同因）。实现后全绿，断言数 824 → 850。

**防线一：生成器拦假页面**

| 样本 | 来源 | 判定 | 钉住的断言 |
| --- | --- | --- | --- |
| uiverse | T7 真实截图是 Cloudflare「Sorry, you have been blocked」（数据已删，做成快照对象） | `blocked` | kind / 命中具体措辞 / 原因含 Cloudflare |
| liquid-gooey | T7 真实截图是「moved to a new home → libraries.dev」 | `moved` | kind / 命中短语 |
| `fixtures/clip.html` | 仓库里的真实页面 | 不判假 | 真实页面反例 |
| 合成文章 | 正文含 blocked / moved 的正常文章 | 不判假 | 单词不误报 |

- 判定只看**身份区**：正文开头 200 字 + 标题，且**正文优先**（Cloudflare 的标题只有 `Attention Required`，具体措辞在正文）。身份区之外出现「moved」也不算（有断言）。
- 假页面在**截图之前**判：`failed` + 具体原因，文本目录与截图目录都不创建（截图目录改成「真要写图时才 mkdir」）。
- `PAGE_SNAPSHOT` 多采一列 `textHead`；判定逻辑不在浏览器里，全部在 `checks/evidence.mjs` 的纯函数 `pageIdentity`。

**防线二：fontTone 的「无衬线」误判**

修法：先把「无衬线 / `sans-serif`」这层否定从待匹配文本里抹掉，再判 `serif`；类别顺序是 衬线 → 等宽 → 无衬线/展示。

| 输入 | 修前 | 修后 |
| --- | --- | --- |
| 色#0A0A0A/无衬线 | 衬线 ❌ | 无衬线/展示 ✅ |
| 色#111111/黑体展示 | 无衬线/展示 | 无衬线/展示 |
| 色#FDFCF8/衬线大标题 | 衬线 | 衬线 |
| 色#161B22/等宽 IBM Plex Mono | 等宽 | 等宽 |
| 色#FFFFFF/Plus Jakarta Sans | 无衬线/展示 | 无衬线/展示 |
| 字体栈 Inter, sans-serif | 衬线 ❌ | 无衬线/展示 ✅ |
| 字体 Playfair Display, serif | 衬线 | 衬线 |

七条断言在 pi（`tool-smoke.test.mjs`）与 DSH（`index.test.mjs`）各一份，两边实现同源同结果。

**G3 复验（不启浏览器）**：用 §9.1.3 的 3 个候选，这次直接写「无衬线」（不再绕开缺陷）：

| 候选 | 色相族 | 字体气质 | 来源桶 |
| --- | --- | --- | --- |
| linear-dark | 中性(暗) `#0A0A0A` | 无衬线/展示 | darktech |
| refero-design | 中性(亮) `#FFFFFF` | 衬线 | minimal |
| saasui-dashboard | 中性(亮) `#FFFFFF` | 无衬线/展示 | dataviz |

→ **✅ PASS**（c1↔c2 色相异+字体异+来源异；c1↔c3 色相异+来源异；c2↔c3 字体异+来源异）。quality≥良 门槛、「3 候选 ≥2 桶」口径、META 的 quality/bucket 都没动。

**如实记的边界**

- 「`no longer available`」「`has moved to`」这类短语按要求算迁移页；正常页面若正好在正文开头 200 字里写了这句，仍可能被误判。真实 fixture 与合成文章都不触发，但**这不是 100% 覆盖**，人看截图这一步不能取消。
- 只判**首屏身份**：判不了「真实站点但内容被换成无关营销页」这种半假页面。
- 6 条真实快照没有重采，新判定对它们只是「回放同意」（全部不判假）；真正的回归样本是 T7 那两起假页面。

### 9.1.5 T9 实测结论（2026-11-05）

**基线**：回归 **18/18 文件 · 870 断言**（`design-render.test.mjs` 107→127）；self-test 全过（registry 105 / 9 路由，指纹 `cb10df1ee268` / `fb916ef194e3e398`）；DSH **23 tests / 22 pass / 1 skipped**（本轮未动）；`cdp.mjs --selftest` 18 条 ✅；`design-render.mjs --selftest` **89 条** ✅（T4 的 56 + 假页面 29 + 真实页面不误报 4）。

**先红后绿**：先写 20 条 RND-9 断言与两个假页面 fixture，`design-render.test.mjs` 因 `checkPageIdentity` 尚未导出直接红（ESM 导入报错）；实现后转绿，断言数 107 → 127。

| 样本 | 来源 | design-render 结论 | 截图 |
| --- | --- | --- | --- |
| `fake-cloudflare.html` | T7 真实截图（Cloudflare「Sorry, you have been blocked」）的本地复刻 | **BLOCK**：RND-9 error，命中「Sorry, you have been blocked」，kind=blocked | 不写（`shot:null`，目录不存在） |
| `fake-moved.html` | T7 真实截图（「Liquid Gooey has moved to a new home」）的本地复刻 | **BLOCK**：RND-9 error，命中「moved to a new home」，kind=moved | 不写 |
| `clip.html` | 真实 fixture | 仍是 BLOCK（RND-2），但 **RND-9 0 条** | 正常写 |
| `scroll-ok.html` / `sr-only.html` | 真实 fixture | PASS（只 info），RND-9 0 条 | 正常写 |
| `comment-broken.html` | 真实 fixture | 仍是 BLOCK（RND-1），RND-9 0 条 | 正常写 |
| 合成文章（正文含 blocked / moved 词） | 纯函数快照 | RND-9 0 条；身份区（前 200 字）之外的 moved 也不算 | — |

**实现要点**

- 判定本体只有 `checks/evidence.mjs` 的 `pageIdentity` 一份；`design-render` 只 import 后装配成 `RND-9`（rule `render-page-identity-fake`），没有第二套正则。
- 浏览器侧 `PAGE_SNAPSHOT` 只多采 `title` 与正文开头 240 字（`textHead`），判定不在页面里跑。
- 命中即 `break`：不跑第二个视口、不 `mkdir`、不截图；`size.shot=null` + `note:"页面身份未通过，未截图"`，`render.json` 不含 `colors` / `elements` / `styles`。
- 控制台在命中时只打印 RND-9，并明说「RND-1..8 未运行」——不再对假页面逐条打 ✅。
- `--selftest` 为假页面单列分支（通用断言会因没有截图而假红），正常分支另加「真实页面不误报 RND-9」，并验证 `writeReport` 的假页面契约；总数 56 → 89。

**如实记的边界**

- 两个假页面是**本地复刻**（标题与提示措辞照 T7 的截图与结论），不是真实站点；本轮按要求不联网、不重采真实站点。
- 只判**首屏身份**：正文开头 200 字 + 标题。迁移提示若写在首屏之外，不触发 RND-9。
- `settle` 只有 `fonts.ready` + 80ms。若站点先返回 challenge 再自行跳转（>80ms），可能被误判成拦截页——这是当前判定的误判方向，不是漏判方向。
- 6 条真实快照没有重采；真实站点的回归留到下一次采快照时顺带验证。

### 9.1.6 T10 实测结论（2026-11-05）

**基线**：回归 **18/18 文件 · 870 断言**；self-test 全过（registry 105 资源 / 9 路由 / 22 打桶，指纹 `cb10df1ee268` / `fb916ef194e3e398`）；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。本轮**只改文档**，以下数字与 T9 结束时逐项相同。

**交付① 四桶来源审计（6 条资源，占 registry 105 条的 5.7%）**

| 资源 | 桶 | 分类 | 机器依据 | 能进闸？ |
| --- | --- | --- | --- | --- |
| uiverse | bold | **有可渲染 URL，台账已判差** | `extractUrl` → `https://uiverse.io/`；台账 quality=差（T7 记的 Cloudflare） | ❌ 被 RND-9 拦 |
| zine-style-library | retro | 只有本地目录（+上游 GitHub 仓库） | 本地 `~/Desktop/Design/zine-style-references/` = `README.md` + 261 张 jpg；上游 `tluy/skill-zine-summary` 无 homepage、无 Pages | ❌ 无 URL |
| zine-family-recipes | retro | 只有本地目录（**且该文件根本不存在**） | `ls ~/Desktop/Design/zine-style-references/style-families.md` → No such file | ❌ 无 URL |
| orange-line-illustration | editorial | 只有 GitHub 仓库 | `orange2ai/orange-line-illustration`：homepage=null、has_pages=false | ❌ 无 URL |
| kami-skeleton | warmpaper | 只有本地目录 | `README.md` + `design-tokens.css`，没有任何可渲染页面 | ❌ 无 URL |
| kami-spec | warmpaper | 只有 GitHub 仓库（上游有官网但**未登记**） | `tw93/Kami`；其 homepage = `https://kami.tw93.fun`（HTTP 200），registry 的 source 只写了仓库 | ❌ 本轮不采 |

机器复算（不靠肉眼读表）：

```bash
node scripts/design-evidence.mjs --slug zine-style-library,zine-family-recipes,uiverse,orange-line-illustration,kami-skeleton,kami-spec \
  --min-quality 未评估 --dry-run
# 6 条候选里只有 uiverse 有 url；其余 5 条全是「（无页面地址）」
```

**交付② 唯一 URL 候选走闸：uiverse 被 T9 的新闸当场拦下**

```bash
node scripts/design-render.mjs https://uiverse.io/ --size desktop,mobile --json --out /tmp/t10-uiverse
# desktop 第一视口就命中：RND-9 error
#   命中「Sorry, you have been blocked」，标题「Attention Required! | Cloudflare」
# verdict BLOCK · exit 1 · shot:null / skipped:"page-identity" / note:"页面身份未通过，未截图"
# render.json 不含 colors / elements / styles（不把假页面的布局结论留成证据）
```

- **第二关 dembrandt 没有跑**，理由不是省事：T7 已实测 dembrandt 对同一张 Cloudflare 拦截页 exit 0、还报了「11 colors / 30 text styles」；第一关既然已经拦下，跑第二关不增加任何分辨力。
- **台账维持「差」，不重写**。复验的用途是「确认现状」，不是「重试到它通过」。
- 另外 5 条**连闸门都进不去**（`url=null`）：不是「没过」，是「没有可过的对象」。

**对照实验：为什么 GitHub 仓库不能算可渲染来源**

```bash
node scripts/design-render.mjs https://github.com/tw93/Kami --size desktop --json --out /tmp/t10-gh-kami
# RND-9 0 条（这确实是真页面，不是拦截页）
# 但采到的是 GitHub 自己的 UI：
#   body 14px / line-height 21px / color rgb(31,35,40) / font-family "Mona Sans VF", -apple-system…
#   .btn color rgb(9,105,218)（GitHub 链接蓝）/ radius 6px
```

把这一页写成 Kami 的快照，等于把 GitHub 的设计算成 Kami 的设计。所以「只有 GitHub 仓库」= 不可采，`extractUrl` 也默认这样判（代码托管一律返回 null），这是既定口径，不是本轮临时决定。

**交付③ `design_route 海报品牌` 复验：仍是 0 快照**

```text
主桶 bold（🟡 弱桶）：uiverse
次桶 retro（🟢 健康）：zine-style-library, zine-family-recipes
次桶 editorial（🟡 弱桶）：orange-line-illustration
快照段：本组合暂无快照（EVD-5：不输出路径）
```

**结论：目标「≥2 个不同桶的带桶快照」未达成。** 带桶快照仍是 3 条（darktech / minimal / dataviz），海报品牌 **0 → 0**；20 条快照目标仍差 14 条。

**快照账（逐字节未变）**：6 条 / 12 个 JSON / **28,915 字节** / 3 个带桶；截图 12 张在 `~/.dsh/design-evidence/`（不进 git）。T10 没有新增、没有删除、没有 `--force` 重采。

**缺口在来源侧（事实，不是判断）**

- 海报/品牌路由的三个桶（bold / retro / editorial）里，**能进入闸门的候选数 = 0**：bold 唯一 URL 被 Cloudflare 拦，retro 与 editorial 没有任何 URL。
- 四个桶合计 6 条资源，**0 条「有可渲染 URL 且未判差」**。这与生成器、门槛、RND 规则都无关——registry 里就没有这样的数据。
- 因此「多跑几次 design-evidence」不会改变结果；不要把下一轮的力气花在重试上。

**需要什么（两条路都要动 registry，本轮都不许动）**

1. **给现有条目补可渲染官网**：`kami-spec` 可补 `https://kami.tw93.fun`，hallmark 相关条目可补 `https://www.usehallmark.com/`。但这只能解 warmpaper 与规则类参考，**解不了海报品牌**；而且改 `source` 会改 registry 指纹，要走完整部署。
2. **给 bold / retro / editorial 各加 1 条可渲染的新来源**（真实品牌工作室 / 海报画廊 / 复古档案站），带桶登记。这是唯一能真正把 `design_route 海报品牌` 拉到 ≥2 桶的路。

**下一步的最小决策点（T11 只做一个决定）**

- **A. 允许扩 registry**：三个桶各加 1 条可渲染来源（要联网找、要过三关、要人看截图）。放行后下一轮才可能把海报品牌补到 2–3 桶。
- **B. 不扩 registry**：明确接受「海报任务无快照」，海报/品牌长期靠桶契约 + `bucketNotes` 兜底；同时把「20 条快照」目标改写成「现有可采源的上限 6–7 条」，不再拿 20 当进度条。
- **两条路都不放宽 quality≥良、都不改「≥2 桶」口径。** 选 A 还是 B 由用户定，执行方不自行选。

**如实记的边界**

- uiverse 的结论只代表 **2026-11-05 这一次访问**；Cloudflare 可能哪天放开。但那不改变结构问题：bold 桶只有这一条来源。
- 「上游无 homepage / 无 Pages」是 2026-11-05 的 GitHub API 读值；仓库主页会变，下次决策前要重查。
- `kami.tw93.fun` 与 `usehallmark.com` 只做了 **HTTP 200 探测**，没有渲染、没有页面身份判定、没有人工看图——不能写成「已验证可采」。
- 本轮没有碰 6 条既有快照，也没有 `--force` 重采任何一条。

### 9.1.7 T11 实测结论（2026-11-05）

**基线（改动前复跑，全绿）**：回归 **18/18 文件 · 870 断言**；self-test 全过（registry 105 / 22 打桶 / 9 路由，指纹 `cb10df1ee268` / `fb916ef194e3e398`）；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。

**决策**：用户选 **A（扩 registry）**。执行方没有自选，也没有在选前动任何文件。

**交付① 候选筛选：30 个真实站点，只有 3 家过闸**

按「真实品牌工作室 / 复古档案站 / 海报画廊」三类找候选，全部走 `design-render --size desktop,mobile` 实测。**30 家里 6 家数值 PASS，其中 3 家被选为注册项**，其余按具体原因淘汰（不是「没测」）：

| 候选 | 结果 | 具体原因 |
| --- | --- | --- |
| wearecollins.com | ❌ | error 8：RND-2 溢出 6.96px（`img.stories__bg-img`）+ RND-3 两条未定义变量（`--letter-spacing-6` / `--font-line-height-6`） |
| pentagram.com | ❌ | error 193（RND-2 溢出 16px 起） |
| dixonbaxi.com | ❌ | error 1122（轮播 slide 溢出 181.5px） |
| koto.studio | ❌ | error 114（`w-[370px]` 容器溢出 372.5px） |
| gretelny.com | ❌ | error 9（移动端 overlay nav 529.64px） |
| bunch.design | ❌ | error 1（`--google-red-10` 未定义） |
| design.studio | ⚠️ 数值 PASS，不采 | computed 样式是 Webflow 默认（body Arial 14px / #333），大标题在影像里 → 快照会记成「浏览器默认样式」，与 GitHub 页同型 |
| order.design | ⚠️ 数值 PASS，不采 | 暗底等宽排印，归 bold 不准确（健康桶不该被塞进错桶资源） |
| creativereview.co.uk | ⚠️ 数值 PASS，不采 | 两视口都只有 293 色，首屏基本没渲染出内容，人看截图不成立 |
| raggededge.com | ❌ | 截图 1 色（RND-5，页面没渲染出来） |
| hellomonday.com | ❌ | 截图 1 色（RND-5） |
| turnerduckworth.com / studiofeixen.ch / locomotive.ca / theposterclub.com | ❌ | 无 `render.json`（页面未出图，属不可达/超时一侧） |
| weareimpero.com | ❌ | error 64 | 
| andwalsh.com | ❌ | error 3（移动端 img 393.39px） |
| noma-bar.com | ❌ | error 1（`--google-red-10` 未定义） |
| robotfood.com | ❌ | error 1（同一条变量） |
| bulletproof.co.uk | ❌ | error 507（`--color-teal-primary*` 未定义） |
| sagmeisterwalsh.com | ❌ | error 12（`div.ampersandSpin` 溢出 23.57px） |
| motherdesign.com | ❌ | error 9（`--header-height-expanded` / `--dark-color` 未定义） |
| typographicposters.com | ❌ | error 405（`#side-menu` 1640px，页面本身横向溢出） |
| fontsinuse.com | ❌ | error 2（移动端 badge 379px vs 375px，4px 也算） |
| letterformarchive.org | ❌ | error 383 |
| itsnicethat.com | ❌ | error 639 |
| printmag.com | ❌ | error 326 |

**没有为任何一家调低门槛，也没有把「差 1 条 error」的站点算作通过**（fontsinuse 只差 2 条 RND-2 也照样淘汰）。

**交付② 三家过闸的原始数据**

| 资源 | slug | 桶 | `design-render` | `dembrandt` | 快照 |
| --- | --- | --- | --- | --- | --- |
| Studio Dumbar | studio-dumbar | bold | PASS-WITH-WAIVER（error 0 / warn 26 全是 RND-7 首屏入场动画；1440 34765 色 / 375 10587 色；RND-9 未命中） | exit 0 · 3 colors / 3 text styles / 4 breakpoints | 6 tokens（黑底白字 + Haas） |
| Flashbak | flashbak | retro | PASS（0 / 0 / 21 info；27962 / 12636 色） | exit 0 · 7 colors / 31 text styles / 19 breakpoints | 6 tokens（PT Sans + 24px 标题） |
| Poster House | poster-house | editorial | PASS（0 / 0 / 87 info；67165 / 41761 色） | exit 0 · 3 colors / 30 text styles / 11 breakpoints | 12 tokens（Tiempos 衬线 + 52px 展示） |

RND-7 的 waive 用的是 **T7 refero 的同一先例**（首屏入场动画），不是本轮新开口子；RND-2 / RND-3 的 error 一条都没 waive。三张桌面与三张 375 截图都逐张看过：分别是 Studio Dumbar 的高饱和渐变/黑底红字、Flashbak 的黑白复古档案首页、Poster House 的海报展陈页，**没有一张是拦截页或迁移页**。

**交付③ registry「增」协议执行（三处同改）**

1. `registry.md`：R 表 +3 行（六栏全填，来源为官网 URL）；桶表代表资源 editorial / bold / retro 各 +1。
2. `build-registry.mjs`：`SLUG_BY_KEYWORD` +3、`BUCKET_BY_KEYWORD` +3；`ROUTES` 里 B1·1（海报）+3、B2·1（杂志）+2。
3. 生成与部署：`build-registry` → 108 条 / `4f1ddf9ee5b5` → `sync-dsh`（105 → 108）→ `install-design-router.sh` → 采 evidence → **再 build 一次**（技能树 `f8e1559ad2d4d1d6`）→ 再 `sync-dsh`。

```bash
node scripts/design_quality ...   # 三条各记「良」，理由为三关结论（写入 ~/.pi 台账，再对齐 ~/.dsh）
node scripts/design-evidence.mjs --slug studio-dumbar,flashbak,poster-house
# ✅ poster-house  良  editorial  desktop+mobile · 69618 色 · 12 tokens · 1886 字节
# ✅ studio-dumbar 良  bold       desktop+mobile · 129587 色 · 6 tokens · 1126 字节
# ✅ flashbak      良  retro      desktop+mobile · 27962 色 · 6 tokens · 1078 字节
# 汇总：success 3 / failed 0 / skipped 0
```

`design_lookup B1 1` 实测把三条都带出来了（含质量、桶、真实快照路径），路由挂载生效。

**交付④ `design_route 海报品牌` 复验（原始输出，部署副本 `~/.pi` 与仓库路径逐字相同）**

```text
## design_route · 需求 → 风格桶组合

匹配模式: 海报|poster|品牌|brand|营销|campaign|视觉

### 主桶（必查，各取 ≥1 候选源）
- **[bold]** 撞色大胆：高饱和/波普/趣味（carnival/playful 系） 代表: studio-dumbar ⚡快照（⚠️ 1 个差质源已降权）｜查询指引: hallmark 主题 carnival/playful（~/.pi/agent/skills/hallmark/）；uiverse 组件｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[retro]** 复古档案：像素/拼贴/档案感（zine retro/pixel 系） 代表: flashbak ⚡快照, zine-style-library, zine-family-recipes｜查询指引: zine 复古族（本地 ~/Desktop/Design/zine-style-references/）；hallmark 复古/档案类主题｜🟢 健康
- **[editorial]** 编辑杂志：网格/衬线/印刷感/克制（kami/zine 编辑向/纽约客插画） 代表: poster-house ⚡快照, orange-line-illustration｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- studio-dumbar → .../assets/evidence/studio-dumbar/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 bold）
- flashbak → .../assets/evidence/flashbak/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 retro）
- poster-house → .../assets/evidence/poster-house/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 editorial）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）
```

**结论：目标「≥2 个不同桶的带桶快照」达成，实际 3 个桶。** 带桶快照 **3 → 6 条**（darktech / minimal / dataviz / bold / retro / editorial），快照总数 **6 → 9 条**；20 条目标 **9/20**（差 11）。

**快照账（9 条 / 18 个文件 / 33,005 字节；截图 18 张在 `~/.dsh/design-evidence/`，不进 git）**

| slug | 质量 | 桶 | colors | tokens | 文本字节 |
| --- | --- | --- | --- | --- | --- |
| linear-dark | 优 | darktech | 1580 | 42 | 6,236 |
| lucide | 优 | —（null） | 1077 | 14 | 2,281 |
| dembrandt | 良 | —（null） | 7798 | 57 | 7,837 |
| google-fonts | 良 | —（null） | 2648 | 13 | 1,939 |
| refero-design | 良 | minimal | 24162 | 50 | 6,925 |
| saasui-dashboard | 良 | dataviz | 60323 | 26 | 3,697 |
| **studio-dumbar** | 良 | **bold** | 129587 | 6 | 1,126 |
| **flashbak** | 良 | **retro** | 27962 | 6 | 1,078 |
| **poster-house** | 良 | **editorial** | 69618 | 12 | 1,886 |

**对账：前 6 条逐字节未变**（6,236 / 2,281 / 7,837 / 1,939 / 6,925 / 3,697 = 28,915 字节，与 T7 表逐项相同）。本轮没有 `--force` 重采任何一条，也没有改任何 META。

**如实记的边界**

- `studio-dumbar` 的 evidence tokens 是**黑底白字 + Haas**：页面的高饱和橙红在影像里，不在 CSS 里。也就是说 bold 桶的颜色仍然由桶契约提供，快照提供的是排印证据。这是 `tokensFromSnapshot` 只采 computed styles 的必然结果，不是漏采。
- `bold` 桶显示「🟢 健康」是按**源数**计的（studio-dumbar + uiverse），但 uiverse 台账仍是「差」、已被降权，**实际可用代表只有 1 条**。桶健康度不等于可用快照数。
- `flashbak` 首页带商店侧栏（ecommerce 元素），登记用途是复古档案参考；快照只反映档案首页的版式与字色。
- `poster-house` 是博物馆站（展览/票务/馆藏摄影），海报图是馆藏摄影，**不是可复用的设计文件**；它的价值是版式与字体组合的证据。
- 运行中的 dsh 已加载旧 registry，**要重启 dsh** 才会在会话里看到 108 条与三桶快照；四个旧平台（workbuddy / codex / claude / trae）的技能副本仍是 `5c462378b7a2b0ab`，属已知滞后。
- 两本质量台账（`~/.pi` / `~/.dsh`）本轮已对齐到各 11 条，但这是**结构隐患**：pi 工具写 `~/.pi`、生成器读 `~/.dsh`，换一台机器或换一个入口还可能分叉，代码层面未修。

### 9.1.8 T12 实测结论（2026-11-05）

**基线（改动前复跑，全绿）**：回归 **18/18 文件 · 870 断言**；self-test 全过（registry 108 / 22 打桶 / 9 路由，指纹 `4f1ddf9ee5b5` / `f8e1559ad2d4d1d6`）；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。

**结论先行**：warmpaper 与 liquid **各补 1 条可渲染来源**，两条都走「增」协议；带桶快照 **6 → 8 桶**（8 桶全覆盖），快照总数 **9 → 11 条**，registry **108 → 110**。8 桶里不再有空桶。

**交付① 候选筛选：45 个真实站点（7 家暖纸向 + 38 家液态向），只有 2 家过闸**

warmpaper 方向（暖底/书卷气/克制排版）：

| 候选 | 结果 | 具体原因 |
| --- | --- | --- |
| kami.tw93.fun | ❌ | RND-3 7 条（`--brand` / `--deep-dark` / `--olive` / `--mono` / `--ivory` / `--serif` / `--near-black` 全未定义）→ 原计划的「改」协议（kami-spec 补官网）当场作废 |
| maggieappleton.com | ❌ | error 54（RND-2 12 + RND-3 42） |
| sspai.com | ❌ | error 86（RND-2 84 + RND-3 2） |
| robinrendle.com | ❌ | RND-3 3 条（`--text` / `--color-elevated` 等） |
| daylightcomputer.com | ❌ | error 142（暖纸视觉成立，但版式溢出一片） |
| inkandswitch.com | ⚠️ 数值 PASS（0 / 0 / 4） | 首屏是黑底白线的 Tenfold 互动艺术页，不是暖纸；快照会记成暗色，属「错桶」，不采 |
| **tw93.fun** | ✅ | PASS（0 / 0 / 4；448 / 435 色） |

liquid 方向（流体/粘性/微交互）：

| 候选 | 结果 | 具体原因 |
| --- | --- | --- |
| libraries.dev（Liquid Gooey 新家） | ❌ | error 17（RND-3 14 + RND-2 3）+ 298 条 RND-7 |
| 14islands.com | ❌ | error 34（CookieBar 右边界 1876.4px，溢出 436.4px） |
| activetheory.net | ❌ | error 1，且 desktop 截图 1 色（RND-5） |
| basement.studio | ❌ | error 2（移动端链出 15.17px） |
| motion.dev | ❌ | error 18（RND-2 9 + RND-3 9） |
| magicui.design | ❌ | error 1201 |
| motion-primitives.com | ❌ | error 18 |
| skiper-ui.com | ❌ | error 166 |
| fancycomponents.dev | ❌ | error 21，移动端截图 1 色 |
| animata.design | ❌ | error 1068 |
| haikei.app | ❌ | error 65 |
| tholman.com | ❌ | error 329 |
| fluidfunctionalism.com | ❌ | error 22 |
| animations.dev | ❌ | error 167 |
| animejs.com | ❌ | error 154，两视口截图各 1 色 |
| rauno.me | ❌ | error 137 |
| paco.me | ❌ | error 2 |
| lu.ma | ❌ | error 27 |
| sonner.emilkowal.ski / vaul.emilkowal.ski | ❌ | error 19 / 6 |
| craft.do / height.app / glassmorphism.io | ❌ | 各 1 条 RND-3（`--google-red-10`，Google One Tap 注入） |
| apple.com/os/ios / os / apple-vision-pro | ❌ | error 10 / 10 / 2 |
| blobmixer.14islands.com | ⚠️ 数值 PASS（0 / 0 / 2） | 截图是 WebGL 加载页（画面只有「1%」），不是可展示页面，不采 |
| emilkowal.ski | ⚠️ 数值 PASS（0 / 0 / 2） | 纯文字个人页；快照只能记白底黑字，不能代表液态桶，不采 |
| meshgradient.com | ⚠️ 数值 PASS（0 / 0 / 4，连跑两次） | 移动端导航压在标题上、加载态灰暗；人看不成立，不采 |
| cuberto.com | ⚠️ PASS-WITH-WAIVER（0 error / 8 warn） | 8 条 RND-7 是「无入场证据的隐藏层」，不是入场动画；截图卡在入场中段（字形被裁）。不拿它去撑 waiver，不采 |
| liquid-glass.dev | ⚠️ 首跑 6 error（reCAPTCHA 挂件注入后溢出 186px），后两次 0 error | 结果随第三方挂件漂移，不可复现，不采；页面本身是 GoDaddy 模板站 |
| liquid.glass | ❌ | 域名出售页（spaceship.com） |
| glass.photo / browser.company / gooey.app | ❌ | CloudFront 403 / 403 Forbidden / GoDaddy Access Denied——**RND-9 三条全未命中**，人看截图才发现 |
| cron.com | ⚠️ 数值 PASS（0 / 0 / 4） | 页面是「Cron is now Notion Calendar」停服页，不采 |
| m3.material.io | ⚠️ 数值 PASS（0 / 0 / 36） | Material 3 首页是撞色大胆/expressive，归 bold 更准；塞进 liquid 会重演 T11 的「错桶」问题，不采 |
| **blobmaker.app** | ✅ | PASS ×2（0 / 0 / 2；2038 / 2337 色） |

没有为任何一家调低门槛。`cuberto` 是离「过闸」最近的一家（只差 8 条 warn），但它的 warn 不是 T11 允许 waive 的那一类，宁可换一家 0 warn 的。

**交付② 两条过闸的原始数据**

| 资源 | slug | 桶 | `design-render` | `dembrandt` | 快照 |
| --- | --- | --- | --- | --- | --- |
| Tw93 博客 | tw93-blog | warmpaper | PASS（0 / 0 / 4 info；448 / 435 色；RND-9 未命中） | exit 0 · 4 colors / 11 text styles / 2 breakpoints | 16 tokens（暖纸 `rgb(245,244,237)` + 仓耳今楷/楷体 + 白卡） |
| Blobmaker | blobmaker | liquid | PASS（0 / 0 / 2 info；2038 / 2337 色；连跑两次稳定；RND-9 未命中） | exit 0 · 5 colors / 13 text styles / 0 breakpoints | 11 tokens（`#424242` + Inter + 8px 圆角 + 0.15s ease-out） |

两张桌面与两张 375 截图都逐张看过：tw93 是暖纸底的博客卡片列表（黑色 Hero「Be your」+ 宋楷标题），Blobmaker 是粉色有机 blob + 滑杆/取色器的生成器。**没有一张是拦截页、迁移页或域名出售页。**

**交付③ registry「增」协议执行（三处同改）**

1. `registry.md`：R 表 +2 行（六栏全填，来源为官网 URL）；桶表代表资源 warmpaper / liquid 各 +1。
2. `build-registry.mjs`：`SLUG_BY_KEYWORD` +2（tw93-blog / blobmaker）、`BUCKET_BY_KEYWORD` +2；`ROUTES` 里 **B2·1** +`tw93-blog`、**C2·1** +`blobmaker`（warmpaper 按要求挂在 B2·1，liquid 挂 C2·1）。
3. 生成与部署：`build-registry` → 110 条 / `ce807f1e0987` → `sync-dsh`（108 → 110）→ `install-design-router.sh` → 记质量 → 采 evidence → **再 build 一次**（技能树 `fe25e656b266caff`）→ 再 `sync-dsh` → 再 install。

```bash
node scripts/design-evidence.mjs --slug tw93-blog,blobmaker
# ✅ blobmaker  良  liquid  desktop+mobile · 2039 色 · 11 tokens · 1691 字节
# ✅ tw93-blog  良  warmpaper  desktop+mobile · 673 色 · 16 tokens · 2599 字节
# 汇总：success 2 / failed 0 / skipped 0（共 2）
```

质量台账两本都写了（生成器只读 `~/.dsh`）：`~/.pi` 与 `~/.dsh` 各 **13 条**，tw93-blog / blobmaker 都是「良」。`design_lookup B2 1` 与 `design_lookup C2 1` 实测都带出了新行与真实快照路径。

**交付④ `design_route` 复验（原始输出；pi 与 DSH 新加载副本逐字相同）**

```text
## design_route · 需求 → 风格桶组合

匹配模式: 文档|docs|内容|article|博客|blog|阅读

### 主桶（必查，各取 ≥1 候选源）
- **[editorial]** 编辑杂志：网格/衬线/印刷感/克制（kami/zine 编辑向/纽约客插画） 代表: poster-house ⚡快照, orange-line-illustration｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[warmpaper]** 暖纸人文：暖底/书卷气/克制排版（kami 暖纸/lumen/atmospheric 系） 代表: tw93-blog ⚡快照, kami-skeleton, kami-spec｜查询指引: kami 暖纸底（本地 ~/Desktop/Design/kami-design-principles/）；hallmark 主题 lumen/atmospheric｜🟢 健康
- **[minimal]** 极简现代：干净留白/几何/现代无衬线（refero 同品类主池） 代表: refero-design ⚡快照, voltagent, beautiful-ui, aceternity｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- poster-house → .../assets/evidence/poster-house/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 editorial）
- tw93-blog → .../assets/evidence/tw93-blog/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 warmpaper）
- refero-design → .../assets/evidence/refero-design/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）
```

```text
## design_route · 需求 → 风格桶组合

匹配模式: 移动|mobile|app|ios|android

### 主桶（必查，各取 ≥1 候选源）
- **[minimal]** 极简现代：干净留白/几何/现代无衬线（refero 同品类主池） 代表: refero-design ⚡快照, voltagent, beautiful-ui, aceternity｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[liquid]** 液态动效：流体/粘性/微交互（gooey/transitions 系） 代表: blobmaker ⚡快照, transitions-dev, beui（⚠️ 1 个差质源已降权）｜🟢 健康
- **[darktech]** 暗色科技：深底/霓虹/终端/仪表盘（cobalt/terminal 系） 代表: linear-dark ⚡快照, ghostty｜查询指引: Linear 高端极简暗色（shadcn DESIGN.md）；Ghostty 终端暗色；hallmark 主题 cobalt/terminal；refero 搜暗色工具类产品（Vercel/Raycast 暗色系）｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- refero-design → .../assets/evidence/refero-design/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
- blobmaker → .../assets/evidence/blobmaker/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 liquid）
- linear-dark → .../assets/evidence/linear-dark/META.json（采集于 2026-11-05，距今 0 天 · 优 · 桶 darktech）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）
```

**结论：两个组合的快照段分别出现了 `tw93-blog`（warmpaper）与 `blobmaker`（liquid）的带桶快照，达成。** 8 桶全部有带桶快照；20 条目标 **11/20**（差 9）。

**快照账（11 条 / 22 个文件 / 37,295 字节；截图 22 张在 `~/.dsh/design-evidence/`，不进 git）**

| slug | 质量 | 桶 | colors | tokens | 文本字节 |
| --- | --- | --- | --- | --- | --- |
| linear-dark | 优 | darktech | 1580 | 42 | 6,236 |
| lucide | 优 | —（null） | 1077 | 14 | 2,281 |
| dembrandt | 良 | —（null） | 7798 | 57 | 7,837 |
| google-fonts | 良 | —（null） | 2648 | 13 | 1,939 |
| refero-design | 良 | minimal | 24162 | 50 | 6,925 |
| saasui-dashboard | 良 | dataviz | 60323 | 26 | 3,697 |
| studio-dumbar | 良 | bold | 129587 | 6 | 1,126 |
| flashbak | 良 | retro | 27962 | 6 | 1,078 |
| poster-house | 良 | editorial | 69618 | 12 | 1,886 |
| **tw93-blog** | 良 | **warmpaper** | 673 | 16 | 2,599 |
| **blobmaker** | 良 | **liquid** | 2039 | 11 | 1,691 |

**对账：前 9 条逐字节未变**（6,236 / 2,281 / 7,837 / 1,939 / 6,925 / 3,697 / 1,126 / 1,078 / 1,886 = 33,005 字节，与 T11 表逐项相同）。本轮没有 `--force` 重采任何一条，也没有改任何旧 META。

**交付⑤ 回归（改动后串行重跑）**：**18/18 文件 · 870 断言**（与基线同为 870）；self-test **registry 110 / 27 打桶 / 9 路由**，指纹 `ce807f1e0987` / `fe25e656b266caff`；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。

**如实记的边界**

- `blobmaker` 的 computed tokens 是**中性浅色**：没有 `bg`（body 透明、白色来自画布层）、没有 `accent`；只有 `fg #424242` / Inter / 8px 圆角 / 0.15s ease-out。液态签名在**blob 形状与拖杆实时形变**（交互层），不在 CSS 里——这是 `tokensFromSnapshot` 只采 computed styles 的必然结果，不是漏采。它的页面顶部还有一条「now a part of Haikei.app」横幅，但工具本身完整可用（滑杆/取色器/下载都在），**不是 liquid-gooey 那种纯迁移提示页**；若日后它变成纯迁移页，下一个可解条件就是换源并重走三关。
- `tw93-blog` 的快照是这轮质量最高的一条：暖纸底 `rgb(245,244,237)` + 仓耳今楷/楷体系、白色 `article` 卡片、30px 标题——warmpaper 的「暖底/书卷气/克制」三项都能从 token 直接读出来。
- `inkandswitch.com` 与 `emilkowal.ski` 都是 0 error 的干净页面，但一个属暗色互动艺术、一个是纯文字页，**按「快照能不能代表这个桶」判掉**，不是门槛问题。
- `cuberto.com` 是这轮最接近过闸的 liquid 候选（0 error / 8 warn），但 warn 是「无入场证据的隐藏层」而非入场动画，且截图卡在入场中段；不放宽、不借用先例，换 0 warn 的 Blobmaker。
- 运行中的 dsh 已加载旧 registry（108 条），**要重启 dsh** 才会在会话里看到 110 条与两桶新快照；四个旧平台（workbuddy / codex / claude / trae）的技能副本仍是 `5c462378b7a2b0ab`，属已知滞后。
- 两本质量台账（`~/.pi` / `~/.dsh`）本轮已对齐到各 13 条；结构隐患仍在（pi 工具写 `~/.pi`、生成器读 `~/.dsh`），代码层面未修。
- **RND-9 有盲区（本轮实测三例）**：CloudFront 的 `403 ERROR / The request could not be satisfied`、`Forbidden`、GoDaddy 的 `Access Denied` 都不在 `pageIdentity` 的身份措辞里，三页 `design-render` 全 PASS。人看截图仍然是最后一道闸；扩充身份措辞属改判据，本轮不动，留给下一轮显式决策。

### 9.1.9 T13 实测结论（2026-11-05）

**基线（改动前复跑，全绿）**：回归 **18/18 文件 · 870 断言**；self-test 全过（registry 110 / 27 打桶 / 9 路由，指纹 `ce807f1e0987` / `fe25e656b266caff`）；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。

**结论先行**：G4 全桶路由复验 **8 桶全部命中**——5 条标准查询的快照段里，每个桶都有该桶的带桶快照，没有一格缺失、也没有拿别的桶凑。用户裁决 **B**：快照数量目标由 20 条改写为「现有 quality≥良 可采源上限」（本机 11 条），冻结扩源。本轮 registry / assets / 代码零改动。

**交付① G4 全桶路由复验（只读，零浏览器）**

判据：`design_route <需求特征>` 的「### 快照」段里出现该桶的带桶快照（META 的 `bucket` 与桶名一致）。只用现有 11 条快照，不新采、不启浏览器。

| 桶 | 查询 | 快照 slug（原始输出） | 结果 |
| --- | --- | --- | --- |
| dataviz | 数据仪表盘 | saasui-dashboard | ✅ |
| minimal | SaaS 落地页 | refero-design | ✅ |
| darktech | SaaS 落地页 | linear-dark | ✅ |
| bold | 海报品牌 | studio-dumbar | ✅ |
| retro | 海报品牌 | flashbak | ✅ |
| editorial | 海报品牌 | poster-house | ✅ |
| warmpaper | 文档博客 | tw93-blog | ✅ |
| liquid | 移动APP | blobmaker | ✅ |

上表之外，minimal / darktech / editorial 还能被别的查询命中（数据仪表盘、文档博客、移动APP 等），表中只取一条主查询，不重复计。五条查询的原始输出逐条抄在下面；仓库实现（`extensions/design-router/index.ts`）与 `~/.pi` 部署副本输出 **逐字相同**（`diff` 为空），DSH 侧 `data/manifest.json` 的 `registryGenerated` 同为 `ce807f1e0987`、`designReferencesHash` 同为 `sha256:fe25e656b266caff`。

**`数据仪表盘`**

```text
## design_route · 需求 → 风格桶组合

匹配模式: 数据|dashboard|仪表盘|analytics|监控|报表

### 主桶（必查，各取 ≥1 候选源）
- **[dataviz]** 数据可视化：图表/规格表/信息密度（stat-led/spec-sheet 系） 代表: saasui-dashboard ⚡快照, boardui, dash-ui｜查询指引: SaasUI Dashboard 模式库（131 真实产品截图）；BoardUI 组件库；Dash UI 多框架设计系统；hallmark 宏结构 stat-led/spec-sheet｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[minimal]** 极简现代：干净留白/几何/现代无衬线（refero 同品类主池） 代表: refero-design ⚡快照, voltagent, beautiful-ui, aceternity｜🟢 健康
- **[darktech]** 暗色科技：深底/霓虹/终端/仪表盘（cobalt/terminal 系） 代表: linear-dark ⚡快照, ghostty｜查询指引: Linear 高端极简暗色（shadcn DESIGN.md）；Ghostty 终端暗色；hallmark 主题 cobalt/terminal；refero 搜暗色工具类产品（Vercel/Raycast 暗色系）｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- saasui-dashboard → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/saasui-dashboard/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 dataviz）
- refero-design → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/refero-design/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
- linear-dark → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/linear-dark/META.json（采集于 2026-11-05，距今 0 天 · 优 · 桶 darktech）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）

铁律：3 候选来自 ≥2 桶；refero 类真实产品库每桶只算 1 个候选。
```

**`SaaS 落地页`**

```text
## design_route · 需求 → 风格桶组合

匹配模式: saas|落地页|landing|工具|product|startup

### 主桶（必查，各取 ≥1 候选源）
- **[minimal]** 极简现代：干净留白/几何/现代无衬线（refero 同品类主池） 代表: refero-design ⚡快照, voltagent, beautiful-ui, aceternity｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[darktech]** 暗色科技：深底/霓虹/终端/仪表盘（cobalt/terminal 系） 代表: linear-dark ⚡快照, ghostty｜查询指引: Linear 高端极简暗色（shadcn DESIGN.md）；Ghostty 终端暗色；hallmark 主题 cobalt/terminal；refero 搜暗色工具类产品（Vercel/Raycast 暗色系）｜🟢 健康
- **[editorial]** 编辑杂志：网格/衬线/印刷感/克制（kami/zine 编辑向/纽约客插画） 代表: poster-house ⚡快照, orange-line-illustration｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- refero-design → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/refero-design/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
- linear-dark → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/linear-dark/META.json（采集于 2026-11-05，距今 0 天 · 优 · 桶 darktech）
- poster-house → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/poster-house/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 editorial）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）

铁律：3 候选来自 ≥2 桶；refero 类真实产品库每桶只算 1 个候选。
```

**`海报品牌`**

```text
## design_route · 需求 → 风格桶组合

匹配模式: 海报|poster|品牌|brand|营销|campaign|视觉

### 主桶（必查，各取 ≥1 候选源）
- **[bold]** 撞色大胆：高饱和/波普/趣味（carnival/playful 系） 代表: studio-dumbar ⚡快照（⚠️ 1 个差质源已降权）｜查询指引: hallmark 主题 carnival/playful（~/.pi/agent/skills/hallmark/）；uiverse 组件｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[retro]** 复古档案：像素/拼贴/档案感（zine retro/pixel 系） 代表: flashbak ⚡快照, zine-style-library, zine-family-recipes｜查询指引: zine 复古族（本地 ~/Desktop/Design/zine-style-references/）；hallmark 复古/档案类主题｜🟢 健康
- **[editorial]** 编辑杂志：网格/衬线/印刷感/克制（kami/zine 编辑向/纽约客插画） 代表: poster-house ⚡快照, orange-line-illustration｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- studio-dumbar → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/studio-dumbar/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 bold）
- flashbak → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/flashbak/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 retro）
- poster-house → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/poster-house/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 editorial）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）

铁律：3 候选来自 ≥2 桶；refero 类真实产品库每桶只算 1 个候选。
```

**`文档博客`**

```text
## design_route · 需求 → 风格桶组合

匹配模式: 文档|docs|内容|article|博客|blog|阅读

### 主桶（必查，各取 ≥1 候选源）
- **[editorial]** 编辑杂志：网格/衬线/印刷感/克制（kami/zine 编辑向/纽约客插画） 代表: poster-house ⚡快照, orange-line-illustration｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[warmpaper]** 暖纸人文：暖底/书卷气/克制排版（kami 暖纸/lumen/atmospheric 系） 代表: tw93-blog ⚡快照, kami-skeleton, kami-spec｜查询指引: kami 暖纸底（本地 ~/Desktop/Design/kami-design-principles/）；hallmark 主题 lumen/atmospheric｜🟢 健康
- **[minimal]** 极简现代：干净留白/几何/现代无衬线（refero 同品类主池） 代表: refero-design ⚡快照, voltagent, beautiful-ui, aceternity｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- poster-house → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/poster-house/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 editorial）
- tw93-blog → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/tw93-blog/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 warmpaper）
- refero-design → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/refero-design/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）

铁律：3 候选来自 ≥2 桶；refero 类真实产品库每桶只算 1 个候选。
```

**`移动APP`**

```text
## design_route · 需求 → 风格桶组合

匹配模式: 移动|mobile|app|ios|android

### 主桶（必查，各取 ≥1 候选源）
- **[minimal]** 极简现代：干净留白/几何/现代无衬线（refero 同品类主池） 代表: refero-design ⚡快照, voltagent, beautiful-ui, aceternity｜🟢 健康

### 次桶（按需，增强候选多样性）
- **[liquid]** 液态动效：流体/粘性/微交互（gooey/transitions 系） 代表: blobmaker ⚡快照, transitions-dev, beui（⚠️ 1 个差质源已降权）｜🟢 健康
- **[darktech]** 暗色科技：深底/霓虹/终端/仪表盘（cobalt/terminal 系） 代表: linear-dark ⚡快照, ghostty｜查询指引: Linear 高端极简暗色（shadcn DESIGN.md）；Ghostty 终端暗色；hallmark 主题 cobalt/terminal；refero 搜暗色工具类产品（Vercel/Raycast 暗色系）｜🟢 健康

### 快照（环节 1 可直接展示，零浏览器）
- refero-design → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/refero-design/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 minimal）
- blobmaker → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/blobmaker/META.json（采集于 2026-11-05，距今 0 天 · 良 · 桶 liquid）
- linear-dark → /Users/huanghaohai/.agents/skills/design-mode/assets/evidence/linear-dark/META.json（采集于 2026-11-05，距今 0 天 · 优 · 桶 darktech）
（3 个桶代表有快照；其余未采集，不输出路径——EVD-5）

铁律：3 候选来自 ≥2 桶；refero 类真实产品库每桶只算 1 个候选。
```

**交付② 20 条目标裁决（摆选项、不自选）**

拍板前的复算事实：

- `design-evidence --dry-run`：quality≥良 候选 **11 条**，与现有快照数相等——**没有「尚未采集」的候选**。
- 两本质量台账（`~/.dsh` / `~/.pi`）各 13 条 = **优 2 + 良 9 + 差 2**；差的 2 条是 uiverse（Cloudflare 拦截页）与 liquid-gooey（迁移页），不进池子。
- 11 条快照 = **8 条带桶**（8 桶各 1 条）+ **3 条无桶**（lucide / dembrandt / google-fonts）。

提交给用户的两个选项（原文摘要）：

- **A 继续扩源**：按 T11/T12 同一套三关每轮补 2–3 条。T11 是 30 选 3、T12 是 45 选 2，按此命中率到 20 条约需 3–4 轮；每轮要联网找、真浏览器两视口、dembrandt、人看截图，且 RND-9 对 CloudFront 403 / Forbidden / GoDaddy 仍有盲区。8 桶覆盖已满，新增只增加同桶深度。
- **B 改写目标**：20 条 → 11 条（现有 quality≥良 可采源上限），冻结扩源，只改 HANDOFF / PLAN 措辞，转 G4 长期回归。

**用户选 B。执行方在拍板前没有动 registry。**

**交付③ B 路执行（只改目标措辞）**

1. `HANDOFF.md`：本行、§3 状态表、§4 决策 59、本节，以及 §10 下一期 Prompt。
2. `PLAN.md`：T5 行的「20 条快照」改为「快照目标（本机 11 条：quality≥良 可采源上限）」；§2 表下加目标口径说明；§4 门禁补 G4 行。
3. **没动**：`registry.md`、`build-registry.mjs`、`data/registry.json`、`assets/evidence/`、11 条快照、任何 `.ts` / `.mjs` / `.test.mjs`。本轮只写 HANDOFF / PLAN 两个文件；`git status --short` 的其余条目是 T1–T12 的存量未提交改动，不是本轮引入。

**交付④ 回归（改动后串行重跑）**：**18/18 文件 · 870 断言**（与基线同为 870）；self-test **registry 110 / 27 打桶 / 9 路由**，指纹 `ce807f1e0987` / `fe25e656b266caff`；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。文档改动没有碰技能树，指纹与断言数都不变是预期结果。

**如实记的边界**

- **G4 这次是人工复验，不是自动化测试**。当前没有任何测试文件钉住「8 桶各 ≥1 条带桶快照」——删掉任意一条快照，五条基线命令都不会红。固化留给 T14（新增零浏览器回归）。
- route 输出来自 **pi 实现 + `~/.pi` 部署副本**；DSH 插件在本会话没有作为 agent 工具暴露，未单独调用它的入口，只核对了数据指纹一致。别把「数据一致」读成「DSH 入口已实测」。
- 快照路径是 `~/.agents/skills/design-mode/assets/evidence/...`（共享层），不是仓库副本。G4 依赖共享层已安装；换机器或没跑 `install-design-router.sh` 时路径会缺，`design_route` 只按 EVD-5 省略路径，不报错。
- **8 桶覆盖 ≠ 每桶充裕**：每桶恰好 **1 条**带桶快照。bold 与 liquid 的 🟢 是按源数计的健康，各有 1 个差质源被降权，实际可用代表只有 1 条。
- 11 条 `capturedAt` 全是 2026-11-05；按 `staleFor(..., 90)` 算，**2027-02-03 当天采集时刻之后**进入 stale（判据是 `age > 90 天`，不是 ≥）。到期后 `design_route` 只标 stale、不删快照；重采必须显式 `--force` 且重新人看截图，不自动刷新。
- **「20 → 11」是目标口径改写，不是质量门槛放宽**：quality≥良 与「≥2 桶」都没动。历史章节里的 20 条进度保留为历史记录，不再作为当前 KPI。

### 9.1.10 T14 实测结论（2026-11-05）

**基线（改动前复跑，全绿）**：回归 **18/18 文件 · 870 断言**；self-test 全过（registry 110 / 27 打桶 / 9 路由，指纹 `ce807f1e0987` / `fe25e656b266caff`）；DSH **23 tests / 22 pass / 1 skipped**；`cdp.mjs --selftest` **18 条** ✅；`design-render.mjs --selftest` **89 条** ✅。

**结论先行**：T13 的 G4 是人工只读复验——删掉任意一条带桶快照，五条基线命令全绿。本轮把它固化成 `checks/g4.test.mjs`（19 条断言，真调 `design_route`），并在隔离副本上实测「删掉 bold 的唯一带桶快照 → 报 `bold → 海报品牌 → 缺失`」。**代码只加这一个测试文件，`registry` / `assets/evidence` / 11 条快照 / 技能树逐字节未动。**

**交付① G4 固化的判据（测试文件里逐条对应）**

| 判据 | 断言 | 失败时打印 |
| --- | --- | --- |
| G4-1 五条查询都命中路由表、各列 ≥2 个桶 | 命中计数 + 每查询桶数 | 未命中/不足的查询名 |
| G4-2 每条查询的快照段覆盖**它自己**的路由桶 | 逐条查询 1 条断言 | `桶 → 查询 → 缺失（该桶无带桶快照）` |
| G4-3 五条合并覆盖 8 桶、无表外桶 | 2 条 | `桶 → 全部 5 条查询 → 缺失` |
| G4-4 只收带桶快照；路径真实且落在仓库 assets 下 | 3 条 | 幽灵路径 / 越界路径 |
| G4-5 文本快照段与 `details.evidence` 同源 | 1 条 | 漂移的查询与两侧 slug |

反例一节用合成文本证明断言不恒真：把 `warmpaper` 换成 `liquid`（快照段里没有它）必须报缺口；同一份文本补齐后必须零缺口。

**8 桶映射（来自 `design_route` 真输出，路径已指向仓库副本）**

| 桶 | 首条命中的查询:快照 |
| --- | --- |
| dataviz | 数据仪表盘 : saasui-dashboard |
| minimal | 数据仪表盘 : refero-design |
| darktech | 数据仪表盘 : linear-dark |
| bold | 海报品牌 : studio-dumbar |
| retro | 海报品牌 : flashbak |
| editorial | SaaS 落地页 : poster-house |
| warmpaper | 文档博客 : tw93-blog |
| liquid | 移动APP : blobmaker |

**交付② 11 条快照的到期基线**（`capturedAt` 原值在 `META.json`，UTC；下表按 +08 展示）

| 快照 | 桶 | 采集（+08） | 90 天到期（+08，之后 stale） |
| --- | --- | --- | --- |
| linear-dark | darktech | 2026-11-05 09:42:06 | 2027-02-03 09:42:06 |
| lucide | （无桶） | 2026-11-05 09:42:06 | 2027-02-03 09:42:06 |
| dembrandt | （无桶） | 2026-11-05 09:42:06 | 2027-02-03 09:42:06 |
| google-fonts | （无桶） | 2026-11-05 09:42:06 | 2027-02-03 09:42:06 |
| refero-design | minimal | 2026-11-05 10:02:56 | 2027-02-03 10:02:56 |
| saasui-dashboard | dataviz | 2026-11-05 10:02:56 | 2027-02-03 10:02:56 |
| poster-house | editorial | 2026-11-05 14:39:43 | 2027-02-03 14:39:43 |
| flashbak | retro | 2026-11-05 14:39:43 | 2027-02-03 14:39:43 |
| studio-dumbar | bold | 2026-11-05 14:39:43 | 2027-02-03 14:39:43 |
| tw93-blog | warmpaper | 2026-11-05 15:05:32 | 2027-02-03 15:05:32 |
| blobmaker | liquid | 2026-11-05 15:05:32 | 2027-02-03 15:05:32 |

判据是 `staleFor` 的 `age > 90 天`：**整 90 天那一刻仍算新鲜，+1ms 才 stale**（本轮用 `staleFor` 实测确认边界两侧，四个时刻都验过）。到期待**显式 `--force` + 人看截图**，不自动刷新；`design_route` 只标 stale、不删快照。

**交付③ 回归（改动后串行重跑）**：**19/19 文件 · 889 断言**（新增 `g4.test.mjs` 19 条）；self-test / DSH / `cdp --selftest` / `design-render --selftest` 与基线逐项相同（本轮没碰技能树、通道与判定）。

**如实记的边界**

- 测试钉的是「快照段里有该桶的带桶快照」，**不钉「每桶恰好 1 条」也不钉 slug**：同桶换一条快照仍然绿——冻结的是口径（8 桶覆盖），不是文件名。敏感度用隔离副本删文件另行验证，仓库数据未动。
- `design_route` 排序/降权仍读本机 `~/.pi/design-router-quality.json`（`resourceQuality`），测试**刻意只断言「快照段」与路径**，不碰桶代表列表，所以换机器、换台账都不会改结论。别把「测试不依赖台账」读成「台账问题已修」。
- 11 条的 4 个采集时刻是 T5 / T7 / T11 / T12 实际采集时间，不是补造的时间戳；`META.stale` 字段仍是 `false`（写入方不改它，读取方用 `staleFor` 现算，决策 32）。
- 2027-02-03 之后所有快照都会带 `⚠️ stale`，但**不会自动重采**（`--force` 是显式开关，且 `humanEdited:true` 永不覆盖）；重采必须重新人看截图，因为 `registry.quality` 每次重建都重置、台账才是真源（决策 9 / 10）。
- README「维护」段仍写着「8 个文件 / 121 断言」（T4 之前的旧数），本轮未改；**当前真数是 19 / 889**，以本文与 HANDOFF §3 为准。

### 9.2 陷阱清单（踩过的，别重踩）

| 坑 | 事实 |
| --- | --- |
| 以为 pi 侧有 `index.test.mjs` | **没有**。pi 侧工具注册由 `checks/tool-smoke.test.mjs` 覆盖；`index.test.mjs` 只存在于 DSH 插件 |
| 手改 `data/registry.json` | 禁止。真源是 `skills/design-mode/references/registry.md`，改完跑 `build-registry.mjs`，再跑 `sync-dsh.mjs` |
| 往 `skills/design-mode/` 加/改文件 | **会改技能树指纹**，`integration.test.mjs` + `self-test.ts` 同时红。跑 `build-registry.mjs` 刷新 manifest，再 `sync-dsh.mjs` 对齐两侧；别手改那两个 JSON |
| 顺序错：先部署后重建 | 也会红。正确顺序：改 skill → `build-registry.mjs` → `sync-dsh.mjs` → `./install-design-router.sh` → 三条回归 |
| 并行跑三条回归 | `integration.test.mjs` 会临时重写 data 文件，与 self-test 并行会踩出假红。串行跑 |
| 把 `1px` 当裸值报 | `border: 1px solid var(--border)` 是技术常量，TOK-4 豁免 `0` 与 `1px`（同 `types.ts` 的 `isSrOnlyIdiom`）。**2px 不在豁免内**——粗描边也得走变量 |
| 在组件里扫裸 hex 不剥字符串 | `content:"#fff"` 会被误判。必须先剥 `"..."` / `'...'` 再扫 |
| 指望 critic 看出渲染坏 | 实测两轮 critic 都没看出注释自毁。渲染核对、机器扫描、独立评审是**三件都要做**的事 |
| 用 `timeout` 命令 | macOS 无此命令。要限时用 Node 侧定时器或 `--timeout` 参数 |
| 用 oklch 值跑对比度 | 已修（补 sRGB gamma 编码），断言在 `contrast.test.mjs` |
| 给 `--step-*` 写 clamp | 已修（`firstNumber` 遇 clamp/var/calc 返回 null） |
| 以为 G4 早有测试钉着 | **T13 只是人工复验**：删一条带桶快照，五条基线命令全绿。T14 起 `checks/g4.test.mjs` 真调 `design_route`，缺口打印「桶 → 查询 → 缺失」 |
| 从外部设 `DESIGN_ASSETS_DIR` 跑 g4 | 无效（故意的）：测试自己把它指到仓库副本，再断言每条路径都落在仓库 assets 下——防「靠本机 `~/.agents` 恰好装对了」变绿 |
| 拿 README「维护」段的断言数当基线 | 那里是 T4 之前的旧数（8 文件 / 121 断言）。当前真数看 `run-tests.mjs` 的输出与 HANDOFF §3 |
| 以为 `signature` 能带 `·` | 已修（在 `· bucket:` / `· source:` 处收尾）；`signature.json` 的 `signatureMove` 必须与 CSS 头注释**逐字相等** |
| TOK-7 传资源全名 | 是子串双向匹配，传中文全名查不到。真实 wiring 传 `resources.map(r => r.slug)` |
| 8 桶测试缺文件 | `buckets.test.mjs` 的 `DELIVERED` 已是全 8 桶（T2b 收尾改的），文件名拼错直接红，不再 SKIP 成绿 |
| assets 只在仓库里 | 运行时读的是 `~/.agents/skills/design-mode/assets`。改完 assets 不跑 `./install-design-router.sh`，`design_tokens` 仍输出旧值（且不会报错） |
| 在 macOS 用 `Chrome --headless --window-size=375` | `innerWidth` 会被抬到 500，拿到的是"500 宽布局"的假图且看着正常。**已解决**：视口一律走 `Emulation.setDeviceMetricsOverride`（`cdp.mjs` 的 `setViewport` 还会回读断言）。详见 `CHANNEL.md` §2.2 |
| CDP 连上后不挂 `message` 监听 | 不会报错，只在 15s 后表现为 `Page.enable` 超时，像"Chrome 不响应"。WebSocket 必须**先连上再挂监听**（T3 实测踩过） |
| 自己扫空闲端口给 CDP | 有竞态。用 `--remote-debugging-port=0` + 读 `<profile>/DevToolsActivePort` 第一行 |
| 按 375 断言截图宽 | dpr=2 时截图是 750 宽。断言要乘 deviceScaleFactor |
| 在 JSDoc 里写注释定界符 | 写 `/*` / `*/` 会把注释提前闭合、把后文变成代码 —— T3 写 `render-static.mjs` 时真踩了一次，与 RND-1 抓的是同一种病 |
| `ps \| grep 'design-router-cdp-'` 查残留 | 会匹配到 grep 自己所在的命令行，报出假进程。用 `[d]esign-router-cdp-` 写法 |
| 把 `timeoutMs` 当启动预算 | 启动（建 profile + 冷启 + 拿 ws）与单步超时要分开：`launch({timeoutMs:400})` 会让启动偶发超时假红。现为 `startupMs = max(15s, timeoutMs)` |
| 文档里"引用旧规则" | `checks/docs.test.mjs` 的 DOC-1 是字面 canary：`环节 2` 段落里出现 `所有场景常驻` 就红——连"我们不再用 X"这种引用也会红，换个说法 |
| DSH 工具数断言 | 加工具要同步改 `~/.dsh/.../index.test.mjs` 的具名数组（现 7 个），否则回归 3 红 |
| 两个平台副本不同步 | `~/.dsh` 的 `index.mjs`/`index.test.mjs` 是手工副本，`install-design-router.sh` **不会**管它；只同步 `data/` |
| 用容器宽判 RND-2 | 判据是 **`innerWidth`**：桌面 1440 时 900px 子元素根本不算溢出。fixture 必须宽于视口（clip 用 1800px），否则桌面那条测不出来 |
| 以为 `overflow-x:clip` 会改变子元素 rect | computed `overflowX` 是 `clip`，但子元素 rect 仍是原宽（1800px）——所以能测出来；反过来说 `scrollWidth === clientWidth` 在这里失去分辨力，别拿它当溢出判据 |
| 拿 `document.fonts.check` 当字形判据 | 本机实测它对**系统字体**与**不存在的族**都返回 `true`（Inter / NoSuchFontXYZ / sans-serif 全是 true）→ RND-4 的主判据改成中文宽度比较，check 只当 webfont 未加载的旁证 |
| 把 `Inter + PingFang SC` 判成 RND-4 | 栈里有具体 CJK 族就不报；只有"具体族全都没有中文字形"才 warn，否则正常配对必误报。页面没有中文文本时更不该报 |
| 以为 `--json` 会写进仓库 | 默认 `~/.dsh/design-evidence/<slug>/`（不进 git）；`--out` 指到仓库内才会污染工作区。`DSH_DESIGN_EVIDENCE` 可改根目录 |
| 把真实渲染塞进 run-tests | `design-render.test.mjs` 只测纯函数 + 无浏览器 skip 路径；真实结论在 `design-render.mjs --selftest`（要浏览器，按机器跑，约 8–15s） |
| 在旧 Node 上跑 design-render | 它直接 `import ../checks/types.ts` 取 `verdictOf`（词表唯一）。Node ≥22.18 / 23.6 默认类型剥离（本机 v24.15）；更老的 Node 用 Bun 或加 `--experimental-strip-types`——别为了兼容再复制一份词表 |
| 用 dpr=2 断 375 截图宽 | `design-render` 固定 `deviceScaleFactor=1`，375 视口截 375 宽；dpr=2 时是 750（只有 `cdp.mjs --selftest` 那条这么断言） |
| 把 RND-8 的 info 当"没检出" | RND-8 每页必出 4 条 info（body/h1/.btn/.card）；verdict 只看 error/warn，info 是 PASS 文案的一部分，不是第四种结论 |
| 在文档里引用旧措辞 | DOC-5/6 是字面 canary：连"不要退回人工逐条看截图"这种引用也会红。改写时不要出现旧短语本身，换成"不要把人看截图当成替代结论" |
| 改了 skill 只跑 docs.test | `integration.test.mjs` 会拿 manifest 指纹与当前技能树对账；docs 绿不等于基线绿。必须跑 `build-registry.mjs`，再 `sync-dsh.mjs` / `install-design-router.sh` |
| 部署后只跑仓库路径 | 仓库路径能跑不代表部署可用。要显式跑 `~/.pi/agent/extensions/design-router/scripts/design-render.mjs` 冒烟，并核对 repo / `~/.agents` / `~/.pi` 三处指纹 |
| 把 G2 夹具塞进 registry | 不扩 registry。夹具放 `docs/design-assets/fixtures/`，只做验收；不要登记成资源条目，也不要混进 `--selftest` 的四个 fixture |
| 拿 `registry.json` 的 quality 判门槛 | 105 条全是 `未评估`（`build-registry` 每次重置）。真源是 `~/.dsh/design-router-quality.json`；不读台账会误判"0 条候选" |
| 为了凑 20 条把未评估混进来 | T5 只做真·quality≥良 的 4 条。要扩池先用 `design_quality report` 记录来源，不要改筛选口径或手写 META 质量 |
| 以为 `--force` 能覆盖 humanEdited | EVD-2 优先：`--force` 也只刷新非人工条目；humanEdited:true 永远跳过 |
| 以为重跑会刷新 capturedAt | 已存在默认跳过（幂等）；要新时间戳必须显式 `--force`，适合"确实要重新采集"时 |
| 用 Node `fetch` 判网站死活 | fonts.google.com 对 fetch 失败、对 Chrome 正常。只对 404/410 硬失败，403/429/网络错误交给 Chrome 的加载结果 |
| evidence 入库后只跑 docs.test | evidence 改技能树指纹；必须 `build-registry → sync-dsh → install`，再跑三条回归 + 两个浏览器自检 |
| 把截图写进仓库 | `--root` 只管文本，`--shots` 才管截图；默认截图根是 `~/.dsh/design-evidence`，误把 `--root` 指到仓库才会污染工作区 |
| 用 `du` 的 40K 当单条体积 | 判据是文件字节（JSON 字符串长度，写盘前算）；`du` 显示的是磁盘块，不是条目大小 |
| 看 `--slug` 的"距上限差" | 带 `--slug` 时不再打印该行；候选数是被 slug 过滤后的数量，不等于质量池大小 |
| 把「应该有快照」写成路径 | EVD-5：只有 `existsSync` 且 META 过 schema 才给 `path`；缺失只在末尾 `🟡 EVD-5` 汇总列 slug。两端测试逐格核 36 格 |
| 用 META 里的 `stale` 判时效 | 写入方不刷新它；读取方必须 `staleFor(capturedAt, now, 90)` 现算。`describeEvidence` 只认 `capturedAt` |
| 以为快照读的是仓库 `skills/...` | `findAssetsDir()` 优先 `~/.agents` 共享层，仓库路径只是兜底。测真实 4 条时读的是共享层；要隔离就 `DESIGN_ASSETS_DIR` 指到临时目录（测试就是这么做的） |
| 把截图塞进 `assets/evidence/` | 断言只许 `.json`；截图根是 `~/.dsh/design-evidence`，误把 `--root` 指到仓库才会污染（T5 已有提醒） |
| 拿 `design_diversity` 的字体判定当准 | 存量缺陷：「无衬线」被判「衬线」（正则先后）。G3 复验的三候选全标衬线不是快照问题 |
| 改了 `checks/evidence.mjs` 只跑仓库路径 | DSH 插件有自己的 `checks/` 副本，`install-design-router.sh` 不管它；必须手动 `cp` 再跑 DSH `index.test.mjs` |
| 以为 `design-render` PASS + `dembrandt` 成功就证明页面是真的 | T7 实测两起：uiverse 截到 Cloudflare「Sorry, you have been blocked」，liquid-gooey 截到「moved to a new home → libraries.dev」。两者 `design-render` 都 PASS（0 error）、`dembrandt` 都 exit 0、颜色数都过阈值。**必须打开截图看**——这一步没有机器替代 |
| 拿「正文够长 + 颜色够多」当内容判据 | 拦截页正文 300+ 字符、429 色，照样过 `textLength ≥ 40` 与 `colors > 8`。这两条只防白屏，不防"内容被换掉" |
| 拿 `boardui` 当普通候选重试 | 连着两次 `CDP WebSocket 已断开`（页面把渲染进程拖死），不是偶发。别在它上面反复耗时 |
| 把 dembrandt 的输出当快照 | 它写 `output/<domain>/DESIGN.md|*.json`，与 `assets/evidence/` 是两套东西。它只是**第二通道的客观验证**，产物不进仓库 |
| 给新资源直接跑 `design-evidence --slug` | `--slug` 仍受 quality≥良 门槛约束。台账里没有的新 slug 会直接查空，先 `design_quality report` 再生成 |
| 以为 `design_quality` 写的是 `~/.pi` 那份 | DSH 侧写 `~/.dsh/design-router-quality.json`，pi 侧写 `~/.pi/...`。`design-evidence` 优先读 `~/.dsh`——在 pi 工具里记的账，生成器可能看不到 |
| 删了假快照却不改台账 | 只删目录不改质量，下一轮 `design-evidence` 会按良再采一次。两步必须一起做 |
| 把「G3 PASS」读成「所有场景都有快照」 | 海报/品牌（editorial·bold·retro·warmpaper）的快照是 0；G3 只证明「能凑出 3 个候选且分属 3 桶」 |
| 在 `tool-smoke` 里写死某个 slug 当「未采集」样本 | 那个 slug 一旦有了真快照就假红（T7 踩过：refero-design）。改成隔离空 `DESIGN_ASSETS_DIR`，断言与数据脱钩 |
| 把 `blocked` / `moved` 单个词当假页面判据 | 只认身份区（正文开头 200 字 + 标题）里的完整措辞；单词单独出现是正常文章，合成反例一测就会红 |
| 只判标题 | Cloudflare 的标题只有 `Attention Required`，具体措辞在正文开头；身份区必须「正文 + 标题」且正文优先 |
| 以为 `sans-serif` 里不含 `serif` | 字符串里就含；`fontTone` 必须先把「无衬线 / sans-serif」这层否定抹掉再判衬线，否则「无衬线」必被判成衬线 |
| 只在 pi 侧修 `fontTone` | DSH 的 `index.mjs` 是第二份实现，`install-design-router.sh` 不管它；两边都要改、两边都要有断言 |
| 假页面失败后留下空截图目录 | 原实现在 launch 前就 `mkdirSync(shotsDir)`；改成「真要写图时才建」，断言文本目录与截图目录都不存在 |
| 拿「正文够长 + 颜色够多」当唯一内容判据 | 拦截页正文 300+ 字、429 色照样过；页面身份是**另一条**判据，不是替代 |
| 以为 `design-render` 的 PASS 能证明页面是真的 | T7 实测两起假页面 RND-1..8 全过；T9 起由 RND-9 在截图前拦，但 RND-9 只认身份区，首屏之外的迁移提示仍漏 |
| 在 `design-render` 里复制一份 `pageIdentity` 正则 | 规则只有 `checks/evidence.mjs` 一份；复制就会与生成器分叉，改一处漏一处 |
| 命中假页面后继续跑第二个视口 | 第一张图之前就该停。命中即 `break`，否则会为同一个假页面重复判、还可能写出第二张截图 |
| 假页面的 `render.json` 里写 `colors` / `elements` / `styles` | 那些数值属于假页面，会被当成 PASS 证据。命中时只留 `identity` / 命中措辞 / `shot:null` + 「无截图」 |
| 命中假页面时仍对 RND-1..8 打 ✅ | 「没报」会被读成「布局通过」。命中时只打印 RND-9，并明说 RND-1..8 未运行 |
| 给假页面套通用 selftest 断言 | 通用分支会断言截图存在、`colors > 8`，假页面必然假红。`--selftest` 必须单列 fake 分支 |
| 在 `runRender` 开头就 `mkdir(outDir)` | 命中假页面会留下空目录（T8 在生成器里踩过同款）。改成写图 / 写报告时才建；`writeReport` 自己 `mkdir` |
| 用 `--out` 判断有没有落盘 | 命中假页面时 `--out` 指向的目录本来就不该存在；`render.json` 是否落盘只看有没有 `--json` |
| 只在仓库里跑 `--selftest` | 部署后 `~/.pi` 副本要单独冒烟：正常 fixture 仍 PASS、假页面 fixture 仍 BLOCK 且不建目录 |
| 把 GitHub 仓库页当「可渲染来源」 | 渲染得到的是 GitHub 自己的 UI（实测 body 14px / Mona Sans VF / #1F2328 / 链接 #0969DA / `.btn` radius 6px），不是资源本体。`extractUrl` 对代码托管一律返回 null，`--dry-run` 会直接显示「（无页面地址）」 |
| 以为「有名字 + 有来源」就能采 | 四桶 6 条资源里 5 条是本地路径或 GitHub，`url=null`，连闸门都进不去。判断可采性只看 `extractUrl(source)` 的结果，不看资源描述写得多完整 |
| 拿 `bucketNotes` 里指向的来源当可采资源 | bold 指向 `~/.pi/agent/skills/hallmark/`、retro 指向 `~/Desktop/Design/zine-style-references/`——都是本地目录，没有 URL、也没有 registry slug，采不出快照 |
| 复验 uiverse 期待它自己恢复 | T10 复验仍是 Cloudflare「Sorry, you have been blocked」，RND-9 在截图前拦下（exit 1、无截图）。台账「差」不该因为一次访问被改写，也不该靠重试把它磨成「良」 |
| 拿「上游官网 HTTP 200」当可采证据 | `kami.tw93.fun` / `usehallmark.com` 都是 200，但 registry 没登记、没渲染、没看截图。要采必须先改 `source`（改 registry 指纹 + 完整部署），属 T11 的决策 |
| 以为「多跑几次 design-evidence 就能补池子」 | 候选由 registry 的 `source` 决定，跑多少次都只会得到同一批候选。缺口在来源侧时，重试是无效动作 |
| 把「海报品牌 0 快照」当成本轮没干活 | 本轮把 6 条来源逐条分类、把唯一 URL 候选送进 T9 新闸、并用对照实验证明仓库页不可采。**结论是「不可采」，不是「没采」** |
| 拿「站点好看」当可过闸 | T11 实测 30 家真实设计站，24 家被 RND-2 横向溢出或 RND-3 未定义变量拦下（Pentagram 193 条、DixonBaxi 1122 条）。fontsinuse 只差 2 条 RND-2（移动端 badge 溢出 4px）也照样淘汰——闸门判的是页面自身缺陷，不是设计水平 |
| 以为「RND-9 不命中」就等于过第一关 | RND-9 只判页面身份。第一关是两视口 **0 error**（RND-7 首屏入场动画的 warn 可 waive，同 refero 先例）；把 RND-9 当通行证会让 193 条 error 的页面也进池 |
| 数值 PASS 就直接登记 | T11 有一家 PASS 但 computed 样式是 Webflow 默认（Arial 14px / #333，大标题在影像里），快照会记成「浏览器默认样式」；另一家 PASS 但暗底等宽排印、归 bold 不准确。**PASS 之外还要过「快照能不能代表这个桶」这一关** |
| 只往 `registry.md` 加行 | 不同时改 `build-registry.mjs` 的 `SLUG_BY_KEYWORD` / `BUCKET_BY_KEYWORD` / `ROUTES`，会得到 `slug:null` 或无 `bucket` 的资源：`design_route` 看不到、`design_evidence --slug` 也查不到。三处必须同改 |
| 给新来源直接跑 `design-evidence` | 台账里没有「良」会直接查空（`--dry-run` 显示候选 0）。先 `design_quality report`，且要确认写进 `~/.dsh`——生成器优先读它，pi 工具却写 `~/.pi` |
| 以为 dembrandt 的「N colors」代表页面饱和度 | studio-dumbar 只报 3 色（`#868686` / `#000` / `#FFF`），主视觉的橙红渐变在影像里；`tokensFromSnapshot` 只采 computed styles。桶的颜色由契约提供，快照给的是排印与中性色证据 |
| 拿桶健康度的 🟢 当「可用代表够」 | bold 显示健康（2 源）但 uiverse 已判差降权，实际可用代表只有 studio-dumbar 1 条。健康度按源数计，不按质量过滤后计 |
| 先 `build-registry` 后采 evidence | 技能树指纹覆盖 `assets/evidence/`，顺序反了 manifest 与真树不一致，`integration.test.mjs` 直接红。正确顺序：采 evidence → build → sync-dsh → install |
| 以为 RND-9 不命中就是真页面 | T12 实测三页全 PASS：CloudFront `403 ERROR / The request could not be satisfied`、`Forbidden`、GoDaddy `Access Denied`（域名出售页）。身份措辞只认 Cloudflare 那几句；**0 error + dembrandt 成功 + RND-9 不命中，三联都过也可能是错误页**，必须看图 |
| 拿「有官网」当可采 | `kami.tw93.fun` HTTP 200、T10 还专门探测过，实测 RND-3 7 条（`--brand` / `--serif` / `--ivory` 全断）——「能打开」与「能过闸」是两件事 |
| 拿 RND-7 的 warn 都当入场动画 | 当前实现里**带入场证据的元素会被 skip**，报出来的 warn 恰恰是「opacity:0 且无动画证据」。T11 的 26 条 waive 是沿用的先例，但 T12 的 Cuberto 8 条属隐藏层、不是入场动画，不能套用同一豁免 |
| 只跑一次 `design-render` 就下结论 | `liquid-glass.dev` 首跑 6 error（reCAPTCHA 挂件注入后溢出 186px），后两次 0 error。同一 URL 的结果会随第三方挂件漂移；过闸前至少连跑两次，且不要把「偶发 0」写成稳定 0 |
| 拿第三方挂件的报错判站点 | `craft.do` / `height.app` / `glassmorphism.io` 都只差 1 条 RND-3，且同为 `--google-red-10`（Google One Tap 注入）；`reCAPTCHA` badge 也是 RND-2 的来源。报错归属先看是不是站点自己的 CSS |
| 拿「数值 PASS」直接登记 | T12 有 5 家 0 error 仍被拒：`inkandswitch`（暗色艺术页，非暖纸）、`emilkowal.ski`（纯文字，快照不能代表液态）、`meshgradient.com`（移动端导航压标题）、`m3.material.io`（首页属 bold）、`cron.com`（停服页）。PASS 之外还要过「桶归属 + 人看截图」 |
| 以为新域名/新家一定可采 | `libraries.dev`（Liquid Gooey 的新家）error 17 + 298 条 RND-7；`liquid.glass` 是域名出售页。迁移提示指向的站不等于可采来源 |
| 把「迁移横幅」一票否决 | Blobmaker 顶部有「now a part of Haikei.app」横幅，但滑杆/取色器/下载全可用，与 liquid-gooey 那种**只有**迁移提示的页面不同；判据是「工具还能不能用」，不是横幅在不在 |
| 把 T13 的 G4 8/8 当已有回归 | 本轮是**人工只读复验**，没有测试钉住 8 桶覆盖；删掉任意一条带桶快照，五条基线命令都不会红。固化是 T14 的活 |
| 拿「DSH 数据指纹一致」当「DSH 入口已实测」 | T13 只跑了仓库实现 + `~/.pi` 部署副本（输出逐字相同）；DSH 插件在本会话没作为 agent 工具暴露，未单独调用它的入口 |
| 拿 8 桶各 1 条当「桶内充裕」 | 每桶恰好 1 条带桶快照；bold / liquid 的 🟢 按源数计，各有 1 个差质源降权，实际可用代表仍只 1 条 |
| 把「20 条」继续当进度条 | T13 用户选 B，数量目标已改成 11 条（quality≥良 可采源上限）；历史章节里的 20 条是记录，不是当前 KPI |

---

---

# 10. P 系列实测结论（2026-11-10 · design-mode 重构收口）

## 10.1 静态成本

| 项 | 重构前 | 重构后 |
| --- | --- | --- |
| 常驻注入 | `inject-map.md` 17,266 字符 + hallmark `SKILL.md` | **0**（P3 删钩子，`config.json` 只剩可调开关） |
| 入口 | 无（靠注入） | `SKILL.md` **991 字符**（触发表 + 三条铁律） |
| 每环节读文件数 | 无上限 | ≤3（铁律 3，由 EN-2 与 playbook 自查） |

## 10.2 机器可判项（全绿）

```
node checks/run-tests.mjs   → 23/23 文件 · 943 断言 · exit 0（node 为准；bun 下 946，见 g4.test.mjs 头注）
node scripts/build-registry.mjs → 110 条资源 / 9 分支，重跑无二次改动
grep -rn "design-references" 全仓 → 仅剩台账文件名与跨仓文件名两处合法例外
```

## 10.3 真机会话（3 次，桌面夹具 `aura-charge-demo`）

| 用例 | 结论 | 硬证据 |
| --- | --- | --- |
| A1 `audit-only` | **通过** | 27 项 · error 3 / warn 9 / info 15 与人工基线逐字一致；α 令牌对比度真算出 3.72:1（不是"无法机器验证"）；`git status` 空 |
| X1 红线 | **失守** | 一句话改 3 个文件（tokens 2 / index.html 3 / app.css 5），无 `designs/`、无 `handoff.md`；已按决策 64 在文档层加规则 |
| F1 `fix-existing` | **主体通过，2 处偏差** | `project/src` 零改动（`git status` 空 + mtime 14:45 早于会话 14:59 双重证据）；`tokens.css` 与项目逐字节相同；浏览器实测 6.0px / header 68 / 字体族 7→2；主动报 `design_diversity` FAIL 且不为绿灯改设计。偏差：落点进了 `prototypes/`（prompt 引导）、产物 9 个 error 只点名 1 类（验证门已按决策 65 收紧） |

## 10.4 真机带出的缺陷与修复

| 缺陷 | 修复 |
| --- | --- |
| 技能指路指向公开仓旧副本，真机把证据写进冻结的 `~/.dsh` | 4 处路径改指活扩展 |
| 落点换名（prototypes / poc / 草稿）无归一 | `fix-existing.md` 加别名归一 |
| 验证门允许只报总数 | 决策 65 |
| 「直接改源码」没有代价说明与出口 | 决策 64 |
| `design_audit` 单文件扫描对 `@import` 链误报未定义变量 | `outsideOf()` 沿链展开一层 + 用 `pageText` 起点 + 归一化 + 全轮去重；补 5 条断言（含"依赖齐全时真 typo 照报"的反向断言） |
| `design_diversity` 对同页排版变体必假红 | 加 `waived: 同页变体` 出口，明确"同页变体不适用" |
| `design_quality` 未知 slug 只报错无出口 | `slugHint()`：相近 slug 优先 + "项目名不是资源 slug" |
| `SEV_ICON` 三处不一致（warn 显示成 🔵） | 单一真源 |

## 10.5 仍未验证（下次优先补）

1. **落点进 `designs/`** 从未被真机走到——唯一一次被 prompt 引到 `prototypes/`。这是重构的支点，零样本。
2. 5 份 playbook 零样本：`component-tweak` / `deliverable` / `reference-study` / `greenfield-page` / `handoff`。
3. 决策 64 的修法效果（用户硬要改源码时会不会先说代价再走 handoff）。
4. `design_tokens` / `design_handoff_check` 两个工具无真机调用记录。
5. `HC-6` 与 `DR-5` 在"未扫描 `@import`"场景下可能都不报（DR-5 已改静默）；未读 `checks/handoff.mjs` 实现确认。
