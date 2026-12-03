---
name: design-mode
description: 设计任务入口（手动）。选一个 playbook 再执行：审计/修既有/组件微调/交付物/参考萃取/从零/交付核对。触发词：设计、UI、排版、配色、海报、PPT、落地页、这页面很丑/很怪/不协调、看这网站的风格、截图迭代。
disable-model-invocation: true
---

# design-mode

**只做一件事：把情境映射到一个 playbook。** 选定后按它的步骤走，不要回头把整条流水线重跑一遍。

| 情境信号 | playbook |
|---|---|
| 已有产物，要审计 /「很丑·很怪·不协调」 | `playbooks/audit-only.md` |
| 已有产物，按明确意见改（出原型，不落码） | `playbooks/fix-existing.md` |
| 单按钮 / 单卡片 / 改个色（出原型） | `playbooks/component-tweak.md` |
| 要交付：海报·PPT·杂志·落地页·文档 | `playbooks/deliverable.md` |
| 只萃取某站或截图的风格 | `playbooks/reference-study.md` |
| 从零做一页 / 一个界面 | `playbooks/greenfield-page.md` |
| 要转开发，核交付一致性 | `playbooks/handoff.md` |
| 只查资源、不做设计 | 直接调检索能力，不进 playbook |

**三条铁律**

1. 产物已存在 → 停在它所在的环节；禁从 0 重跑。
2. 禁凭记忆选风格；候选带来源，验证不了的标「未验证」。
3. 只读 playbook 列出的文件，未列的等它出现再读（每环节 ≤3 个）。

明细 `references/stages.md`；操作 `references/workflow.md`；不变量 `references/invariants.md`
（铁律 12 不写生产代码 · 13 单轮止损 · 14 禁自评分）。`assets/tokens/<bucket>.css` 经桶契约取，
能力名与退化路径见 `references/tools.md`。
