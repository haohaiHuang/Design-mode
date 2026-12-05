# 上游来源与版本基线

> 目的：记录本地内建内容的出处和锁定版本。**上游只作参考，不得覆盖本地。**
> 建立于 2026-11-10，作为 P0-3 的产物；P1 抄录完成后补齐逐文件表。

## 一、hallmark

| 项 | 值 |
|---|---|
| 真实位置 | `/Users/huanghaohai/.agents/skills/hallmark`（`~/.pi/agent/skills/hallmark` 是指向它的 symlink） |
| 版本 | `1.1.0`（取自 `SKILL.md` frontmatter） |
| 是否 git 仓库 | **否**——无法用 commit hash 锁定 |
| 锁定方式 | 文件树指纹 `433efc61d21bd47c470f106b6d5e858ce1e83e1f31f008e003687ed6cb02b119` |
| 规模 | 119 个文件 / 846,997 字节 |
| 最近改动 | 2026-09-02（`references/themes/lumen.md`） |
| License | MIT，Copyright (c) 2026 Hallmark contributors |

复现指纹：

```
cd /Users/huanghaohai/.agents/skills/hallmark \
  && find . -type f -exec shasum -a 256 {} + | sort -k2 | shasum -a 256
```

## 二、kill-ai-slop

| 项 | 值 |
|---|---|
| 上游原文 | **本机没有副本**（`skill/references/detection.md` 未被 clone 到本地） |
| 本地已有 | 仅派生机器子集 `tools/lib/kill-slop.mjs`（KS-* 转译规则） |
| 锁定方式 | 以本地派生文件自身为准，不追上游 |
| License | Apache-2.0（见 `NOTICE.md`） |

含义：kill-ai-slop 只保留**已转译的规则子集**，不复制上游正文。将来若要把上游 patterns 全量内建，必须先把上游 clone 到本地并记 commit。

## 三、抄录纪律

1. **上游更新不自动生效。** 看到上游变了先记一笔，不动本地文件。
2. **采纳上游改动手工做。** 逐条 diff → 逐条决定 → 一个 commit 说明采纳了哪几条。
3. **本地是 fork，不是镜像缓存。** 本地改动不反推上游。
4. **清单以 grep 为准。** "我记得流程里用到过"不算数；任何抄录项都必须能在 `RESTRUCTURE-PLAN.md` P1 的 grep 命令输出里找到。
5. **每个抄来的文件在这里留一行。** 没有登记的文件不许进 `references/`。

## 四、抄录清单（2026-11-10 审计后更新）

**现状：`references/` = 110 文件 / 634,529 字节**，其中

| 类别 | 数量 | 校验 |
|---|---|---|
| 与上游逐字节相同 | **96** | `shasum -a 256` 逐个比对，diff=0 |
| 本地自建（非上游） | 14：`ask-protocol` `brand-mark` `conflicts` `craft` `genre-exemptions` `invariants` `poster-compositions` `registry` `stage-map` `stages` `tools` `ui-quickfix` `verdict-tiers` `workflow` | 无上游对应 |
| 上游有、本地未抄 | 10：`contract` `copy` `custom-theme` `preview-examples` `themes/{carnival,cobalt,grid,hum,lumen}` `verbs/audit` | 刻意不抄（见下） |

复现（逐文件比对，不看汇总指纹）：

```
cd ~/.agents/skills/design-mode   && for f in $(cd references && find . -name '*.md'); do
       a=$(shasum -a 256 < "references/$f" | cut -d' ' -f1)
       u=~/.agents/skills/hallmark/references/$f
       [ -f "$u" ] && [ "$a" = "$(shasum -a 256 < "$u" | cut -d' ' -f1)" ] && echo "SAME $f" || echo "SKIP $f"
     done | sort | uniq -c -w4
```

### 抄录依据（纪律 4 的修正）

原始纪律是"清单以 grep 命中为准"。审计发现这条不够：抄入文件**内部的相对链接**
指向没抄的文件，产出 15 个断链目标（39 处引用），失效不报错。
现在有第二条合法依据——**引用闭环**：被已抄文件的链接指向 → 必须抄，否则改写成非链接。
闭环后由 `checks/links.test.mjs`（LN-1）机器守"0 断链"，两类依据可共存。

### 仍明确不抄的

| 未抄项 | 理由 |
|---|---|
| `themes/` 其余主题 | 配色由本地 token 契约 `assets/tokens/<bucket>.css`（4 桶 + dataviz 配色层）覆盖；抄入会制造第二套配色语言 |
| `verbs/audit.md` | 无任何已抄文件指向它 |
| `contract.md` / `copy.md` / `custom-theme.md` / `preview-examples.md` | 无引用者（闭环不要求） |

## 五、其他已知副本（与本文件无关，记录以免混淆）

| 副本 | 状态 |
|---|---|
| `~/Design-mode` | 仓库 `haohaiHuang/Design-mode`（**PRIVATE**）的本地副本，**唯一源**。改完跑 `./install-design-router.sh` 同步到 `~/.pi/agent/` 与 `~/.agents/skills/`。2026-12-03 从 my-pi-skills 拆出，与活树一致 |
| `~/.dsh/.agent-presets/…/design-router` | DSH 死目录（bundle 化后不再被读取），冻结不动 |
| `~/Desktop/DSH/Chat/Design-Agent/plugins/design-router` | DSH 活插件，**已分家**，不再默认比对 |
| `~/.dsh/backup/design-router-live-20261105/` | DSH 侧备份，冻结不动 |

## 六、版本基线（2026-11-10 起）

| 层 | 版本标识 | 位置 |
|---|---|---|
| 本地活树 · 技能 | git（无 tag），HEAD 见 `git -C ~/.agents/skills/design-mode log -1` | `~/.agents/skills/design-mode`（`~/.pi/agent/skills/design-mode` 是软链） |
| 本地活树 · 扩展 | `manifest.json: extensionVersion` = **3.2.0**（`build-registry.mjs` 是唯一真源） | `~/.pi/agent/extensions/design-router` |
| 仓库快照 | 无 tag（2026-12-03 从 my-pi-skills 拆出后重新起步） | `haohaiHuang/Design-mode`（PRIVATE） |
| 上游参考 · hallmark | `1.1.0`，文件树指纹 `433efc61…`（非 git 仓） | 见 §一 |
| 上游参考 · kill-ai-slop | 无上游副本，只有派生 `tools/lib/kill-slop.mjs` | 见 §二 |

**发版口径**：技能树有实质改动（playbook 增删 / 铁律变更 / 抄录新增上游内容）或扩展工具集变化时，同时做三件事——`build-registry.mjs` 里 bump `extensionVersion`、仓库同步后打同号 tag、回填本表。

| 版本 | 内容 |
|---|---|
| v3.2.0（2026-12-05） | 修复 3.1.0 三会话盲测暴露的 5 处工具误报与盲区（`contrast.mjs` 跨文件变量聚合、`layout.mjs`/`cheat.mjs` 项目级 CSS 汇总判定 `gate 51`/`CS-3`/`CS-7`、`gate 56` 剥离交互控件、`value-check.mjs` 豁免 `prefers-reduced-motion: reduce` 与 `<=0.1ms` 复位、`handoff.mjs` 子目录 `designs/<slug>` 向上探测工作区根）；`design-render.mjs` 新增 `RND-11`（375px KPI/数字 `ellipsis` 截断、顶栏短按钮折行、`file://` + `<script type="module">` 空渲染提示），同步更新 `design-qa-checklist.md`/`vibe-product.md`/`fix-existing.md`/`component-tweak.md` 与 `SPEC.md` §6.3；`tools.md` 补全精确 Flags 与 `--json` 签名并禁止读源码试错，`cli.mjs` 为 `audit`/`check`/`contrast`/`handoff` 统一原生支持 `--json` |
| v3.1.0（2026-12-03） | 面向产品经理与普通用户的三步升级：① 理顺 `vibe-product` 落 `src/` 与原型流 `designs/` 的二元分流（铁律 12/13 对齐）、补充 `ui-quickfix.md` 口语审美→工程参数映射与 `vibe-product.md` 产品结构对齐/40 行 `.design/SPEC.md` 模板；② 补齐 `tailwind-v4`/`shadcn` 栈适配、新增 `--tone balanced|expressive`、增强 `design-render.mjs`（`tablet` 1024px 视口与 `RND-10` 计算样式值域抽检）与 `.design/SPEC.md` `VS-1..4` 轻核对；③ 升级 6 套可交互离线黄金切片与视觉锚点图（修复中文标题 `text-wrap: balance` 断词） |
| v3.0.0（2026-12-03） | 面向 Vibe Coding HTML 与 App 设计升级：新增 `playbooks/vibe-product.md` 主路径与内置 6 套 HTML/App UI 套件（`mobile-app` / `desktop-app` / `interactive-html` / `launch-page` / `editorial-reader` / `metrics-tracker`，含结构切片与预渲染桌面/移动锚点图）；新增 `design_kit` / `tools/kit.mjs`；`design_tokens` 支持 `tailwind-v4/tailwind-v3/shadcn/css` 栈适配、语义色与品牌主色自动对比度；修复 `runDiversity` 跨桶与 `dataviz` 计数 bug、补齐 `design_tokens` 的 `domain` 参数、消除 critic `Score /10` 冲突与悬空路径引用；跨平台分发同步零依赖 `tools/` |
| v1.3.1（2026-12-03） | 去平台化（技能正文 45 处宿主耦合 → 剩 1 处抄录来源）；新增铁律 13 单轮止损 / 铁律 14 禁自评分；取消六轴自评分；`fix-existing` 改为现网证据优先 + 骨架识别；新增 gate 56 hero 正文 ≤25 词；`verdict-tiers.md` 删去漂移的 error gate 数量 |
