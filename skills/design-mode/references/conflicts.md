<!-- 本文件由 2026-11-10 的 P2 拆分从原 SKILL.md / inject-map.md 原样迁出，未改写正文。
     来源与责任见 MIRROR.md；改动请直接改这里，SKILL.md 只留入口与路由。 -->

## 选择裁决（优先级）

**用户显式指令 > 参考驱动（真实产品优先）> Hallmark 形态/气质库 > catalog 静默兜底**（仅用户 go ahead）。

- 用户指定了风格/参考 → 萃取路径，Hallmark 进 studied-DNA / custom（不用 catalog）
- 参考库没货 → 才轮到 Hallmark 组合候选（形态×气质，如 "Bento × editorial"）
- 用户完全放权 → 静默选，但要在回复开头声明选了什么的推断

## 已知冲突与自相矛盾（消解记录，防模型随机挑）

官方原文（Claude Code memory 文档）：*"if two rules contradict each other, Claude may pick one arbitrarily."* 故冲突必须显式消解，不能留给模型即兴：

| 冲突 | 消解 |
| --- | --- |
| **本文自相矛盾**：时长表写 `modal/drawer 200–500ms`，同句又写 `UI 一律 <300ms` | 已就地修正为 **`UI 通用 <300ms`；modal/drawer/overlay 例外（200–500ms）** |
| **重复条目**：hover 媒体查询在 Animation·a11y 与 A11y 各出现一次 | 保留 A11y 段一处；Animation·a11y 段加注「同 A11y 段，动效场景多 `pointer:fine`」 |
| Codex 系统提示 `Letter spacing must be 0, not negative`（硬规则） vs jakub `better-typography:54` `Large headings often look better with slightly negative letter-spacing`（软建议） | **归 ⚪ 倾向**——两边都是偏好，都不进判定，也不写进约束集 |
| Codex `You do not scale font size with viewport width` vs 通行 `clamp()` 流体排版 | 判据收窄为**裸 `font-size: Nvw`（无 clamp 包裹）才报** → 🟡 |
| hallmark 禁卡片套卡片（gate 4） vs bento 布局的合法嵌套 | **仍未接**：genre 文件里只有 `editorial.md:35` 额外重申 gate 4，**其余 3 个 genre 未表态** → 不构成豁免依据。按兜底规则默认不豁免；bento 确需嵌套时走显式 `waived: bento 结构需要` 记录 |
| 环节 0 的 8 个 Tone vs hallmark 的 4 个 genre | **已接**：映射表见 `references/genre-exemptions.md` §0 —— brutalist → `editorial` + `Brutal` theme（无 brutalist genre 文件）；luxury 无对应 genre，A/C 两段均不适用 |
| jakub 11 条 escalation trigger 只覆盖 5 条 | **已按三轴落位**：可机器判定的 2 条补为 🔴（DR-A3 accessible name、DR-A4 原生元素优先）；其余 6 条（320px 以上之外的缩放/颜色单通道/破坏性无确认/截断无全值/隐藏内容无提示/报错无恢复）判不了 → 一律 🟡，**风险已声明而非隐藏** |
| `design_audit` 的 🔵 info 与流程「任一不达标回炉」 | 已由本文件「环节 4 判定档位」消解：🔵 只记不拦 |
| craft 段「UI 禁 `ease-in`」「禁 `scale(0)` 入场」vs 退出方向的合法用法 | **已接**：`tools/lib/motion.mjs` 按 enter/exit 判方向——首帧 `scale(0)`、或落在状态选择器（`.open`/`:hover`/`[data-state=open]`）
