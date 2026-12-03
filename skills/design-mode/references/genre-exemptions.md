# 环节 4 · genre 豁免 / 加禁表

**只在环节 4 读**（不进常驻注入，避免占加载预算）。

**用途**：环节 4 判定前查本表，避免①把 genre 明确允许的做法当 slop 回炉（假回炉）②漏掉 58 gates 未覆盖、但该 genre 自带禁止的项（假通过）。

**来源**：`~/.pi/agent/skills/hallmark/references/genres/*.md` 的 *What this genre allows / disallows* 段 + `slop-test.md` 的 7 条 `Genre note:`。**只做投影，不新增规则。**

**三段输出**（嵌进环节 4 报告）：

| 段 | 内容 |
| --- | --- |
| `must fix` | finding 未被本表豁免 |
| `waived by <genre>` | 命中「A · 放开表」→ 不判不达标，**但必须写进报告**——豁免 ≠ 没发生，报告里必须看得见豁免了什么 |
| `genre ban` | 命中「C · 加禁表」→ 58 gates 没覆盖，但该 genre 明确禁止 → 🟡 |

**兜底：genre 未定 / 表内查无此 gate → 默认不豁免（安全方向）**，报告标 `no genre rule`。

---

## 0 · Tone → genre 映射（先补这个，否则表读不出）

环节 0 的 Tone 值有 8 个，hallmark genre 只有 4 个。对应关系：

| 环节 0 Tone | hallmark genre | 备注 |
| --- | --- | --- |
| editorial | `editorial` | |
| brutalist | `editorial` + `Brutal` theme | **无 brutalist genre 文件** |
| soft | `playful` | |
| playful | `playful` | |
| utilitarian | `modern-minimal` | |
| technical | `modern-minimal`（Cobalt theme） | |
| austere | `modern-minimal` | |
| luxury | ⚠️ 无 genre 文件 | 最接近 `atmospheric` · `Lumen` theme；**本表的 A/C 两段均不适用** |

无 genre 信号时默认 = `editorial`（`editorial.md:5`「It is the silent default」）。

---

## A · 放开表（命中即 `waived by <genre>`）

| gate | 内容 | 放开方 | 边界（原文） |
| --- | --- | --- | --- |
| 2 | 渐变 | atmospheric，**仅背景** | `slop-test.md:31`「atmospheric allows radial gradients on background only — never on text or pill buttons」 |
| 6 | 居中 hero | atmospheric · playful | `slop-test.md:35`「allow a centred hero when the canvas itself is the design」；editorial/atelier 只许 centred-**narrow** 且 eyebrow 或 CTA 必须离轴 |
| 7 | 纯 `#000` / `#fff` 底色 | modern-minimal，**仅 `#fff` paper** | `slop-test.md:36` |
| 12 | 弹跳 / overshoot 缓动 | playful · **仅 `Hum` theme** | `playful.md:32-39`「**Hum is the documented exception** — spring overshoot (`cubic-bezier(0.34, 1.56, 0.64, 1)`) is canonical on the primary CTA and character moment (**one each per page**)」；modern-minimal 反向收紧（`modern-minimal.md:35`） |
| 21 | Specimen 宏结构 | editorial，**仅此一家且须 brief 明确要** | `slop-test.md:59`「atmospheric, modern-minimal, and playful **never** default to Specimen」 |
| 22 | 零彩度中性色 | modern-minimal | `slop-test.md:63` |
| 23 | accent 覆盖率 > 5% | atmospheric，上限 ~20% | `slop-test.md:64` |
| 29 | 抽象背景 >1 accent / >5% footprint / 动画 mesh | atmospheric：≤2 warm radial bloom，~20–30% footprint，fixed-attached，**无动画** | `slop-test.md:75` |

**非 gate 的放开项**（58 gates 没对应条目，但该 genre 明确允许 → 环节 4 不得据此报 slop）：

| genre | 允许 | 来源 |
| --- | --- | --- |
| atmospheric | 药丸形 CTA + accent 填充 · hover 暖色 glow 阴影 · display 可到 6rem | `atmospheric.md:24` |
| editorial | hairline / fleuron / drop cap / 双线 · 长文 italic 正文 · 不对称栏比（2:5、3:7）· 手搓 SVG 插画与纯 CSS art · 编号 display 标签与边缘对齐标题 · 单 accent 的 `<mark>` 高亮 | `editorial.md:26` |
| modern-minimal | 药丸 CTA（填充+描边）· 两栏 hero（标题左、段落右）· 8px 圆角细边框卡片 · 大号紧排 display `clamp(2.5rem, 5vw + 0.5rem, 4.75rem)` | `modern-minimal.md:26` |
| playful | 柔和投影 `0 8px 24px -10px <accent 低彩度>` · 卡片 12px / 输入 8px / 药丸 999px · hover 上移 `translateY(-2px)` · 交替分段的淡色底 · 低彩度 accent（≤0.16，Hum 例外） | `playful.md:24` |

---

## B · 全局不可豁免（4/4 genre 都明确保留，不进 A 表任何一格）

| 项 | 依据 |
| --- | --- |
| **渐变文字** | `slop-test.md:31`「**No genre allows gradient text.**」（atmospheric / modern-minimal / playful 三处各自重申「Stays banned」） |
| **glassmorphism** | `playful.md:38`「banned **across all genres**」；`editorial.md:35`「never」；`atmospheric.md:32`「banned」；`modern-minimal.md:35`「banned」 |
| **标题斜体** | `atmospheric.md:32`「banned **globally** (a top AI tell)」（另见 gate 38a） |
| **emoji 当视觉装饰** | `playful.md:32`「never as visual ornament replacing iconography」——**连 playful 都禁** |

---

## C · 加禁表（58 gates 未覆盖，但该 genre 明确禁止 → 🟡）

| genre | 加禁 | 来源 |
| --- | --- | --- |
| editorial | gate 3 三列等宽图标栅格 · gate 4 卡片套卡片 · gate 6 居中 hero · gate 7 纯黑/纯白 · 药丸按钮 + 渐变填充 | `editorial.md:35` |
| modern-minimal | 斜体衬线正文 · 全 hairline ·不对称 prose 栏 · drop cap / fleuron / ornament · 弹跳缓动（gate 12 严格）· Ft3 footer 满饱和（gate 43） | `modern-minimal.md:35`、`:58` |
| atmospheric | 亮纸美学（默认暗底）· hairline · 多 accent hue · 玻璃拟态 | `atmospheric.md:32` |
| playful | 高饱和消费级粉紫（**Hum 例外**）· Comic Sans 类「我们很欢脱」字体 · 弹跳缓动（**Hum 例外**） | `playful.md:32` |

---

## D · 未覆盖

| 项 | 状态 |
| --- | --- |
| **brutalist** | 无 genre 文件。走 `editorial` + `Brutal` theme：A 表按 editorial 读，**C 表不适用**（Brutal theme 本身即破格） |
| **luxury** | 无 genre 文件（环节 0 的 Tone 值，非 hallmark genre）→ A/C 两段均不适用，标 `no genre rule` |
| 其他 Tone | 按 §0 映射；映射不到的走 `editorial` 兜底并在报告声明 |

---

## 回写规则

若某项目实际做法与表冲突、且判定为「表过时」（如 hallmark 后续加了 genre 文件），**改本表 + 改 `slop-test.md` 的 `Genre note:` 源**，不要只改本表——两处都是副本，只改一处必然漂移。
