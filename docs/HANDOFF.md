# HANDOFF — 设计资产化改造交接

> **新会话从这里开始**：读本文（约 160 行）+ `SPEC.md` §6 就能接手，不需要看别的历史。
> 细节不在本文——**60 条全量决策** → [ARCHIVE.md](./ARCHIVE.md) §决策全表；**各单元实测、部署对账、100+ 条坑位** → [ARCHIVE.md](./ARCHIVE.md) §5–§9。
> 最后更新：2026-11-19 · **T1–T15 + P0–P5 + issue #4 全部完成**；技能已改名 `design-mode`、工具 **10 个**、**不再注入任何规则**；仓库快照 tag `v1.3.0`

---

## 1. 一句话现状

T1–T14 全部完成：token 契约（4 桶 + dataviz 配色层）与签名已冻结、`design-render` CLI 可判 RND-1..9、快照 **11 条覆盖全部 4 桶**、`design_route` 出候选时直接带真实快照路径。用户已裁决 **快照目标 20 → 11（质量≥良 可采源上限）并冻结扩源**（决策 59）；**G4 已由 `checks/g4.test.mjs` 钉成零浏览器回归**（决策 60）——删掉任意一条带桶快照，它会打印「桶 → 查询 → 缺失」并红。

**主线已收口（2026-11-05 用户确认）**：G1–G4 全绿，不再派生新单元。剩下两项（RND-9 措辞、台账双写）不是缺口，已移入 [BACKLOG.md](./BACKLOG.md)，各有触发条件；有触发条件或你点名要做时才动手。

---

## 1·附 2：令牌契约改推导式 + 桶收敛（2026-11-19，issue #4）

字号/圆角/时长/曲线不再手写在 5 份 `assets/tokens/*.css` 里：CSS 只声明 `--pick-*` 推导参数，值由 `tools/lib/value-domain.mjs` 的封闭值域算出（`node tools/tokens.mjs --domain` 可读）。风格桶 8 → **4**（minimal / editorial / darktech / warmpaper），`dataviz` 降为**附加配色层**（不算桶、不占 ≥2 桶计数），`bold` / `liquid` / `retro` 下线且不可路由。理由与取舍见 [ADR-0002](../adr/0002-closed-value-domain-and-five-buckets.md)；机器闸门是 `checks/token-domain.test.mjs`（值域自洽 + 5 份契约全部落在允许集 + 同桶两次字节相同 + 下线桶退出码 1）。

---

## 1·附：P 系列重构（2026-11-10，已完成）

设计技能从"强制五环节流水线 + 每轮注入 17,266 字符"改为 **pstack 式**：手动入口 `/skill:design-mode` + 7 份按情境拆分的 playbook。

| 单元 | 一句话结果 |
| --- | --- |
| P0 分家 | 删 `scripts/sync-dsh.mjs`、`checks/registry-parity.test.mjs`；`dsh-parity.test.mjs` 改默认 SKIP；证据目录改 `PI_DESIGN_EVIDENCE`；DSH 侧完全解耦（决策 61） |
| P0 补 | `MIRROR.md`（上游版本基线）+ `LICENSE-MIT.md` / `NOTICE.md`（License 合规） |
| P1 抄资产 | references 101 → **110 文件 / 634,529 字节**；hallmark / kill-ai-slop 只作参考，不再运行时依赖 |
| P2 拆结构 | 7 份 playbook + `references/invariants.md`（含铁律 12「不写生产代码」） |
| P3 去注入 | 删 `inject-map.md` / `genre-exemptions.md` / 注入钩子；`config.json` 只留可调开关；**10 个工具全留**（决策 62） |
| P4 测试 | 新增 `checks/entry.test.mjs`（EN-1/EN-2/EN-3）、`links.test.mjs`（LN-1 断链 0） |
| P5 真机 | 13 条用例集 `fixtures/routing-cases.json` + `checks/routing.test.mjs`（RC-1..RC-7）；3 次真机会话（决策 63/64） |

**命名变更**：`design-references` → **`design-mode`**（目录、引用、安装脚本全改；`resources/design-references.md` 台账文件名不变——`LEDGER` 常量依赖）。

---

## 2. 状态（T1–T15 + P0–P5 全部 ✅）

| 单元 | 一句话结果 |
| --- | --- |
| T1 契约地基 | `sync-dsh.mjs` + `registry-parity` + `tokens.ts`；DSH 副本从手工复制改为可重复同步 |
| T2a 两桶契约 | minimal / darktech 契约 + `buckets.test.mjs` 骨架，顺手修 3 个解析 bug |
| T2b 其余 6 桶 | 6 桶 CSS + `signature.json` + `design_tokens`（pi 9 工具 / DSH 7 工具）+ DOC-1..4 |
| T3 渲染通道 | `cdp.mjs`（零依赖 CDP，375 走 Emulation）、`png.mjs`、`render-static.mjs`、`CHANNEL.md` |
| T4 渲染核对 | `design-render.mjs`（RND-1..8）+ 4 fixture + `--selftest`，1c 与 ui-quickfix 接线完毕 |
| T5 快照产出 | `evidence.mjs` + `design-evidence.mjs`；quality≥良 全机只有 4 条，**不用未评级资源凑数** |
| T6 快照进流程 | 读取层 + 两端 lookup/route 输出**真实存在**的路径（缺失只 warn、不带路径） |
| T7 补快照池 | 双通道客观验证后补 2 条真·良 → 6 条 / 3 桶，G3 转 PASS；同时发现 2 起假快照 |
| T8 误判防线 | `pageIdentity`（标题 + 正文 200 字）判拦截页/迁移页 + 修 `fontTone` 存量误判 |
| T9 render 也拦 | `design-render` 复用同一份 `pageIdentity` → RND-9，命中即 BLOCK、不写截图 |
| T10 四桶审计 | 6 条资源 0 条可渲染；缺口属于**来源侧**，代码与数据零改动 |
| T11 补 3 桶 | 30 个候选过 3 家 → 快照 6→9 条、带桶 3→6，海报路由三桶都有快照 |
| T12 补最后 2 桶 | 45 个候选过 2 家 → 快照 9→11 条、带桶 6→**8 桶全覆盖**，registry 110 |
| T13 验收与裁决 | G4 五条查询覆盖 8 桶；用户选 B：目标 20→11、冻结扩源；**零改动** |
| T14 G4 固化 | 新增 `checks/g4.test.mjs`（19 断言，真调 `design_route`）钉住 8 桶覆盖；11 条快照 90 天到期 = **2027-02-03**；数据与代码逻辑零改动 |
| T15 补 DSH 动效校验 | 查出 DSH 副本漏了整个 `motion.mjs`（`design_audit` 承诺 EM-* 却一条不报）。补 `checks/motion.mjs` + 接线 + `dsh-parity.test.mjs`（模块清单 / 两端差分 / 真被调用）。**根因是部署路径错了**：改动曾落在死目录，线上插件停在 9-30；已按 §7「部署拓扑」同步到 `Design-Agent/plugins/`（6f05590），需重启 dsh |

---

## 3. 开工前跑这 5 条（前三条**必须串行**）

```bash
node ~/my-pi-skills/extensions/design-router/checks/run-tests.mjs
# 23/23 文件 · 943 断言（node 为准；bun 下显示 946，harness 交接前的 3 条会重复计数）

node ~/my-pi-skills/extensions/design-router/scripts/build-registry.mjs
# registry 110 资源 / 9 分支；改过 registry.md 才需要跑，跑完 `git diff` 应只剩 manifest 指纹
# （原 tests/self-test.ts 已在 P0/P3 删除，它的职责分给了 build-registry + entry/links/g4 三个测试）

node ~/.dsh/.agent-presets/my-agent/plugins/design-router/index.test.mjs
# 23 tests / 22 pass / 1 skipped（skip = hallmark fixture 缺失那条）

node ~/my-pi-skills/extensions/design-router/scripts/cdp.mjs --selftest
# 18 条 ✅ / exit 0；无浏览器 → "SKIP: no browser (RND-0)" + exit 2

node ~/my-pi-skills/extensions/design-router/scripts/design-render.mjs --selftest
# 89 条 ✅ / exit 0；同样有 SKIP 语义
```

**为什么必须串行**：`integration.test.mjs` 会临时重跑 `build-registry.mjs` 再还原，与 self-test 并行会踩出假红（2026-11-04 实测）。

---

## 4. 驻留决策（17 条；全量 60 条见 ARCHIVE）

1. **重复即资产，变动即调用**：每次任务都要重新获得的东西压成资产；每次都不同的留给外部能力。
2. **零 npm 依赖**：全仓不加包，浏览器能力用 Node ≥22 内置 `WebSocket` 直连 CDP。
3. **`design-render` 是 CLI，不包成 agent 工具**：工具表膨胀本身是上下文成本。
4. **快照策略**：文本（`tokens.json` / `META.json`）入库；截图在 `~/.dsh/design-evidence/`，不进 git。
5. **跳过必须显式**：`SKIP: <原因>` + 非零退出（0 通过 / 1 失败 / 2 跳过），禁止静默通过。
6. **verdict 只有三个词**：`PASS / PASS-WITH-WAIVER / BLOCK`，由 `verdictOf` 生成。
7. **视口一律走 Emulation**，不用 `--window-size`（后者在 macOS 上给 500 的假图）。
8. **规则只在纯函数里一份**：`design-render` 与 `design-evidence` 共用 `pageIdentity`、共用 `verdictOf`，不复制正则。
9. **质量门槛取「本地台账」与「registry.quality」中更高一档**，`registry.json` 的 quality 每次重建都重置，**台账才是真源**。
10. **台账只能在客观验证之后写**，且必须双通道（`design-render` + `dembrandt`）+ 人看截图；**审美不进台账**。
11. **RND-2 的判据是 `innerWidth` 不是容器宽**；`overflow-x:clip` / `hidden` 都不豁免。
12. **`document.fonts.check` 不能当字形判据**（本机对系统字体和不存在的族都返回 true）→ RND-4 主判据是中文宽度比较。
13. **新增一条资源要同时改三处**：`registry.md` 六栏行、`build-registry.mjs` 的 `SLUG_BY_KEYWORD` / `BUCKET_BY_KEYWORD`、`ROUTES`。只加 markdown 行会得到无 slug/无桶的资源。
14. **质量台账有两本**（`~/.pi` 与 `~/.dsh`），双写是人工步骤，代码层未修。
15. **RND-9 的身份措辞仍有盲区**（CloudFront 403 / Forbidden / GoDaddy Access Denied 都 PASS）；人看截图是最后一道闸。
16. **T13 裁决**：快照目标 20 → 11，冻结扩源，转 G4 长期回归；**quality≥良 门槛不降、「≥2 桶」口径不变**。
17. **T14 新增**：G4 只能由 `checks/g4.test.mjs` 钉——真调 `design_route`（经 `pi-harness.mjs`，不复刻路由逻辑），并从它渲染出的「### 快照」段读桶；测试自己把 `DESIGN_ASSETS_DIR` 指向仓库副本，再断言每条路径都落在仓库 assets 下（本机 `~/.agents` 装没装都不改变结论）。**快照到期不自动刷新**：90 天基线见 §4·附。

---

## 4·附：11 条快照的新鲜度基线（T14 复算）

11 条 `capturedAt` 全在 2026-11-05，四个采集时刻（+08）：

| 采集时刻 | 条数 | 快照 |
| --- | --- | --- |
| `2026-11-05 09:42:06` | 4 | linear-dark / lucide / dembrandt / google-fonts |
| `2026-11-05 10:02:56` | 2 | refero-design / saasui-dashboard |
| `2026-11-05 14:39:43` | 3 | poster-house / flashbak / studio-dumbar |
| `2026-11-05 15:05:32` | 2 | tw93-blog / blobmaker |

90 天到期 = **2027-02-03 同一时刻之后**（判据 `age > 90 天`：整 90 天那一刻仍算新鲜，+1ms 才 stale；四个到期时刻为 `2027-02-03 09:42:06 / 10:02:56 / 14:39:43 / 15:05:32`）。

**到期后怎么办（一行可执行）**：`design_route` 只标 stale、不删快照；要重采就显式跑 `node ~/my-pi-skills/extensions/design-router/scripts/design-evidence.mjs --force <slug>` 且**重新人看截图**（双通道 + 人眼，决策 10）——不自动刷新、不因 stale 放宽 quality≥良。

---

## 5. 收口状态（无待启动单元）

主线 T1–T14 已交付，G1–G4 四道门禁全绿（见 §2）。**不再派生新单元。**

剩下两项都不是缺口，已移入 [BACKLOG.md](./BACKLOG.md)，各自带触发条件：

- **B1 RND-9 身份措辞**——CloudFront「403 ERROR」/「Forbidden」/ GoDaddy「Access Denied」当前仍 PASS。触发条件：真遇到一次「拦截页被当正常页面」，或要采的源正好是这类站点。
- **B2 两本质量台账双写**——触发条件：出现一次「同一个资源，一个入口说可用、另一个说降权」。

> 2027-02-03 的快照到期是日历事件，不是单元：到期后 `design_route` 自己标 stale，重采按 §4·附 那一行执行。

---

## 6. 陷阱（12 条最常踩；全量见 ARCHIVE §9.2）

| 坑 | 事实 |
| --- | --- |
| 手改 `data/registry.json` | 禁止。真源是 `registry.md` → `build-registry.mjs`（P0 起 `sync-dsh.mjs` 已删，DSH 侧不再同步） |
| 改 `skills/design-mode/` 后不部署 | 会改技能树指纹；且运行时读的是 `~/.agents/.../assets`，不跑 `install-design-router.sh` 时 `design_tokens` 静默输出旧值 |
| 部署顺序错 | 正确顺序：改 skill → `build-registry` → `install-design-router.sh` → 回归（`sync-dsh` 步骤已随 P0 删除） |
| 并行跑回归 | 第三条会临时重写 data 文件，必须串行 |
| `timeout` 命令 | macOS 没有 |
| `ps \| grep 'design-router-cdp-'` | 会匹配 grep 自己，报假进程。用 `[d]esign-router-cdp-` |
| CDP 连上不挂 message 监听 | 不报错，15s 后表现为 `Page.enable` 超时 |
| 自己扫空闲端口 | 有竞态。用 `--remote-debugging-port=0` + 读 `DevToolsActivePort` |
| 以为 pi 侧有 `index.test.mjs` | 没有，pi 侧靠 `checks/tool-smoke.test.mjs` |
| 文档里引用旧规则 | `docs.test.mjs` 的 DOC-1 是字面 canary，连"我们不再用 X"这种引用也会红 |
| 以为 G4 早有测试钉着 | T13 只是人工复验。T14 起 `checks/g4.test.mjs` 真调 `design_route`，删一条带桶快照即红并打印「桶 → 查询 → 缺失」 |
| 从外部设 `DESIGN_ASSETS_DIR` 跑 g4 | 无效（故意的）：测试自己把它指到仓库副本再断言路径落在仓库内，防「靠本机 `~/.agents` 恰好装对了」变绿 |
| 以为 DSH 副本会跟着仓库走 | DSH 的插件是**手工同步**，`install-design-router.sh` 只管 pi 侧与 skill 层。改完仓库必须复制到 **`~/Desktop/DSH/Chat/Design-Agent/plugins/design-router/`**，再重启 dsh（重启只重载磁盘文件，不会从仓库拉） |
| 改 `~/.dsh/.agent-presets/my-agent/` | **死目录**。bundle 化之后 DSH 不再读 `$DSH_HOME/.agent-presets/<id>/`（官方文档原文：Nothing reads that directory any more）。2026-11-05 实测：T1–T15 的改动全落在这里，线上插件仍是 9-30 的旧版（6 工具、无 motion），所以 `design_audit` 一条 EM 都不报 |
| 预设「设置里加载失败」、新建会话看不到它 | 预设插件列表里有一个**当前版本已不存在的模块名**就会整条挂掉（2026-11-05 实测：`@deepseek-ai/dsh-tool-subagent-control/list-agents` 报 `never started`）。查法：`dsh --profile web --dump-default-config` 导出当前内置模块名，逐个比对预设里的 `@deepseek-ai/*`；改完用 `plugin_manager set_bundle` 对 `@local/dsh-design-agent-preset` 做 disable→enable **在线重载**，不必重启 |
| 拿「同根不同形式」当两套东西看 | pi extension（`.ts`）与 DSH 插件（`.mjs` + 预设）是**一个根、两种封装**：技能树必须逐字节一致（`docs/cross-repo/README.md` 的两仓契约），`ROUTES`/extra 池各自主张。等价性由两道测试守：`dsh-parity.test.mjs` 的 gate 层（模块在 / 两端同结论 / 真被调用）与 **tool 层**（工具名集合 + 有意分叉登记表 `TOOL_EXEMPT`，登记过期或拼错都会红） |
| `dsh-parity.test.mjs` 指向死目录 | 2026-11-05 前它默认读 `~/.dsh/.agent-presets/my-agent/...`，于是"通过"的是一个没人加载的副本。现默认指向 `~/Desktop/DSH/Chat/Design-Agent/plugins/design-router`，可用 `DSH_DESIGN_ROUTER_PLUGIN` 覆盖；目录不存在时显式 `SKIP` 而非假绿 |
| 工具描述承诺的 gate 可能根本没接线 | 实测 `design_audit` 描述写着 EM-*，代码里 `runMotionChecks` 从未被调用。`checks/dsh-parity.test.mjs` 三查（模块在 / 两端同结论 / 真的被 `...runXxxChecks(` 调用）专治这一类静默缺失 |

---

## 7. 工作区状态（2026-11-05）

- 代码与数据：T1–T13 已提交（`feat(T2b-T13)`）；T14 的 `checks/g4.test.mjs` 与本文、ARCHIVE、PLAN 的改动**尚未提交**（`git status --short` 只有这几项；registry / assets / 快照 / 逻辑代码零改动）。
- **共享资源已入 `my-skills-inventory`**（私有仓，只放数据）：`design/design-references.md`（资源台账）与 `design/design-router-quality.json`（质量台账 13 条），用 `design/sync.sh` 从本机真源幂等同步。换机器：clone 后把这两份拷回 `~/resources/` 与 `~/.dsh/`。
- **仍不进版本控制的**：`~/.dsh/design-evidence/` 截图 22 张（机器采的证据图，随时可重拍）。

### 部署拓扑（2026-11-05 核实，2026-11-05 之前一直搞错）

| 层 | 真实路径 | 说明 |
| --- | --- | --- |
| 仓库（pi 侧源码，真源） | `~/my-pi-skills/extensions/design-router/`（`.ts`） | 测试与逻辑在此 |
| 技能层（跨平台共享） | `~/.agents/skills/design-mode/`（pi 侧软链指过去） | `./install.sh` 部署，已同步 |
| pi 扩展 | `~/.pi/agent/extensions/design-router/` | `install-design-router.sh` 部署 |
| **DSH 插件（线上生效）** | **`~/Desktop/DSH/Chat/Design-Agent/plugins/design-router/`**（`.mjs` 移植，独立 git 仓） | **手工同步 + 重启 dsh** |
| DSH 预设声明 | `~/Desktop/DSH/Chat/Design-Agent/presets/design-agent-preset/cordis.patch.yml` | 里面用包名 `@local/dsh-design-router` 引用 |
| ~~旧格式预设目录~~ | ~~`~/.dsh/.agent-presets/my-agent/`~~ | **死目录，不再被读取**（已放 README 说明） |

⚠️ **DSH 侧有两条独立代码线**：pi 是 `.ts`，DSH 是 `.mjs` 移植，靠 `checks/dsh-parity.test.mjs` 保证等价。改 pi 侧 **不会** 自动到 DSH，反之亦然。

---

## 9. 开新会话的规矩（含终止条件）

**只在两种情况下开新单元、生成下一轮 Prompt**：

1. **门禁失守**——G1 契约 / G2 判定 / G3 展示零成本 / G4 4 桶覆盖，任一变红；
2. **用户明确开新阶段**，或点名 BACKLOG 里的某条（「做 B1」）。

其余情况**不生成 Prompt**：单元结束时只说「主线已完成，剩余见 BACKLOG.md」，然后收尾。

> 教训（2026-11-05）：交接协议原先只写了「每单元必给下个 Prompt」，没有终止条件——于是它自己繁殖。T7–T14 由真实缺口驱动（快照只有 4 条、两起假页面、海报桶候选为 0），那些必须做；T15 起已无缺口，继续派生只会让每轮 30–60 分钟的交接成本超过实现本身。

**真要生成时的四段结构**：读什么（绝对路径）→ 先跑什么（验收数字）→ 本轮唯一交付 → 约束与禁区。

### 当前状态：无待启动单元

主线 T1–T14 交付完毕，G1–G4 全绿。B1 / B2 / B3 的触发条件见 [BACKLOG.md](./BACKLOG.md)。要开工任一条，直接说「做 B1」或「做 B2」，**不要新造单元编号**。
