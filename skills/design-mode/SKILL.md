---
name: design-mode
description: 前端产品设计与 UI 工作流（3.2）。覆盖 Vibe Coding 源码新建与改版（内置 6 套产品骨架 + 栈适配 + 门禁）、审计、评审原型与交付核对。触发词：设计、UI、前端、工作台、仪表盘、排版、配色、落地页、这页面很丑/很怪。
---

# design-mode

**判情境，选唯一 playbook 再动手。**

| 情境 | playbook |
|---|---|
| 做/改前端产品或 HTML/App（新建与视觉/组件改版，落 `src/`） | `playbooks/vibe-product.md` |
| 已有产物，只审计 /「很丑·很怪·不协调」 | `playbooks/audit-only.md` |
| 明确不动源码只出评审原型，或无前端工程改既有页（落 `designs/`） | `playbooks/fix-existing.md` |
| 不动源码的单按钮/单卡片/改色原型（落 `designs/`） | `playbooks/component-tweak.md` |
| 一次性媒介：海报·PPT·杂志 | `playbooks/deliverable.md` |
| 只萃取某站或截图的风格 | `playbooks/reference-study.md` |
| 从零做独立静态原型（无源码兜底） | `playbooks/greenfield-page.md` |
| 转开发前核交付一致性 | `playbooks/handoff.md` |
| 只查资源/套件 | 直接调检索能力 |

**三条铁律**

1. 做/改产品优先 `assets/kits/` 6 套件 + `assets/tokens/` 桶契约；已有产物从当前环节接续，禁重跑。
2. 禁凭记忆编风格与数值；字号/圆角/时长/曲线须落封闭值域。
3. 只读 playbook 列出的文件（每环节≤3个）；工具见 `references/tools.md`，不变量 `references/invariants.md`（12 二元边界 · 13 自修≤2轮 · 14 禁自评分）。
