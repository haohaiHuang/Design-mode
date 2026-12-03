<!-- 本文件由 2026-11-10 的 P2 拆分从 inject-map.md 原样迁出，未改写正文。
     这是五环节的**执行明细表**：playbook 说"做环节几"，具体动作查这里对应的那一行。
     来源与责任见 MIRROR.md。 -->

## 五环节 × 归位（执行细节，只在对应环节 read）

| 环节 | 动作 | 调用什么 | 产物 |
| --- | --- | --- | --- |
| **0 意图** | 一次问完（≤3 问）：格式/渠道/受众/硬约束 + 风格方向（含 Tone 极端：editorial · brutalist · soft · utilitarian · luxury · playful · technical · austere，"干净现代"不算） | 问询协议（覆盖 A/B/C 全分支） | Brief |
| **1 调研** | **硬步骤①：先做需求路由**（需求特征 → 风格桶组合，主桶必查+次桶按需，反同质化定位），**再做参考调研**取候选池（本地台账 → 参考库探测 → web 搜索，带证据来源）。**硬步骤②：对最终选中的 2-3 个候选逐一验证（退化链：先做快验拿字体/色值/间距/结构信号；需精确 token 直引 / 站点 JS 重或 SPA / 快验失败时升级到真浏览器渲染，产精确计算值 + 规范文档）**；验证不了的候选标注"未验证"（证据等级降级为属性级借用，禁止当直引参考）。然后每个候选标注形态×气质×行业×防重四维 + 来源桶 + 理由，**跑候选差异度机器校验（≥2 桶、色相/字体互异），PASS 后展示给用户选（强制）**；用户 go ahead 才静默。**禁止仅凭模型内建知识直接选风格** | 真实产品参考（用户参考库/参考库/web 搜索）+ 快验与精确提取验证 + 形态库（21 宏结构）+ 气质库（4 genre/21 theme） | 风格候选（带证据） |
| **2 约束** | 候选转译成 ≤10 条可校验约束，**每条标注来源**（参考 DESIGN.md 哪条 / Kami 哪条不变量 / hallmark 哪条 anti-pattern） | Kami 骨架（常驻）+ 选定参考 + **hallmark anti-patterns 禁忌前置转译**（禁默认字体/渐变文字/emoji 图标/编造指标/假 chrome/标题斜体/transition-all）+ genre 允许禁止清单；有选定候选时用 Hallmark theme/genre 落 token（var(--x) 体系） | 约束集 |
| **3 产出** | 严格按约束集；产出前逐项过六个检查维度（Philosophy / Hierarchy / Execution / Specificity / Restraint / Variety），**每维只列具体问题，不打分、不设阈值**（打分没有客观锚点，模型会往高分打；见铁律 14）；CSS 顶部打戳 | E 工具（HTML 高保真实现 / gpt-image-2 / 翻页 PPT 形态，按需）+ Hallmark build 纪律（macrostructures/组件原型/enrichment 按需读） | 产物 |
| **4 校验** | ⓪ **genre 豁免前置**：每条 finding 先查 `references/genre-exemptions.md`（放开表 → `waived by <genre>` / 加禁表 → 该 genre 自带 🟡 / 查无 → 默认不豁免）；①机器层 `design_audit`（含动效 EM-* 子集 + kill-ai-slop 转译 KS-* 子集）②品牌层 Kami 三查 ③视觉层 hallmark 58 gates（视觉类按 slop-test.md 自查）+ 动效视觉自查（频率档/目的命名/慢放检查）④UX 层 design-qa-checklist。⑤**交付物自洽（仅“要转开发”时）`design_handoff_check <designs 目录>`**：比对文书与原型（`design_audit` 只扫原型自己的 CSS，看不见文书 vs 原型互斥），error 级清零再交；HC-6 与 ① 的 DR-5（未定义变量）语义重叠，**未定义变量优先看 DR-5**（更严：无 fallback 也算）。**结果按三档分流（见下「环节 4 判定档位」），不是「任一不达标就回炉」** | `genre-exemptions.md` / design_audit / design_handoff_check / Kami 三查 / slop-test.md / design-qa-checklist | 达标/回炉/豁免 |
