# design-qa-checklist — 前端交互与状态可用性自查清单

> 在产出代码或收尾验收（环节 4）前快速逐项核对，不打分，只列缺项。

## 1. 五态完整性（State Matrix）
- [ ] **Populated**：真实长短参差数据（含超长文本截断 `min-width: 0` + `ellipsis`、数字右对齐 `tabular-nums`）
- [ ] **Loading**：骨架屏或按钮加载态锁定，尺寸与真实内容匹配（避免 CLS 抖动），防重复提交
- [ ] **Empty**：说明「为什么为空」+ 1 个明确下一步动作（CTA 或重置筛选）
- [ ] **Error**：保留用户输入现场 + 明确错误原因 + 可点击重试或恢复路径
- [ ] **Disabled / Validation**：表单错误有文字说明（不单靠红框），禁用态原因可理解

## 2. 导航与键盘可达性（A11y）
- [ ] 首屏含 Skip Link，核心地标（`<main>` / `<nav>` / `<header>`）语义完整
- [ ] 所有可交互控件有 `:focus-visible` 焦点环（不被 `outline: none` 吞掉）与 `accessible name`
- [ ] 弹窗 / 抽屉支持 `Esc` 关闭，且触发元素和关闭后焦点归位合理
- [ ] 移动端（`375px`）触控目标高度/宽度合理、宽表格包裹在 `overflow-x: auto` 内，整页无横向滚动
- [ ] 移动端（`375px`）禁止 KPI/数字列使用 `text-overflow: ellipsis` 截断关键数值（数字完整展示并配 `tabular-nums`）；顶栏/工具栏短按钮与链接加 `white-space: nowrap; flex-shrink: 0` 防止折成两行

## 3. 真实感与克制（Anti-Slop）
- [ ] 无 `Lorem ipsum` / `Acme` / `User A` 等玩具占位词，无编造的虚荣增长徽章
- [ ] 无 `transition: all` 或对 `width/height/top/left` 做动画；已声明 `@media (prefers-reduced-motion: reduce)`
- [ ] 破坏性操作（删除/清空/注销）与主操作按钮在视觉位置和语义色上隔离，并有确认保护
