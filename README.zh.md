# Design-mode

[English](./README.md) | **中文**

一个设计技能，加一套支撑它的确定性工具。跑在 pi 上，但技能正文与平台无关。

不是「让 AI 帮你画页面」。它的定位窄得多：**判清楚你这次属于哪种设计动作，然后只走那一条**，产物落在 `designs/` 下，**你项目里的源码一个字不动**。

## 它守的四条

1. **不返工。** 产物已经存在，就从产物现在所在的位置接着走，不从第零步重来。
2. **不凭记忆选风格。** 候选风格都带来源；查不到的会被明确标成「未验证」，而不是当成事实写下来。
3. **不写你项目的源码。** 原型放在 `designs/<slug>/`，项目目录只读。真要落码是单独一步，由开发来做（或者你明确要求，走 `handoff`）。
4. **不无限返工。** 同一份产物的「检查 → 改」最多 2 轮。第 3 轮之前它必须停下来告诉你为什么还没收敛，由你决定继续还是接受现状。

还有一条它不做：**不给自己打分。** 曾经有一套「六轴自评、低于 3 分回炉」，已经删了——分数没有客观锚点，模型会为了让结论好看而往高分打，那个阈值等于不存在。现在检查只输出「哪里有问题、依据哪条」。

## 七条路

```mermaid
flowchart TD
    U["这页很丑 · 改成蓝色 · 做个海报 · 看看这个网站 · 交付给前端"] --> R{"哪条路？"}
    R --> P1["audit-only<br/>只看不改"]
    R --> P2["fix-existing<br/>按你说的改，改在副本上"]
    R --> P3["component-tweak<br/>只动一个按钮/一张卡片"]
    R --> P4["deliverable<br/>海报 · PPT · 落地页 · 文档排版"]
    R --> P5["reference-study<br/>只学长相，不产出"]
    R --> P6["greenfield-page<br/>从零做（真实使用里很少）"]
    R --> P7["handoff<br/>转开发前核对文书与原型"]
    P1 --> O1["带 gate 编号的问题清单<br/>一个文件都不动"]
    P2 --> O2["designs/&lt;slug&gt;/"]
    P3 --> O2
    P4 --> O2
    P5 --> O3["designs/studies/&lt;slug&gt;-dna.md"]
    P6 --> O2
    P7 --> O4["designs/DECISION.md"]
```

| 你说 | 走的路 | 它做什么 | 文件落在哪 |
| --- | --- | --- | --- |
| 「这页很丑 / 很怪 / 不协调」「帮我检查下设计」 | `audit-only` | 跑机器扫描 + 按方向锁判断，出一条条带依据的问题。**不建目录、不落文件、不改代码** | 不落文件，报告在回复里 |
| 「标题小一点」「这里太挤」「按这个方向调整」 | `fix-existing` | 先取现网证据（截图 / 现有 token），再判这页现在属于哪种版式，然后把受影响的屏复刻到 `designs/<slug>/` 里改 | `designs/<slug>/` |
| 「这个按钮圆角改一下」 | `component-tweak` | 同上，但影响面 1–2 处。优先用项目已有的 class / variant，不新建 | `designs/<slug>/` |
| 「做个海报 / PPT / 落地页」 | `deliverable` | 从零交付一件成品，走完整流程 | `designs/<slug>/` |
| 「看看这个网站，为什么好看」 | `reference-study` | 抽出字体、色值、间距、结构。**不产出页面** | `designs/studies/<slug>-dna.md` |
| 「从零做一页」 | `greenfield-page` | 最长的一条路，先调研再动手。真实使用里出现得很少，是兜底不是默认 | `designs/<slug>/` |
| 「交付 / 转开发 / 给前端」 | `handoff` | 核对文书里写的数字与你做出来的东西对不对得上，写交接包 | `designs/DECISION.md` |
| 「只查资源，不做设计」 | 不进 playbook | 直接调检索能力 | — |

**改既有页面时，第一步是看渲染结果，不是读代码。** 先拿截图或现有主题文件——读代码会先形成「我以为它长这样」的判断，再去看截图就只挑符合预期的部分看。拿不到就标注「未核对现网」，结论降级为通用建议。

第二步才判断这页现在属于哪种版式。**如果用户要的改动其实是要换版式，那属于重做一页**——它会明说并交回「从零」那条路，而不是在这一条里偷偷把页面重排了。

## 工具

10 个确定性工具。**技能本身不依赖它们**——正文只写「这里需要什么判断、判据是什么、拿不到能力时怎么降级」，不写具体工具名。某个能力缺席时，它会说「未机器校验」，而不是假装做过。

| 工具 | 作用 |
| --- | --- |
| `design_research <branch> <query>` | 带退化链的调研（本地台账 → refero 网站 → web 搜索），让候选带着来源，而不是凭印象 |
| `design_route <需求特征>` | 几个词描述产品 → 该看哪几个风格桶，每个桶里有没有真材料 |
| `design_lookup <branch> <stage>` | 问资源清单：这种场合（调研 / 约束 / 生产 / 校验）该用哪个资源，附兜底与来源 |
| `design_tokens <bucket>` \| `--domain` | 取某个风格桶的 token 片段（≤120 行）；`--domain` 输出封闭值域（字号/圆角/时长/曲线）JSON |
| `design_diversity <c1> <c2> <c3>` | 给你看三个候选之前先验一遍：它们真的不一样吗，免得三选一其实在选同一份 |
| `design_quality report\|query` | 记下某个参考源到底能不能用（提取成功 / 未验证 / 回炉过 / 打不开） |
| `design_audit <target>` | 主扫描器：能机器判的 gate + 排版工艺规则 + AI 味模式 + 资产问题 + 继承链对比度 + hero 文案长度（gate 56，超 25 词提示首屏字号撑不起来）→ 带 gate 编号的问题清单。只读 |
| `design_contrast <target>` | 算对比度（WCAG + APCA），包括继承背景的文字和写成 CSS 变量的颜色 |
| `design_handoff_check <designs 目录>` | 交给开发前：核对文书里写的数字与你做出来的原型对不对得上。`design_audit` 看不见这一层，它只读 CSS |
| `hallmark_study_fetch <url>` | 抓一个页面 → 初筛 DNA（字体 / 色值 / 间距 / 结构）。是快看一眼，不是完整研究 |

**CLI 自检（不需要运行时）**：`node tools/check.mjs <文件|目录>` —— 把产物里所有值域越界（字号 / 圆角 / 时长与曲线）分三类列出，逐条 `文件:行号 → 当前值`；有越界即退出码 1。

## 风格桶

4 个：`minimal`（极简现代）/ `editorial`（编辑杂志）/ `darktech`（暗色科技）/ `warmpaper`（暖纸人文），外加 `dataviz` 作为**附加配色层**（不算桶，不占桶位）。

桶只声明「挑哪个」（`--pick-*`），实际值由封闭值域推导：

- **字号**：UI 区 9.5–16（步长 0.5）；展示区 `16 × 1.25^k` 或 `16 × 1.333^k`
- **圆角**：只有 `none / 2 / 4 / 6 / 8 / 12 / full`
- **时长**：只有 `120 / 200 / 320`
- **曲线**：只有 3 条

出域直接抛错，没有「差不多能用」的降级。这样做是因为以前 8 份手写 CSS 漂过——字号阶梯比值从 1.17 到 1.78、七种动效曲线、圆角散成 1/3/5/7px。

## 它做不到什么

**你要是铁了心跳过原型直接改源码，它拦不住。** 如果你说「别管原型了，直接改源码」，它应该先把代价讲清楚再走 `handoff`——但运行时没有任何东西强制这件事（实测过：一句话就让它直接改了 3 个源码文件）。把第 3 条当承诺看，别当护栏。

**机器只覆盖能文本判定的部分。** 视觉意图、语境适配这类判不了，留给模型判，且这类判断一律不进 🔴 档。

## 安装

```bash
./install-design-router.sh              # 装到 pi
./install-design-router.sh --all-platforms   # 技能分发到全部已登记平台
./install-design-router.sh --with-hallmark   # 同时装第三方 hallmark（默认只检测提示）
```

装完在 pi 内 `/reload` 或重启。技能真身落在 `~/.agents/skills/design-mode`，`~/.pi/agent/skills/design-mode` 是指向它的软链。

**升级**：本仓库是唯一源。改完在仓库根跑 `./install-design-router.sh` 同步到 `~/.pi/agent/` 与 `~/.agents/skills/`——不要直接改 `~/.agents/skills/design-mode`，它是副本，下次 install 会被覆盖。

## 结构

```
skills/design-mode/        SKILL.md（入口，≤1000 字符）+ playbooks/（7 份）+ references/ + assets/tokens/
tools/                     10 个确定性工具（lib/ 下是各检查器模块）
extensions/design-router/  pi extension 薄壳 + checks/（测试与 fixtures）+ scripts/（渲染、证据、registry 生成）
agents/                    design-critic（独立评审子代理）
docs/                      ARCHIVE / HANDOFF / PLAN / SPEC / BACKLOG / CHANGELOG
resources/                 设计资源台账（运行位置 ~/resources/，见其 README）
```

## 验证

```bash
node extensions/design-router/checks/run-tests.mjs   # 25 个文件 · 938 断言
```

改了技能树任何文件后要重跑 `node extensions/design-router/scripts/build-registry.mjs`，否则集成测试会红（`manifest.json` 的 `designReferencesHash` 是整棵树的指纹）。

## 许可

技能内抄录了第三方内容，各自的许可与出处见 `skills/design-mode/LICENSE-MIT.md`、`NOTICE.md`、`MIRROR.md`。
