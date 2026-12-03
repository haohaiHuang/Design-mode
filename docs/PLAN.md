# PLAN — 设计资产化改造执行计划

> 配套 [SPEC.md](./SPEC.md)。**新会话交接先读 [HANDOFF.md](./HANDOFF.md)**。
> 粒度规则：一个任务 = 一个能独立验收、能单独回滚的单元。同一份产物上的多条规则不拆成多个任务——规则清单在 SPEC §6，不在这里重复。

---

## 1. 执行纪律

1. **单元内 TDD**：先写会红的断言，再实现到绿；每条规则配一条"合法写法不报"的反例。不出现"跳过不报错""catch 吞断言""`|| true`"。
2. **三条回归命令**（2026-11-04 实测基线见 §7）：
   ```bash
   node ~/my-pi-skills/extensions/design-router/checks/run-tests.mjs
   node ~/my-pi-skills/extensions/design-router/tests/self-test.ts
   node ~/.dsh/.agent-presets/my-agent/plugins/design-router/index.test.mjs
   ```
3. **文档与代码同改**，关键措辞用 `DOC-*` 断言钉住，防止下次改线时悄悄回退。
4. **一个单元结束后就交接**：更新 HANDOFF.md，然后新开会话继续。不在同一会话里连做多个单元。

---

## 2. 任务总表（6 个原始单元）

> **实时状态不在这里**：T7–T14 是在 T5 数据目标未达后派生的补课单元，状态与证据只维护在 [HANDOFF.md](./HANDOFF.md) §2（历史实测见 [ARCHIVE.md](./ARCHIVE.md)）。本表只保留单元定义与交付物，避免两处状态打架。

| ID | 单元 | 含原编号 | 交付物 | 估时 | 状态 |
| --- | --- | --- | --- | --- | --- |
| **T1 契约地基** | 双端对齐 + 契约校验器 | A0,A1 | `sync-dsh.mjs` / `registry-parity.test.mjs` / `tokens.ts` | 3.5h | ✅ 完成 |
| **T2 契约层上线** | 8 桶契约 + 签名 + 取用工具 + 文档改线 | A2,A3,A4,A5,A6 | `assets/tokens/*.css`(8) / `signature.json` / `design_tokens` / workflow+SKILL+registry 改线 | 14h | ✅ 完成（拆 T2a/T2b） |
| **T3 渲染通道** | 通道打通 + 静态可判部分 | B0,B1,B2,B3 | `cdp.mjs` / `png.mjs` / `render-static.mjs` / `CHANNEL.md` | 7.5h | 见 HANDOFF |
| **T4 渲染核对可用** | 动态规则 + CLI + 文档接线 | B4,B5,B6,B7 | `design-render.mjs` / 4 个 fixture / 1c 改线 | 8.5h | 见 HANDOFF |
| **T5 快照产出** | schema + 生成器 + 批量 | C1,C2,C3 | `evidence.mjs` / `design-evidence.mjs` / 快照目标（本机 11 条：quality≥良 可采源上限） | 7h | 见 HANDOFF |
| **T6 快照接进流程** | stale/断链 + 体积策略 + 入库 | C4,C5 | `design_lookup` 输出 evidence / gitignore 规则 | 3h | 见 HANDOFF |

**原始估时 ≈ 46h；T3–T6 均已落地**（实际用时与派生单元见 HANDOFF）。T2 与 T3 无依赖；T5/T6 依赖 T4 的 CDP 与截图。

> **目标口径（2026-11-05 T13，用户选 B）**：快照数量目标不再是 20 条，改为「现有 quality≥良 可采源上限」（本机 11 条）；扩源冻结，后续转 G4 全桶路由长期回归。quality≥良 门槛与候选「≥2 桶」口径不变。

**不做**：SPEC §3 的非目标。原 B8（把 CLI 包成 `design_render` 工具）先砍——CLI 跑顺了再谈，工具表膨胀本身就是一种上下文成本。

---

## 3. 各单元：测试先行要点

> 只列**每个单元开工时先写的那几条断言**。具体规则编号见 SPEC §6 规则表，此处不重复。

### T2 · 契约层上线（14h）

先写：8 桶参数化跑 `TOK-*` 全套 → 必然红（文件还不存在）；`design_tokens minimal` 输出 ≤120 行。

| 验收断言 | 通过标准 |
| --- | --- |
| 8 桶参数化 | 8 份 CSS 全过 TOK-1..TOK-7，0 error |
| 桶间不撞车 | 任两桶 `--bg` 与 `--font-display` 不得同时相同；8 个「标志手法」互不相同 |
| 对比度 | fg/bg ≥ 7:1、muted/bg ≥ 4.5:1、accent/bg ≥ 3:1（复用 `checks/contrast`） |
| 冷色桶反例 | darktech 的 accent 色相落在 200–280，且旧尺子 `R≥G>B` 判它不合格——证明新尺子不再误伤（钉 P4） |
| 取用预算 | `design_tokens <bucket>` ≤120 行，含签名 + 变量 + 3 组件 |
| 文档改线 | DOC-1..4：环节 2 不再「Kami 打底（所有场景常驻）」；环节 4 三查按桶生效；SKILL 数据源含 assets；registry 有 C 角色条目 |

**开工第一个动作**：出 minimal / darktech 的签名四要素草稿（字体对 / 色派 / 留白档 / 标志手法，每条带 `source:`），交用户改。这是 O-1，不能 AI 自行定。

### T3 · 渲染通道（7.5h）

先写：CDP 连通红线（launch → evaluate → 截图 → 关，断言 pid 消失）；纯色 PNG 断言 `colors===1`；嵌套注释 fixture 断言 RND-1 error。

| 验收断言 | 通过标准 |
| --- | --- |
| 通道 | 本机 CDP 通路可用；不可用则 iframe+`--dump-dom` 通道可通过，结论写进 `CHANNEL.md` |
| 静态层 | RND-1 自毁 / RND-3 断链可判；`content:"/*"`、`var(--x,#fff)` 不误报 |
| PNG | color type 2/6 都能解；坏文件抛错不返回 0 静默通过 |
| 进程卫生 | 超时 15s 必杀子进程，端口释放，无僵尸 |

### T4 · 渲染核对可用（8.5h）

先写：4 个 fixture 的期望结论（含两个反例：滚动容器内可达、`sr-only` 1px）；verdict 词表与 `design_audit` 完全一致（直接 import `verdictOf` 比字符串）。

| 验收断言 | 通过标准 |
| --- | --- |
| 临界 fixture | `clip.html`（`overflow-x:clip` 掩盖溢出）**必须**报 RND-2；`scroll-ok.html` 0 error |
| 视口 | `--viewport 375` 时每张图带 `innerWidth`；为 500 即报 RND-6 并提示换通道 |
| verdict | 只出现 `PASS / PASS-WITH-WAIVER / BLOCK`，与 `design_audit` 同词表 |
| 环境缺失 | 无浏览器 → 默认非零退出 + `SKIP: no browser (RND-0)` |
| 文档接线 | DOC-5..7：1c 首行指向 `design-render`、`ui-quickfix` 同一命令、README 有用法 |

### T5 · 快照产出（7h）

先写：META 缺 `capturedAt` → error；`humanEdited:true` 不被覆盖（mtime 断言）；重复生成幂等。

| 验收断言 | 通过标准 |
| --- | --- |
| schema | `tokens.json` 每个值带 `selector`/`source`；META 字段齐全；slug 与目录名一致 |
| 幂等 | 连跑两次内容一致，不产生第二份 |
| 显式失败 | 404 写 `status:"failed"` + 原因，不产出空 tokens；汇总 成功/失败/跳过 三数，跳过必带原因 |

### T6 · 快照接进流程（3h）

先写：`capturedAt` 距今 91 天 → `design_lookup` 输出含 `stale`；evidence 路径不存在 → 不带字段 + warn（禁止指向幽灵文件）。

| 验收断言 | 通过标准 |
| --- | --- |
| 集成 | lookup/route 输出的 evidence 路径 100% `existsSync` |
| 体积 | `assets/evidence/**` ≤ 2MB，单条 ≤ 40KB；截图目录被 gitignore |

---

## 4. 里程碑门禁

| 门禁 | 范围 | 通过标准 |
| --- | --- | --- |
| **G1 契约可用** | T1,T2 | 回归全绿 + 用 minimal 桶真做一个落地页首屏，环节 2 不再读外部规范 |
| **G2 判定可用** | T3,T4 | 用 T2 的首屏跑一遍 1c，工具结论与人工核对一致 |
| **G3 展示零成本** | T5,T6 | 环节 1 只靠快照出 3 个候选，不启动浏览器 |
| **G4 全桶路由** | T11,T12,T13,T14 | 8 桶各 ≥1 条带桶快照；5 条标准查询（数据仪表盘 / SaaS 落地页 / 海报品牌 / 文档博客 / 移动APP）的快照段覆盖 8 桶（零浏览器、只读）；T14 起由 `checks/g4.test.mjs` 每次回归复算，删一条带桶快照即红 |

每个门禁都跑一次**真实任务**，不是只看测试绿。跑不通就回单元返工，不改门禁口径。

---

## 5. 风险与回滚

| 风险 | 触发信号 | 回滚 |
| --- | --- | --- |
| CDP 通道不可用 | T3 红线红且 iframe 通道也红 | 停在静态层，1c 降级为"静态 + 人看图"并如实标注 |
| 契约数值被质疑"编的" | TOK-7 频繁 warn | 该桶只标来源不写数值，T2 延后 |
| 快照体积超预算 | T6 红 | 只保 `tokens.json` + 桌面单图，砍 mobile 图 |
| 双端漂移复发 | `registry-parity` 红 | 跑 `sync-dsh.mjs`；数据真源永远是 registry.md |

回滚成本：T1/T2/T3/T5 全是新增文件 + 文档段替换，revert 单 commit 即可；T4 的文档接线放在最后，前面失败不影响现有工作流。

---

## 6. 未定项

| 编号 | 待定 | 建议默认 | 需谁定 |
| --- | --- | --- | --- |
| **O-1** | 8 桶签名四要素（字体对/色派/留白档/标志手法） | T2 出草稿表 | **你**（审美） |
| O-2 | 快照入库 | 文本入库、截图本地 | 可默认 |
| O-3 | CLI vs 工具 | 先 CLI（B8 已砍） | 可默认 |
| O-4 | 桶契约独立成册 vs 核心+覆盖层 | 独立成册 | 可默认 |

---

## 7. 执行记录（T1–T2b；T2b 之后见 HANDOFF / ARCHIVE）

| 日期 | 单元 | 结论 | 证据 |
| --- | --- | --- | --- |
| 2026-11-04 | **T1** | DSH registry 103→105、指纹 `524ac50ea211`→`01056226ff60`；`tokens.ts` 实现 TOK-1/2/3/4/5/7 | 先红：parity 7 条全红（补 `sync-dsh.mjs` 后 7/7 绿）；tokens 22 条首轮绿；回归 **10/10 文件、151 断言**；self-test 全绿；DSH smoke 19 tests / 18 pass / 1 skipped |
| 2026-11-04 | **T2a** | 3 个 bug 修复（oklch gamma / clamp 误报 / signature 截断）+ minimal/darktech 契约 + 8 桶参数化骨架 | 先红：`buckets.test.mjs` 36 断言（其余 6 桶显式 SKIP）；tokens 22→30 断言；回归 **12/12 文件、207 断言**；两桶 TOK-1..7 0 error / 0 warn |
| 2026-11-04 | **T2b** | 6 桶 CSS + `signature.json` + `design_tokens`（pi 9 工具 / DSH 7 工具）+ DOC-1..4 | 先红：`design-tokens.test.mjs`（模块不存在）+ `docs.test.mjs` 4 条全红（旧措辞在）；实现后回归 **14/14 文件、520 断言**；self-test 全绿（registry 105、`cb10df1ee268`、技能树 `e9e35b19bed18acb`）；DSH smoke 20 tests / 19 pass / 1 skipped；`design_tokens` 单桶 95–97 行 |

**T1 过程中确认的两件事**

1. `build-registry.mjs` 重跑指纹不变、git 无 diff ⇒ pi 侧本来就新鲜，漂移只在 DSH 那份手工副本。修复点在"复制"这一步。
2. TOK-4 的"禁裸 px"必须给 `0` / `1px` 开口子（`border: 1px solid var(--border)` 是技术常量，同 `types.ts` 的 `isSrOnlyIdiom` 豁免），否则契约逼人写违反常识的 CSS。已写成反例断言。
