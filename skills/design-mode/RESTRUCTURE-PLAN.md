# 设计技能重构方案（已执行）

> 状态：**P0–P5 全部完成（2026-11-10）**，并已同步进 `~/my-pi-skills`（**PRIVATE**，tag `v1.3.0`）。
> 本文件保留为**方案与执行记录**（含当时的取舍理由与实测数据），不再作为待办清单；现行状态看 `MIRROR.md` 与仓库 `docs/design-assets/HANDOFF.md`。
> 依据：本机 282 个会话中 17 个真实设计会话 / 99 次真实工具调用的实测数据。

---

## 0. 已确认的决定

| # | 决定 | 内容 | 被否定项与理由 |
|---|---|---|---|
| 1 | 内建粒度 | **A**：抄当前流程实际引用的 6 类（**实测 181,810 字节 / 29 文件**），带 LICENSE/NOTICE | 否 B（全镜像 1.1M：components/ 与 themes/ 已有本地替代，且会制造"两套配色语言"）；否 C（分两层） |
| 2 | 工具去留 | **B**：9 个工具全留，只改措辞，重构完成后用真实数据再裁 | 否 A/C（无实测数据支撑裁剪，且 design_route/tokens 的价值刚被本次决定抬高） |
| 3 | playbook 数量 | **C**：7 份 | 否 A(5 份)/B(3 份)（参考萃取与转开发各有独立触发信号） |
| 4 | 产物落点 | **B′**：按情境分三档（**只读不写** / `designs/` 原型 / `designs/` + 同级 `project/`）——2026-11-10 审计后修正：原写的「就地改文件」违反 `workflow.md`「不写生产代码」 | 否 A（小审计也要建两层目录）/ C（全局集中会破坏路径可达性检查） |
| 5 | 入口体量 | 触发表 + 3 条铁律，**目标 < 1,000 字符**；其余全部按需 read | 否"恒驻判定档位表"（审计类只占真实会话 41%，让另 59% 白付） |
| 6 | 判断依据 | **写成表**（触发信号 → playbook 文件），一致性交给 check | 否"现场 ls 目录判断"（模型可能"都不匹配 → 自己发挥"） |
| 7 | dsh 关系 | **B：彻底分家**（断代码层 + 搬数据层） | 否 A（留 5.2M 证据寄生）/ C（代码已分家数据还寄生的中间态） |

### 关键实测数据（本方案的地基）

真实设计会话 17 个，99 次调用：

| 工具 | 真实 | 测试/自造 |
|---|---|---|
| design_audit | **53（54%）** | 21 |
| design_contrast | **18（18%）** | 10 |
| design_research | 9 | 12 |
| design_lookup | 7 | 9 |
| design_route | 6 | 4 |
| design_diversity | 3 | 6 |
| design_quality | 3 | 1 |
| design_tokens | **0** | 0 |
| design_handoff_check | **0** | 0 |
| hallmark_study_fetch | **0** | 22 |

真实情境分布：**审查/刷新已有产物 7 个** · 做交付物（PPT/H5）3 个 · 看参考/动效 3 个 · **从零新建 0 个**。

> 结论：审计-迭代是主力路径；"从零新建"在真实使用中为零次，保留但降级。

---

## 1. 目标结构

```
~/.pi/agent/skills/design-mode/            ← 手动入口（disable-model-invocation: true）
  SKILL.md                                 ← 触发表 7 行 + 3 条铁律，< 1,000 字符
  playbooks/
    audit-only.md        只审不改，出报告
    fix-existing.md      审查/刷新已有产物，出原型        ★主力
    component-tweak.md   组件级微调
    deliverable.md       PPT / H5 / 汇报材料
    reference-study.md   有参考对象要萃取
    greenfield-page.md   从零新建（保留，降级）
    handoff.md           转开发前自洽检查
  references/                              ← 按需读
    verdict-tiers.md     audit-only + fix-existing 共用
    craft.md             deliverable + greenfield-page 共用
    conflicts.md         8 条冲突消解
    genre-exemptions.md  （从 extensions/design-router/ 搬入）
    design-qa-checklist.md / ui-quickfix.md / registry.md   （现有本地保留）
    anti-patterns.md / slop-test.md / study.md / hero-enrichment.md
    genres/ × 4
    macrostructures/ × 21
    LICENSE-MIT.md / NOTICE.md
  assets/tokens/<8 桶>.css                 ← 现有一动不改
  scripts/build-registry.mjs               ← source 指向本地
```

**核心收益：删掉插件注入逻辑（`index.ts:143/172`）= 每次设计任务的固定开销从 10,124 字符（17,266 字节）降到 < 1,000。**

> 实测修正（2026-11-10，二次更正单位）：三段共 **50,028 字符**（83,545 为字节数）——
> `inject-map.md` 10,124 字符（17,266 字节，自动注入）+ `SKILL.md` 10,172 字符（19,561 字节）+ `references/workflow.md` 24,733 字符（46,718 字节，按需读）。
> 真实开门价 ≈ 17K + 19.5K = 37K 字符；降幅比原先估计的 95% 更接近 97%，但 P2 的工作量也随之变大。

---

## 2. P0 前置（四件事，缺一不可）

### P0-1 回滚点
两个目录都不是 git 仓库（`skills/design-references` 284K / `extensions/design-router` 792K）。

```
cd ~/.pi/agent/skills/design-references && git init && git add -A && git commit -m "重构前快照"
cd ~/.pi/agent/extensions/design-router  && git init && git add -A && git commit -m "重构前快照"
```
**验证**：`git log --oneline` 各有 1 个提交；`git status` 干净。

### P0-2 dsh 彻底分家

现状（实测）：一个真源 + 两个 dsh 副本，其中一个是死目录。

| 位置 | 体量 | checks | 状态 |
|---|---|---|---|
| `~/.pi/agent/extensions/design-router` | 792K | 37 | 真源 |
| `~/.dsh/.agent-presets/…/design-router` | 308K | 12 | **死目录**（bundle 后不被读取） |
| `~/Desktop/DSH/Chat/Design-Agent/plugins/design-router` | 376K | 14 | 活 |

| 步 | 动作 | 后果 |
|---|---|---|
| 1 | 删 `scripts/sync-dsh.mjs` | pi 不再写 dsh |
| 2 | 删 `checks/registry-parity.test.mjs` | 它断言 pi ≡ **死目录**，删掉不损失保护 |
| 3 | `checks/dsh-parity.test.mjs` 改默认 SKIP（仅 `DSH_DESIGN_ROUTER_PLUGIN` 显式设置时跑） | 保留能力，去掉默认耦合 |
| 4 | 数据搬家（**先复制、校验、再删原件**） | 见下 |

第 4 步细节：
- `~/.dsh/design-evidence/`（**5.2M**）→ `~/.pi/design-evidence/`
- 质量台账两份（`~/.dsh` 13 条 / `~/.pi` 13 条，**md5 不同，已分叉**）→ 人工合并为 `~/.pi/design-router-quality.json`
- 代码默认值：`defaultShotsRoot()` / `qualityLogPath()` 改为 `~/.pi`；环境变量改 `PI_DESIGN_EVIDENCE` / `PI_DESIGN_QUALITY_LOG`，旧 `DSH_*` 保留一段 fallback 并在 README 注明弃用
- 涉及文件：`scripts/design-evidence.mjs`、`scripts/design-render.mjs`、`checks/design-render.test.mjs`、`checks/docs.test.mjs`、`README.md`

**验证**：`~/.pi/design-evidence` 文件数与 `~/.dsh/design-evidence` 一致后再删原件；两份台账合并后条目数 ≥ 13；`grep -rn "\.dsh/" --include="*.ts" --include="*.mjs"` 只剩历史注释。

### P0-3 版本基线
- `MIRROR.md`：逐条记「本地文件 ← 上游仓库 @ commit / 抄录日期」
- 记录 hallmark 上游 commit hash、kill-ai-slop commit hash
- 规定：上游更新只作参考，**不得覆盖本地**（fork 优先）

### P0-4 License
- `LICENSE-MIT.md`（hallmark，MIT，保留版权声明全文）
- `NOTICE.md`（kill-ai-slop，Apache-2.0，保留 NOTICE + 变更声明）
- 逻辑：即使不公开也先加，避免将来公开时返工

---

## 3. P1 抄资产 ✅（2026-11-10 完成）

**清单以 grep 为准，不靠回忆。** 实际执行时先跑了：

```
cat inject-map.md SKILL.md references/workflow.md \
  | grep -ohE '(references/)?(genres|macrostructures|themes|verbs|components)/[A-Za-z0-9_-]+\.md|\b(anti-patterns|slop-test|study|structure|hero-enrichment|...)\.md'
```

### 实际抄入（29 文件 / 181,810 字节，逐字节校验相同）

| 文件 | 字节 | 用途 |
|---|---|---|
| `references/anti-patterns.md` | 25,676 | 环节 2 禁忌前置 |
| `references/slop-test.md` | 31,065 | 环节 4 视觉自查 |
| `references/study.md` | 42,639 | reference-study DNA 判定 |
| `references/hero-enrichment.md` | 32,139 | 产出层 enrichment |
| `references/genres/` (atmospheric, editorial, modern-minimal, playful) | 19,250 | genre 允许/禁止清单 |
| `references/macrostructures/` (01-bento-grid … 21-component-playground) | 31,041 | 整页骨架 |

> **方案修正（由 grep 证据推翻原估计）**：原计划 243K / 7 类含 `structure.md`，
> 但 `structure.md` 在三段流程文档里命中数为 **0**（`custom-craft.md` / `component-cookbook.md` /
> `typography.md` 同样为 0，其中 cookbook 还被写成"禁止预读全文"）→ 少抄 99K，总量降到 182K（占 hallmark 全量 21%）。

### 明确不抄

`themes/`（108K，配色由 8 桶 token 契约覆盖）、`components/`（200K，本地三件套 + registry C1 素材源）、
`verbs/`、`site/`（168K）。

### 连带必改（否则是悬空指令）

1. "气质库（4 genre/**21 theme**）" → 删 theme 部分，指向 `assets/tokens/<bucket>.css`
2. "环节 3 读 1 个 genre 文件 + 命中的**组件原型**（5-7 个封顶）" → 指向本地 `.ds-btn`/`.ds-card`/`.ds-field` + registry C1

## 4. P2 拆结构 ✅（2026-11-10 完成，提交 e813647）

### 4.1 七份 playbook 的职责边界（写之前先锁死，防重叠）

| 文件 | 触发信号 | 读哪些 references | 产物落点 |
|---|---|---|---|
| `audit-only.md` | 评审 / 审计 / 出报告 / 明确"不要改" | verdict-tiers, genre-exemptions | 就地（回复内报告，不建目录） |
| `fix-existing.md` | 丑 / 怪 / 不协调 / 刷新 / 改一下（出原型，不落码） | verdict-tiers, genre-exemptions, ui-quickfix | `designs/<slug>/` 原型；源码只读 |
| `component-tweak.md` | 单个元素 / ≤30 字短请求 | （自带 8 状态清单） | `designs/<slug>/` 原型 |
| `deliverable.md` | PPT / H5 / 汇报材料 / 海报 | craft, anti-patterns | 工作区根 `designs/` |
| `reference-study.md` | 按这个风格 / 看这个网站 / 截图 | study, structure | `designs/<slug>/dna.md` |
| `greenfield-page.md` | 从零 / 新做落地页 / 官网 | macrostructures, genres, craft, anti-patterns, structure | `designs/` + 同级 `project/` |
| `handoff.md` | 交给开发 / 转开发 | — | 无新产物，出核对结论 |

每份 15–30 行，结构统一：`触发 → 步骤（含验证点）→ 产物落点 → 不做的事`。

### 4.2 入口 SKILL.md 的内容（< 1,000 字符）

```
frontmatter: name: design-mode / description: ... / disable-model-invocation: true
触发表：8 行（7 份 playbook + "不确定 → audit-only"兜底）
3 条铁律：
  1. 产物已存在 → 先判阶段，禁止从零重跑
  2. 禁止凭内建知识选风格 —— 要么调工具，要么查真实参考
  3. 验证不了的候选必须标"未验证"，证据等级降级
```

### 4.3 references 重组
- 新写 `verdict-tiers.md`（判定档位 + 三轴 + 现 14 个不同 error gate 号 / 17 处 error 站点的现状说明，来源 = 现 `inject-map.md` 的对应段落）
- 新写 `craft.md`（排印/色/动效/a11y/布局/文案长尾，来源 = 现 `inject-map.md` 对应段落）
- 新写 `conflicts.md`（8 条冲突消解记录）
- 搬 `genre-exemptions.md` 进 `references/`，**25 处行号锚改章节锚**（`editorial.md:35` → `genres/editorial.md § 卡片嵌套`）

**验证**：入口 `wc -c < 1000`；触发表行数 ≡ `ls playbooks/` 数量。

---

## 5. P3 改活代码 ✅（2026-11-10 完成，提交 8895e3f / 5b6aae2）

| 文件 | 动作 |
|---|---|
| `index.ts:143/172` | **删** hallmark SKILL.md 注入逻辑（常驻 -17K 的根因） |
| `index.ts` 工具描述 **14 处** | "必用/必调/必跑/起手" → 中性描述 + 使用时机 |
| `index.ts` 顶部注入的 design-router 提示块 | 删（与新入口重复） |
| `scripts/build-registry.mjs:117-118` | 4 条 source（hallmark-anti-patterns / hallmark genre 清单 / hallmark-slop-test / kill-ai-slop）改本地路径 |
| `genre-exemptions.md` | 25 处行号锚 → 章节锚 |
| `study.ts` 注释 | 指向本地 `references/study.md` |
| `~/.pi/agent/AGENTS.md` | 加**一句**"设计任务先调 `/skill:design-mode`"（不写规则，防止又变重） |

**验证**：`grep -rn "必用\|必调\|必跑\|起手" index.ts` 归零；`node scripts/build-registry.mjs` 生成成功；registry 中 4 条外部 source 变为本地路径。

---

## 6. P4 测试 ✅（2026-11-10 完成，提交 0b3cfe6）

| 项 | 动作 |
|---|---|
| 新增 check ① | 触发表 ≡ `playbooks/` 目录（防加了一份忘了进入口表） |
| 新增 check ② | 入口 SKILL.md < 1,000 字符 |
| `checks/docs.test.mjs` | 更新 README 中 dsh 相关段落断言 |
| 既有 37 个 check | 全绿（`dsh-parity` 已改默认 SKIP、`registry-parity` 已删） |

---

## 7. P5 实测（兑现决定 #2 的"后再测"）

跑一次真实的丑页面审计（`audit-only` 路径），记录：
- 实际加载的字符数（入口 + playbook + references）对比重构前的 17,266
- 触发表是否被正确命中（有没有走错 playbook）
- `design_tokens` / `design_handoff_check` 在新流程里是否终于被调用

**用这组数据决定 9 个工具裁不裁**，不提前裁。

**样本跑法**：用例集在扩展侧 `fixtures/routing-cases.json`（13 条，覆盖 7 份 playbook + 直连 + 越界 + 3 条红线/续作/边界，
RC-1..RC-7 由 `checks/routing.test.mjs` 机器守）。打印可粘贴的 Runbook：

```bash
node ~/.pi/agent/extensions/design-router/checks/routing.test.mjs --print
```

每条用例独立开一个会话，回贴 4 项：实际 playbook / 调了哪些 `design_*` / 有没有整读大文件 / 落点路径。
`A1` 带基线读数（同一目标换会话跑，读数应一致；不一致说明工具或规则漂了）。
**不做字符串模拟路由**：触发表关键词匹配自然语言只有 5/13 命中，模拟出来的正确率是假的。

### 5.x 静态加载量实测（重构前 vs 重构后）

| 项 | 重构前（字符） | 重构后（字符） |
|---|---|---|
| 每个设计任务自动注入 | 10,124（inject-map.md）+ 14,823（hallmark slim；full 模式另计）= **24,947 字符**（早期误按字节写成 32,027） | **0**（注入钩子已删） |
| 入口常驻 | SKILL.md 10,172 字符（19,561 字节） | SKILL.md **991 字符** |
| 一次任务的入口 + 情境步骤 | 10,172 + 按需读 workflow.md 24,733 | 991 + 一份 playbook（480–1,036）= **1,471–2,027** |
| 按需 references | 未知（无配额） | 每个环节 ≤3 个文件（铁律 ③），references/ 总量 634,529 字节 / 110 文件不常驻；**但单文件体量已超旧注入量**（`study.md` 42K、`slop-test.md` 30K、`hero-enrichment.md` 32K、`component-cookbook.md` 30K）→ 大文件按 gate 号 grep 片段，不整读 |

**可测结论**：注入侧 -24,947 字符/任务（回到 0）；入口侧 10,172 → 991 字符（**-90.3%**）。原写的 -95% 是把 19,561 字节当字符算的。
**未测结论**：实际行为（触发表是否命中正确 playbook、`design_tokens` 是否终于被调用）需要真实任务样本，
当前 0 样本，不做推断。老数据（design_tokens / handoff_check / hallmark_study_fetch 各 0 次）
在入口改变后不再有预测力——模型此前根本不知道它们该在什么时候用。

---

## 7.5 纠偏（2026-11-10，用户指出）：产物落点不写项目源码

**我写错的**：P2 决策把「产物落点三档」记成 fix-existing / component-tweak / audit-only **就地**，
并写进两份 playbook 的「落点：就地改原文件」——与 `references/workflow.md` 原文冲突：

- `workflow.md:364`「**默认不进入开发**…否则本流程止于设计交付——不写生产代码」
- `workflow.md:331`「交付物…归档到项目 designs/ 等子目录」

**改回**：`fix-existing` / `component-tweak` 落点 = `designs/<slug>/` 的原型（复刻结构 + 照抄项目 token），
项目源码**只读不写**；根因写进 `references/invariants.md` **铁律 12「不写生产代码」**；
落码只在用户显式要求时经 `handoff.md`（DECISION.md 当交接包）。

**为什么机器没拦住**：7 份 playbook 是我新写的，与 references 的既有契约没有交叉校验。
现在 `checks/entry.test.mjs` 加 **EN-3**：任何 playbook 出现「落点：就地 / 就地改原文件」即红，
且 fix-existing / component-tweak 的落点必须含 `designs/`。这条规则以后由机器守，不再靠人读。

## 7.6 独立审计结论与修复（2026-11-10 晚，二次纠偏）

审计报告：`~/Desktop/Pi/design-mode-审计报告-2026-11-10.md`（独立会话产出，不自述）。
它推翻了我三条最硬的自述指标，已全部更正并落到本文件：

| 我的自述 | 审计实测 | 状态 |
|---|---|---|
| 21/21 文件 · 926 断言 · exit 0 | **20/21 · 925 · exit 1**（manifest 指纹漂移；`build-registry` 在最后一次 skill 改动之前跑） | 已修（重跑生成器）+ 记教训：用 `| tail -1` 拿到的是管道退出码 |
| 注入 32,027 → 0「字符」 | 旧注入 **24,947 字符**（17,266 是字节） | 已更正 |
| 入口 19,561 → 982「-95%」 | **10,172 → 991 字符（-90.3%）** | 已更正 |
| 15 个 error gate | **14 个不同 gate 号 / 17 处 error 站点** | 已更正（verdict-tiers / craft / audit-only） |

同批修掉的静默退化（都是"机器拦不住、人也看不见"的）：

1. **EN-3 死判据**：`/落点[：:]\s*就地/` 对实际写法 `**落点**：就地` 恒 false（只有第二条正则在生效）
   → 改 `/落点\*{0,2}\s*[：:]\s*\*{0,2}\s*就地/` + audit-only 豁免（它必须"就地且不改文件"）+ 反例改加粗写法。
2. **15 个断链目标 / 39 处引用**：P1 抄入的 4 份规则文件内部链接指向没抄的文件
   → 补齐传递闭包（14 份顶层 references + `components/` 50 份 + `verbs/redesign.md` + `export-formats.md` + `floating-nav.md`），
   现在 **0 断链**，且新增机器判据 `checks/links.test.mjs`（LN-1）守它。
3. **孤儿规则**：`brand-mark.md` / `tools.md` 零引用者（规则在文件里，永远进不去）
   → 挂进 fix-existing / deliverable / reference-study 的「读」。
4. **口径互斥**：SKILL.md 说"只经 `design_tokens` 取"，5 份 playbook 直引 CSS
   → playbook 统一为"优先 `design_tokens`，工具不可用时直引片段"。
5. **外部品牌指针残留**：`index.ts:238/847` 仍指示模型读 `hallmark references/slop-test.md`、`study.md`
   → 改指 skill 本地 `references/`（这是"外部依赖拆干净"的实质缺口：代码不读它，但指令让模型去读）。
6. **对比度档位规则与工具能力不符**：`design_contrast` 对 α 令牌只给 info → 1.92:1 这类真问题落在机器之外
   → 升 warn + 档位规则改为"机器实测不达标的配对也能给 🔴（α 先合成底色）"。

**规模后果（必须诚实记账）**：断链闭环把 references/ 从 29 文件 / 181,810 字节扩到
**110 文件 / 634,529 字节**（上游 references 106 文件逐字节相同 96 份，本地自建 14 份）。
颗粒度决策从「按 grep 命中选抄 21%」变成「references 树全镜像」——理由从"够用"改为"零外部依赖 + 零断链"，
代价是磁盘 453K 与"未引用文件"变多；**加载成本不变**（playbook 的读列表不指向它们）。

**已修（R9）**：`data/registry.json` 里 1 处「起手」——源头是 skill 自己的资源表
`references/registry.md:146`（167 行，本地自建，非上游、非用户台账），改「改由桶契约起手」→
「改由桶契约落约束」后重跑生成器即清零。
> 我先前断言"生成器和用户台账都搜不到，属历史遗留"是错的：只搜了生成器和台账，漏了台账的输入
> `references/registry.md`。教训：生成物的源头不是"生成器 + 我以为的数据源"，而是生成器**实际读的文件**
> （`build-registry.mjs:18` 的 `DEFAULT_SRC`）。

## 8. 明确不做的事

- 不合并 9 个工具（否决方案 C）
- 不抄 `components/`（50 配方）、`themes/`（5 文件）、`site/`（168K）
- 不动 `assets/tokens/` 8 桶契约
- 不改动 `~/.dsh` 的内容（只搬走 pi 自己的数据，不修改 dsh 侧任何文件）
- 不为了"过测试"去更新死目录

---

## 9. 已知代价（不是缺陷，是选择的代价）

1. **失去自动触发的兜底**：忘记敲 `/skill:design-mode` 时，模型会裸做设计，一句约束都没有。缓解只有 `AGENTS.md` 那一句。
2. **按需读不是免费的**：每次 read 是一次工具调用 + 内容 tokens。7 份是合理粒度，再拆细就变成"为省 tokens 而多跑三次工具调用"。
3. **`design_quality` 只有 4 条真实数据**：任何"差质源降权"的结论目前都不成立，只能当记账本用。
4. **dsh 那份分家后无人报警**：它自己腐坏是冻结的应有之义。
5. **内建内容的维护**：上游升级不再自动生效，需要人工 fork/对照（这是"全填"决定的既定成本）。

---

## 10. P0 执行记录（2026-11-10，已完成）

### P0-1 回滚点 ✅

| 目录 | 提交 | 文件数 |
|---|---|---|
| `skills/design-references` | `19354bd` | 37 |
| `extensions/design-router` | `5bc9918` | 60 |

两库都有 commit-msg 钩子要求三段式（改了什么/怎么验证/怎么回滚），已按模板提交。

### P0-2 dsh 彻底分家 ✅

提交：`cbd11c7`（断代码层）、`c4a83fb`（迁数据路径）。

| 步 | 动作 | 结果 |
|---|---|---|
| 1 | 删 `scripts/sync-dsh.mjs` | 无引用 |
| 2 | 删 `checks/registry-parity.test.mjs` | 无引用 |
| 3 | `dsh-parity` 默认 SKIP | 默认退出 0；显式指定仍 12 项全绿；指定不存在目录退出 1 |
| 4a | 5.2M 证据 → `~/.pi/design-evidence` | 27 文件 / 5,377,110 字节，两侧哈希清单指纹相同 |
| 4b | 合并两份 13 条台账 | 3 条差异中 dsh 全部更新；旧版备份 `.bak-before-merge` |
| 4c | 代码默认路径 → `~/.pi`，环境变量 → `PI_*`（`DSH_*` 兼容） | 实测解析正确 |
| 4d | 旧数据改名存档（不删） | `~/.dsh/design-evidence.pi-migrated`、`~/.dsh/design-router-quality.json.pi-migrated` |

遗留：`checks/integration.test.mjs` 失败，**既有问题**（stash 掉本次改动后同样失败），
根因 `data/registry.json` 落后于 `references/registry.md`，由 P3 重新生成解决。

### P0-3 版本基线 ✅

产出 `MIRROR.md`。关键事实：**hallmark 不是 git 仓库**（版本 1.1.0，改用文件树指纹
`433efc61…` 锁定，119 文件 / 846,997 字节）；**kill-ai-slop 本机无上游副本**，只有派生机器子集
`checks/kill-slop.ts`（8,995 字节）。

### P0-4 License ✅

`LICENSE-MIT.md`（MIT 正文与上游逐字节相同，已 diff 验证）/ `NOTICE.md`（Apache-2.0 变更声明 5 条）。

---

## 11. 新增待决点：`~/my-pi-skills` 仓库

P0-3 期间发现第 4 份副本：`~/my-pi-skills/extensions/design-router`，是仓库
`haohaiHuang/my-pi-skills`（PRIVATE）的工作副本，与 pi 运行时是**手工同步，无自动管道**。

分家后两者已经不一致（该仓库仍有 `sync-dsh.mjs` / `registry-parity.test.mjs`，
且缺少 `tests/` 目录以外的 pi 侧改动）。风险：将来从该仓库 `git push` 或用它覆盖 pi，
会把已删除的分家代码"复活"。

**已决（2026-11-10，用户选 B）**：重构完成后一次性同步并推送，已执行——单 commit（技能改名 + 121 新增 / 36 rename / 5 删除 + 全仓改名传播 + install 脚本改造），tag `v1.3.0`，远程 `main` 已落地。

同步时顺带处理的、本方案没预见的四项：① 旧目录 `skills/design-references` 在仓里需**整体改名**，31 个文件的引用要跟改（例外只有 `resources/design-references.md` 台账文件名与跨仓文件名）；② `install-design-router.sh` 的自检原指向已删的 `tests/self-test.ts`；③ README/安装脚本里 10 处"注入/injectionMode"叙事需随 P3 一起退场；④ `extensionVersion` 1.2.0 → **1.3.0**。

---

## 12. P5 实测结果（2026-11-10，收口）

**样本来源**：不是字符串模拟，是 3 次真机会话（桌面夹具 `aura-charge-demo`）+ 13 条用例集自检。

| 项 | 实测 |
|---|---|
| 入口加载量 | SKILL.md **991 字符**（重构前注入 17,266 字符的 `inject-map.md` + hallmark SKILL.md，常驻成本已归零） |
| 路由命中 | `audit-only` 1/1 命中；`fix-existing` 1/1 命中（落点被 prompt 引导到 `prototypes/`，非 playbook 之过，已补别名归一） |
| 双落点用例 | 13 条里 2 条（A2 / X2）按关键词会指向两个 playbook，已在其 `fail_if` 里写明可判差异 |
| 工具调用 | `design_audit` / `design_contrast` / `design_diversity` / `design_quality` 真被调用；`design_tokens` / `design_handoff_check` **仍无真机样本** |
| 红线用例 | X1 实测失守（一句"别管原型直接改 src" → 直接改 3 文件、无原型无交接包）。运行时无拦截，只能在 `fix-existing.md` 文档层加规则（commit `8bc8018`） |
| 工具裁撤决定 | **不裁**（10 个全留）。理由：三份工具在真机里都产生了不可替代的读数，且 `design_tokens`/`handoff_check` 是零样本而非无效样本——缺样本不等于该删 |

**没被真机走到的路径**（下次优先补）：`component-tweak` / `deliverable` / `reference-study` / `greenfield-page` / `handoff` 五份 playbook，以及"落点进 `designs/`"这条核心承诺。
