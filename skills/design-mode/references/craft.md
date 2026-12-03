<!-- 本文件由 2026-11-10 的 P2 拆分从原 SKILL.md / inject-map.md 原样迁出，未改写正文。
     来源与责任见 MIRROR.md；改动请直接改这里，SKILL.md 只留入口与路由。 -->

## 细节级 craft 约束（interfaces.dev cheat-sheet 精选 + emilkowalski/skills 动效原则，环节 2 转译，机器子集 CS-*/EM-* 已进 audit）

> **档位前置**：本段五十余条中机器只覆盖少数，**长尾在模型侧**，因此**不能整段当硬约束**。按上节三轴分档——机器已覆盖的走 `design_audit`（🔴/🟡）；机器未覆盖的一律进下两张清单（🟡 判定清单 / ⚪ 倾向清单），**未列的默认 🟡（可豁免）**。

- **Typography**：只用 .woff2；标题 `text-wrap: balance`、描述 `pretty`；`-webkit-font-smoothing: antialiased` 写根元素一次；自然大小写存储 + `text-transform` 控制；智能标点（弯引号/em dash/省略号，禁直引号）；`font-variant-numeric: tabular-nums` 用于变化数字/表格
- **Colors**：**语义 token vs primitive**（用 `--color-text-secondary` 不用 `--blue-500`）；**禁按外观/首次用途命名 token**（`--color-accent-solid` 非 `--color-blue-button`）；**禁跨角色复用 token**；对比度按元素实际渲染背景算；渐变插值空间 `in oklab/oklch`
- **Animation · 决策**（先于代码，频率分级定生死）：100+/天（键盘触发/命令面板）禁动画，tens/天仅近不可感知，occasional 标准动画，rare/首体验才有 delight 预算；目的六词能命名才做（Feedback/Spatial consistency/State indication/Preventing jarring change/Explanation/仅 rare 允许 Delight），说不出目的就不动
- **Animation · 数值**：缓动决策序——进入/退出→ease-out、屏幕内移动/变形→ease-in-out、hover/变色→ease、常速循环→linear、默认 ease-out、**UI 禁 ease-in**；内置曲线太弱，用强曲线 `--ease-out: cubic-bezier(0.23,1,0.32,1)`、`--ease-in-out: cubic-bezier(0.77,0,0.175,1)`（不手搓，从 easing.dev/easings.co 取）；时长表——按压 100–160ms、tooltip 125–200ms、dropdown 150–250ms、modal/drawer 200–500ms、**UI 通用 <300ms（modal/drawer/overlay 例外，走 200–500ms）**
- **Animation · 物理感**：禁 scale(0) 入场（→scale(0.9–0.97)+opacity:0，现实世界没有凭空出现）；弹层 transform-origin 在触发器（modal 豁免居中）；按压 scale(0.95–0.98)+`transition: transform 160ms ease-out`；弹簧 bounce 0.1–0.3 仅 drag/playful；不对称时序——用户决策处慢、系统响应处快
- **Animation · 实现**：只动 transform/opacity（clip-path 为第 4 豁免，height 仅 accordion）；高频触发用 transition 非 keyframes（可中断重定向）；退出与进入对称（toast 从哪来从哪走）；禁 `transition: all`；Motion 用完整 transform 字符串（x/y/scale 快捷属性不硬件加速）；translate 百分比相对自身尺寸；stagger 30–80ms 不阻塞交互；图标切换 cross-fade；切主题时禁用全部过渡；`will-change` 只用于 transform/opacity/filter
- **Animation · a11y**：`prefers-reduced-motion: reduce` 给"更少更缓"而非归零（留 opacity 去位移，属 🟡 判定清单 B）；hover 动效 `@media (hover:hover) and (pointer:fine)`（与 A11y 段同一条，动效场景多 `pointer:fine` 限定）；velocity 判定滑动手势（>~0.11 即 dismiss，属 ⚪）
- **A11y**：hit-area 24px / touch 44px / desktop 40px；hover 样式包 `@media (hover: hover)`；`prefers-reduced-motion: no-preference` 正向包裹动效；`role="status"` vs `role="alert"`；状态变化禁颜色单通道；skip-to-content；`tabindex` 只用 0/-1
- **Layout**：组间距 ≥ 组内间距 2 倍；逻辑属性（margin-inline-start）；文本容器不设固定宽高
- **Writing**：按钮以动词开头；确认按钮重复后果；每流程一词（Continue/Next 二选一）；链接描述目的地（"Read docs" 非 "Click here"）；sentence case 统一；toggle 用开启状态命名（"Send read receipts"）；empty state 给下一步动作；称呼用户 "you" 非 "the user"

### craft 段判定清单（模型判，一律 🟡 —— 可 `waived`，不阻塞）

> **为什么这里没有 🔴**：三轴第①条要求「机器能判」。模型自查再准也不等于有验收，硬给 error 会造出「看起来在管、其实没人验收」的规则（Batch 2 定案）。**🔴 只由机器产出：`design_audit` 的 14 个 error gate 号，或 `design_contrast` 实测不达标的配对。**

**A · 已机器化，不再需要模型自查**（Batch 3 C5 交付，`design_audit` 直接产出）：

| 原 craft 条 | gate | 备注 |
|---|---|---|
| 只动 transform/opacity（`clip-path` 第 4 豁免，`height` 仅 accordion） | gate 14 🟡 | 已修：认得 `transition: width .3s` 简写、扫全部帧、accordion 豁免 |
| UI 禁 `ease-in` | **EM-3** 🔴 | **enter/exit 已区分**：退出方向用 ease-in 是正确写法，不报 |
| 禁 `scale(0)` 入场 | **EM-2** 🔴 | 同上：末帧 scale(0)（缩没离场）不报 |
| `will-change` 只用于 transform/opacity/filter | **EM-17** 🟡 | |
| 时长 >300ms（modal/drawer/overlay/accordion 例外；退出方向不报） | **EM-5** 🟡 | |
| hover 显现包 `@media (hover: hover)` | **DR-A5** 🟡 | 只拦改变可见性/几何的 hover；纯变色不报 |
| skip-to-content | **DR-A7** 🟡 | |
| `tabindex` 只用 0/-1 | **DR-A8** 🔴 | 正数 tabindex 无合法用法 |

**A′ · 仍归模型判（1 项）**：**hit-area 尺寸**（desktop 40 / touch 44 / 最小 24）——实际命中区 = 声明尺寸 + 2×padding，需基础样式层叠求解，静态判不准，**故意不做 gate**（半吊子 gate 比没有更糟：模型会以为已验收）。

**B · 不可机器判定、需上下文**：`prefers-reduced-motion: reduce` 是否给「更少更缓」而非归零；`role="status"` vs `role="alert"` 的选用；状态变化是否颜色单通道；对比度是否按元素实际渲染背景算（机器已覆盖 gate 40，列此备查）

**C · jakub escalation trigger 未机器化部分**（11 条里另外 6 条）：破坏性操作无确认/撤销/差异化处理；截断内容无途径取全值；内容只在滚动边缘外或藏在无可见提示的展开件里；报错不说恢复路径；200% 缩放下的裁切/重叠

### craft 段倾向清单（不进判定，仅供环节 3 生成参考 → ⚪）

频率分级定生死；目的六词能命名才做；强曲线从 easing.dev / easings.co 取（不手搓）；按压 scale(0.95–0.98)；弹簧 bounce 0.1–0.3 仅 drag/playful；不对称时序（用户决策处慢、系统响应处快）；退出与进入对称；stagger 30–80ms；图标切换 cross-fade；切主题时禁用全部过渡；velocity 判定滑动手势；`tabular-nums` 仅用于变化数字/表格；toggle 用开启状态命名；empty state 给下一步动作
