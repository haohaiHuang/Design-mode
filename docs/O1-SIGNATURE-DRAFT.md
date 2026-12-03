# O-1 签名草稿 · minimal / darktech

> 状态：**草稿，已落地（决策记录）**。本文只覆盖 minimal/darktech 两桶；T2b 已把 8 桶的权威版本固化到 `skills/design-mode/assets/signature.json`（CSS 是真值，签名表由 `checks/design-tokens.test.mjs` 逐条核对）。改签名去改那两份，不要改本文。
> 交付范围：两桶 × 四要素（字体对 / 色派 / 留白档 / 标志手法）+ 33 变量的逐值来源。
> 自检：两份草稿在 `checks/tokens.ts` 下过 TOK-1..7，**0 error / 0 warn**（见 §5）。

---

## 1. 来源短标签 → registry 资源

表里的 `source:` 一律写 **registry slug**（`data/registry.json` 可直接查到）。短标签只是行内简写。

| 短标签 | 实际文件 | registry slug | 性质 |
| --- | --- | --- | --- |
| `cobalt.md#N` | `~/.pi/agent/skills/hallmark/references/themes/cobalt.md` 第 N 条 | `hallmark-genre-bans` | 规则族直引 |
| `minimal-genre` | 同目录 `genres/modern-minimal.md` | `hallmark-genre-bans` | 规则族直引 |
| `hal.root.*` | `~/.pi/agent/skills/hallmark/site/css/tokens.css` 的 `:root` 通用尺度 | `hallmark-genre-bans` | 同族转译 |
| `cobalt.tok.*` | 同上 `[data-theme="cobalt"]` 块 | `hallmark-genre-bans` | 同族转译 |
| `linear.*` | `~/Desktop/Design/.design_library/linear/colors_and_type.css` | `linear-dark` | 本地萃取直引 |
| `ghostty` | registry 描述（终端 mono 事实） | `ghostty` | 直引（**⚠️ 资源本身标"未验证"**） |
| `source-han` | 思源黑体（OFL，CJK 回退） | `source-han` | 直引 |
| `推导` | 按 SPEC §6.1 的硬规则推导（4pt 基准 / 6 级递增） | —（无 registry 依据） | **需你确认** |

⚠️ 两个诚实的边界：
- `hallmark-genre-bans` 的官方 source 指向 `references/genres/*.md`；cobalt 主题的 **精确 oklch 值**在 `site/css/tokens.css`。所以色派/留白档标"同族转译"，不是逐字直引。
- `ghostty` 在 registry 里自带"⚠️ SPA 抓取失败，属性级借用，未验证"。本轮**没有**让任何数值依赖它，只在 darktech 的 mono 习惯上作为旁证。

---

## 2. 四要素草稿表

### 2.1 minimal

| 要素 | 草稿值 | source: | 强度 |
| --- | --- | --- | --- |
| **字体对** | Display `"Space Grotesk"` 500/600，字距 `-0.03em`；Body `"Inter"` 400/500；Label/Mono `"JetBrains Mono"` 大写 `0.06em`。全部附 CJK 回退 `"Source Han Sans SC"` | `hallmark-genre-bans`, `google-fonts`, `source-han` | 直引 |
| **色派** | 冷白纸 `#F8FAFD`（非 `#fff`）+ 冷炭字 `#192029`（非 `#000`）+ 一处电光蓝 `#006FE6`，面积 ≤5%，只做信号 | `hallmark-genre-bans`, `refero-design` | 同族转译 |
| **留白档** | **L 档（松）**：section-gap `7rem` / 页边距 gutter `48px` / 版心 `1216px` | `hallmark-genre-bans` | 转译 |
| **标志手法** | **发丝线分界 + 亮底上的深 graphite 代码卡作 hero**（`light→dark→light` 节奏）；无盒卡片、无装饰阴影、6px 技术圆角 | `hallmark-genre-bans` | 直引 |

### 2.2 darktech

| 要素 | 草稿值 | source: | 强度 |
| --- | --- | --- | --- |
| **字体对** | Display `"Inter"` 510/600，字距 `-0.022em`（单族靠字重/字距分层）；Body `"Inter"` 400；Mono `"JetBrains Mono"`, `"Fira Code"`。全部附 CJK 回退 `"Source Han Sans SC"` | `linear-dark`, `google-fonts`, `source-han` | 直引 |
| **色派** | 近黑 `#0A0A0B` + 三阶表面 `#141414` → `#1A1A1B` + 单色薰衣草蓝 `#5E6AD2`（焦点/链接/选中），**无第二个彩色** | `linear-dark` | 直引 |
| **留白档** | **M 档（中偏紧）**：section-gap `4.5rem` / gutter `46px` / 版心 `1200px` / 正文行长 `72ch` | `linear-dark` | 直引（行长除外） |
| **标志手法** | **三阶表面阶梯叠加 + 1px 发丝描边，深度靠面色不靠阴影**；蓝只做焦点，不做渐变/光晕 | `linear-dark` | 转译 |

### 2.3 两桶差异核验（对应 PLAN T2「桶间不撞车」）

| 轴 | minimal | darktech | 判定 |
| --- | --- | --- | --- |
| `--bg` | `#F8FAFD` | `#0A0A0B` | ✅ 不同 |
| `--font-display` | Space Grotesk | Inter | ✅ 不同 |
| 标志手法 | 代码卡反差 | 表面阶梯 | ✅ 不同 |
| 色相 | accent 210（蓝） | accent 234（蓝紫） | ✅ 分得开 |

---

## 3. 33 个变量的逐值来源

单位统一用 **hex**（不用 oklch）：`checks/contrast.ts` 的 oklch 解析缺 gamma 编码，走 hex 才能让对比度校验可信（见 §6.2）。括号里是源文件原值。

### 3.1 minimal

| 变量 | 值 | 来源 |
| --- | --- | --- |
| `--bg` | `#F8FAFD` | `cobalt.tok.--color-paper` (oklch 98.5% 0.004 250) |
| `--surface` | `#F1F4F7` | `cobalt.tok.--color-paper-2` (96.5% 0.005 252) |
| `--surface-2` | `#E8EBEF` | `cobalt.tok.--color-paper-3` (94% 0.006 254) |
| `--border` | `#DEE2E7` | `cobalt.tok.--color-rule` (91% 0.008 255) |
| `--fg` | `#192029` | `cobalt.tok.--color-ink` (24% 0.020 258) |
| `--muted` | `#6D7279` | `cobalt.tok.--color-muted` **源 56% → 调至 55%**：4.45 差 0.05 不达 4.5 |
| `--accent` | `#006FE6` | `cobalt.tok.--color-accent` **源 58% → 调至 56%**：按钮白字 4.24 不达 4.5 |
| `--accent-fg` | `#FAFCFE` | `cobalt.tok.--color-accent-ink` (99% 0.004 256) |
| `--font-display` | `"Space Grotesk", "Source Han Sans SC", ui-sans-serif, sans-serif` | `cobalt.tok.--font-display` + `source-han` |
| `--font-body` | `"Inter", "Source Han Sans SC", ui-sans-serif, sans-serif` | `cobalt.tok.--font-body` + `source-han` |
| `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` | `cobalt.tok.--font-label` |
| `--step-1..6` | `12 / 14 / 16 / 22 / 28 / 72` px | `hal.root.--text-xs/sm/base/lg/xl` + `cobalt.tok.--text-display` 上限 4.5rem |
| `--space-1..8` | `4 / 8 / 12 / 16 / 24 / 40 / 64 / 104` px | `hal.root.--space-2xs/xs/sm/md/lg/xl/2xl/3xl`（4pt 基准） |
| `--radius-sm/md/lg` | `6 / 8 / 10` px | `cobalt.md#6`：6px 控件、10px 代码卡；md=8 为**推导** |
| `--shadow-1` | `0 1px 2px rgba(24,32,41,0.06)` | `cobalt.md#2`「唯一的 barely-there 抬升」 |
| `--shadow-2` | `none` | 同上：不发散阴影 |
| `--dur-fast` / `--dur-base` | `120ms` / `220ms` | `hal.root.--dur-micro` / `--dur-short` |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | `hal.root.--ease-out`（与 cobalt reveal 同曲线） |

### 3.2 darktech

| 变量 | 值 | 来源 |
| --- | --- | --- |
| `--bg` | `#0A0A0B` | `linear.--bg-canvas` |
| `--surface` | `#141414` | `linear.--bg-surface` |
| `--surface-2` | `#1A1A1B` | `linear.--bg-surface-hover` |
| `--border` | `rgba(255, 255, 255, 0.12)` | `linear.--border-default` |
| `--fg` | `#EDEDEF` | `linear.--text-primary` |
| `--muted` | `#8A8A8E` | `linear.--text-secondary` |
| `--accent` | `#5E6AD2` | `linear.--accent-blue` |
| `--accent-fg` | `#FFFFFF` | `linear.--text-on-accent` |
| `--font-display` | `"Inter", "Source Han Sans SC", ui-sans-serif, sans-serif` | `linear.--font-sans` + `source-han` |
| `--font-body` | 同上 | 同上（单族 + mono 点缀，是 Linear 真实做法） |
| `--font-mono` | `"JetBrains Mono", "Fira Code", ui-monospace, monospace` | `linear.--font-mono` |
| `--step-1..6` | `13 / 14 / 16 / 20 / 32 / 64` px | `linear.--text-caption/small/body/h2/h1/display`（全直引） |
| `--space-1..8` | `4 / 8 / 12 / 16 / 24 / 32 / 48 / 64` px | `linear` 4/8/24/64 直引；12/16/32/48 按 4pt 基准**推导** |
| `--radius-sm/md/lg` | `6 / 8 / 12` px | `linear.--radius-sm/md/lg` |
| `--shadow-1` | `0 1px 2px rgba(0, 0, 0, 0.3)` | `linear.--shadow-sm` |
| `--shadow-2` | `0 4px 12px rgba(0, 0, 0, 0.4)` | `linear.--shadow-md` |
| `--dur-fast` / `--dur-base` | `100ms` / `150ms` | `linear.--duration-fast/normal` |
| `--ease-out` | `ease` | `linear.--ease-default`（⚠️ 与变量名语义不完全对应，见 §4-Q4） |

---

## 3.3 留白档的落地变量（契约 33 个之外）

「留白档」的三个数值不在必填集里，建议每桶额外声明 4 个变量（SPEC §6.1 只规定"至少 33 个"，多写不违规）：

```css
--section-gap: 7rem;      /* minimal · L 档 */
--page-gutter: 48px;
--page-max: 1216px;
--measure: 68ch;
```

darktech 对应 `4.5rem` / `46px` / `1200px` / `72ch`。这样「留白档」才有可执行落点，否则它只是一句形容词。

---

## 4. 需要你拍板的 5 个点

| # | 问题 | 选项 | 我的建议 |
| --- | --- | --- | --- |
| **Q1** | darktech 的「配对」不成立：Linear 真实做法是 Inter 单族 + mono 点缀，不是 display×body 双族 | A 忠实 Linear（单族）／B 换一个 display 族（如 Sora / Geist）做真配对 | **A**：桶的定义是"高端极简暗色"，单族是其身份；配对感靠字重 510→400 与 `-0.022em` 拉开 |
| **Q2** | minimal 的 accent 从 `#0076ED` 略调深到 `#006FE6`，muted 从 `#6F757C` 调深到 `#6D7279`——为过 4.5:1 牺牲了 2 个百分点的源色准 | A 接受微调／B 保源值，改用"按钮文字 ≥18.66px 或 600 字重"规避 | **A**：2/100 的亮度差肉眼不可辨，换来全站可读性 |
| **Q3** | 留白档目前只定义了 L（minimal）与 M（darktech），另外两档（S / XL）还没定，但契约要 8 桶 | 现在就定 4 档口径／等到 T2 写到 editorial 桶再定 | **现在定 4 档**：S=3.5rem·24px·76ch，M=4.5rem·46px·72ch，L=7rem·48px·68ch，XL=9rem·64px·60ch |
| **Q4** | darktech 的 `--ease-out: ease` 与变量名语义冲突（`ease` 不是 ease-out 曲线） | A 保留 `ease`（忠实 Linear）／B 换成 `cubic-bezier(0.25, 1, 0.5, 1)` 统一曲线族 | **B**：契约变量名是跨桶通用语义，值应统一族；只在 `signature` 里注明"Linear 原值为 ease" |
| **Q5** | 标志手法是"一句话"还是"一句话 + 可检测特征"？T2 要断言"8 个互不相同"，没有可检测特征就只能人看 | A 只写一句话／B 一句话 + 一条机器特征（如「accent 面积 ≤5%」） | **B**：每条手法配 1 条可测特征，否则"互不相同"无法自动化 |

---

## 5. 自检结果

用 `checks/tokens.ts` 对两份草稿跑 `validateTokenContract`（`registryNames` 传 slug 列表）：

```
minimal.css   0 finding   ✅ TOK-1..7 无 error / 无 warn
darktech.css  0 finding   ✅ TOK-1..7 无 error / 无 warn
```

对比度（`checks/contrast.ts` 的 `wcagContrast`，hex 路径）：

| 桶 | fg/bg | muted/bg | accent/bg | accent-fg/accent |
| --- | --- | --- | --- | --- |
| 阈值 | ≥7 | ≥4.5 | ≥3 | ≥4.5（PLAN 未要求，按常识加） |
| minimal | 15.69 ✅ | 4.63 ✅ | 4.55 ✅ | 4.62 ✅ |
| darktech | 16.93 ✅ | 5.75 ✅ | 4.21 ✅ | 4.70 ✅ |

darktech 的 accent 色相 **234°**，落在 PLAN 要求的 200–280 内；旧尺子 `R≥G>B` 会判 `#5E6AD2`（R94 G106 B210，R<G）不合格——P4 的误伤已被这组值钉住。

已知取舍：两桶的 `--border` 对 `--surface` 的对比都只有 1.1–1.6，这是"发丝线"的刻意选择（边界靠 1px 线的位置而非色差）。若将来跑 `runNonTextContrastChecks` 会报 info，需在 T2 明确豁免口径。

---

## 6. 本轮发现的问题（不修，记录）

### 6.1 `checks/contrast.ts` 的 oklch 解析缺 gamma 编码
`parseOklch` 把线性 RGB 直接 `×255` 当 sRGB 用，暗色区间偏差极大：

| 输入 | contrast.ts | 正确值 |
| --- | --- | --- |
| `oklch(24% 0.020 258)` | `#030406` | `#192029` |
| `oklch(53% 0.013 255)` | `#22262C` | `#676C73` |
| `oklch(98.5% 0.004 250)` | `#F0F4FA` | `#F8FAFD` |

后果：暗字被算近黑，对比度虚高（`muted/bg` 真实 5.06 被算成 13.77）。**放行不合格值**是最危险的方向。修法：`to255` 前补 sRGB gamma 编码，配一条断言 `oklch(53% 0.013 255) === #676C73`。本轮未改（不叠改动），建议 T2 开工前先修。

### 6.2 `--step-*` / `--space-*` 不能用 clamp
`validateTokenContract` 的 `firstNumber` 会从 `clamp(2.5rem, …)` 取到 `2.5`，与 `28px` 比较时误报"刻度不递增"。草稿因此全用纯 px。要么修 `firstNumber`（跳过 clamp/var），要么在契约里约定 step/space 只写单值。

### 6.3 `signature` 解析在 `·` 处截断
`parseTokenContract` 的 `/signature:\s*([^·*\n]+)/` 只取第一个 `·` 前的内容。SPEC §6.1 的示例自己就带 `·`，所以 `design_tokens` 输出的"签名一句"会丢后半段。建议 T2 前把字符类里的 `·` 去掉。

### 6.4 TOK-7 的 `registryNames` 必须传 **slug**
TOK-7 用子串双向包含匹配：传资源全名（含中文/标点）时 `source: linear-dark` 匹配不上。T1 只在测试里传了 `["refero-design"]`，真实 wiring 还没写。T2 接线时请传 `resources.map(r => r.slug)`，并补一条断言：`source: refero-design` + 全名列表 → **warn**（反例，证明传错会报）。

### 6.5 darktech 桶只有 2 条资源，其中 1 条带 ⚠️
`linear-dark`（可用）+ `ghostty`（registry 自标"未验证"）。所以 darktech 的四要素里有 4 处只能"转译"或"推导"：mono 习惯、留白行长、space 的 4 个非 4pt 值、标志手法的措辞。这是 registry 的真实缺口，不是本轮偷懒。若你要求每行都"直引"，得先补 darktech 资源（但不能扩 registry，只能换资源）。

---

## 7. 下一步（你确认 §4 的 Q1–Q5 后）

1. 先写 8 桶参数化测试（会红）：`TOK-1..7` 全文 + 对比度 + 桶间不撞车 + `design_tokens ≤120 行`，每条配反例。
2. 写 `minimal.css` / `darktech.css`（含 3 组件 `.ds-btn` / `.ds-card` / `.ds-field`）。
3. 逐桶补全另外 6 份，最后改文档（DOC-1..4）。
