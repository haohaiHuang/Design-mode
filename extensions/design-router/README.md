# design-router — design-mode 确定性能力 × Pi Extension

**定位**：把 design-mode 的确定性层（registry 查询、机器化检查）从"模型读 markdown 后自己 grep"升级为 Pi extension 的确定性工具。**P3 起不再向会话注入任何规则**（入口是手动 `/skill:design-mode`）。

**关系**：`skills/design-mode/` 是跨 6 平台共通真源（推理密集部分）；本 extension 是 **pi 专属增强壳**（确定性部分），互不取代。Hallmark 已按 `MIRROR.md` 抄入 skill 本地（110 文件 / 634,529 字节），**运行时不再依赖**该技能是否安装；上游更新走人工逐项比对（`MIRROR.md` 第四节）。

## 安装（一键脚本）

```bash
# 默认：装 pi 平台（extension + 自动补 design-mode skill）
./install-design-router.sh

# 同时安装 hallmark（第三方上游，需显式确认）
./install-design-router.sh --with-hallmark

# design-mode 分发到全部已登记平台（workbuddy/codex/claude/trae-ide/trae-work）
./install-design-router.sh --all-platforms
```

**依赖策略**（讨论结论）：

| 依赖 | 性质 | 安装行为 |
| --- | --- | --- |
| extension 本体 | 必装 | 无条件分发；4 工具独立工作，不依赖任何 skill |
| design-mode skill | 自己的资产（共通层） | 缺则**自动补装**（真身装共享层 `~/.agents/skills/` + pi 软链，与 DSH 共读，避免同名冲突） |
| hallmark skill | 第三方上游（nutlope/hallmark） | **只检测提示**，装需 `--with-hallmark`（同样装共享层 + pi 软链） |

版本配套：`data/manifest.json` 记录 extension 版本 / 转译自的 hallmark 规则版本 / 技能树指纹 `designReferencesHash`（内容派生，上游 / DSH / `~/.agents` 三处副本可用同一值机械比对）/ 本仓生成物指纹 `registryGenerated` + 资源条数 `registryResourceCount`；`/design-router status` 显示实际 hallmark 版本与转译源是否一致（不一致提示复核 checks）。

## 工具

| 工具 | 作用 |
| --- | --- |
| `design_research <branch> <query>` | **环节 1**：确定性调研退化链（本地台账 → refero 网站 → tvly web 搜索），候选带证据来源，禁止内建知识冒充 |
| `design_route <需求特征>` | **环节 1 反同质化第一步**：需求特征 → 推荐风格桶组合（主桶必查+次桶按需）+ 各桶代表资源与桶健康（🟢/🟡/🔴，空桶带查询指引），差质源自动降权；有快照的代表标 ⚡快照 并单列 evidence 真实路径（**不存在的不输出**） |
| `design_lookup <branch> <stage>` | 查 registry 三维索引（R/C/E/V × 主/次/兜底 + 退化链 + 来源，输出标注风格桶+质量等级，差质沉底）。命中的资源若已有快照，额外输出 `assets/evidence/<slug>/META.json` 的**真实路径**（capturedAt >90 天标 `stale`；缺失只 warn、不带路径）。分支 A1/A2/A3/B1/B2/B3/C1/C2/C3，环节 1-4 |
| `design_tokens <bucket> [--parts color,type,space,shape,motion,components]` \| `--domain` | **环节 2 取契约**：按桶取 token 契约片段（单桶 ≤120 行：签名 + 四要素 + 37 变量 + `.ds-btn`/`.ds-card`/`.ds-field`）。**assets 不进上下文，禁止直接读 `assets/tokens/*.css`** |
| `design_diversity <c1> <c2> <c3>` | **环节 1 候选展示前**：3 候选差异度机器检查（色相族/字体气质/来源桶），PASS 才展示，FAIL 回炉（反同质化） |
| `design_quality report\|query` | **环节 4 收尾记录 / 环节 1 查询**：客观质量信号（提取成败/未验证/回炉/可达性），本地 `~/.pi/design-router-quality.json` 不入 git；禁以用户审美打分，差质源下次自动降权 |
| `design_audit <target>` | 合并 Hallmark 机器化 gates（1/2/10/14/19/24/26/27/30/33/34/37/38a/39/40/41/46/47/50/51/56）+ gate 56 hero 正文 ≤25 词（中英混合按汉字折半计，无 hero 标记不判）+ interfaces CS-* 8 条 + 环节4 扫描 + kill-ai-slop KS-* 转译子集（cozy 暖洗/语义彩虹/单色状态框/衬线乱入/AI 文案腔）+ 继承链对比度 + 资产层 DR-A1 渐变冒充视觉 / DR-A2 资产断链 + a11y DR-A3 控件无 accessible name / DR-A4 非原生元素绑点击 / DR-A5 hover 显现未限定输入设备 / DR-A7 无 skip link / DR-A8 正数 tabindex + 动效 EM-3 ease-in 入场 / EM-2 scale(0) 入场 / EM-17 will-change 误用 / EM-5 超长过渡（EM-3/EM-2 **区分 enter/exit**，退场方向的合法写法不报）→ 带 gate 号 punch list，**末尾带 `verdict:` 三档结论**（BLOCK / PASS-WITH-WAIVER / PASS），只读 |
| `design_contrast <target>` | WCAG 2.1（主判）+ APCA 近似（参考）对比度扫描，支持 hex/rgb/hsl/oklch/一层 CSS 变量 + 继承链配对（选择器包含匹配） |
| `design_handoff_check <designs 目录> [project 目录]` | **转开发前**：交付物一致性机械核对（只读，HC-1~HC-9）——文书声称的路径是否可达（含裸文件名/包外引用）／文书 vs 原型的色值·字号 clamp·字距·时长是否互斥／文书引用的对比度数字能否用其自身令牌复算／是否把本 Agent 工具当 shell 命令用而未标归属／证据是否早于原型最后改动／未定义令牌／「`模式` → 0 处」抽出来实跑／反向断言是否失明／写了 §5 就必须有「元素 → 实现物」映射表且证据 `文件:行号` 可达。**`design_audit` 只看原型自己的 CSS，看不见文书与原型互相矛盾** |
| `hallmark_study_fetch <url>` | 抓取 HTML/CSS 提取 DNA 草稿（字体/色值/间距/结构信号）。DNA 判定由模型读 `hallmark references/study.md` |

## CLI: design-render

渲染核对走独立 CLI，不包成 agent 工具（原 B8 已砍：工具表膨胀本身是上下文成本）。规则集 RND-1..9 与词表以 `docs/design-assets/SPEC.md` §6.3 为准，这里不复制规则表。

用法：

```bash
node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs <产物> --size desktop,mobile --json
```

- **`--size`**：`desktop`（1440×900）/ `mobile`（375×812），默认两个都跑；移动端视口走 Emulation，不用 `--window-size`。
- **`--json`**：额外写 `<out>/render.json`（每张图带 `innerWidth`、颜色数、元素清单与 verdict；命中假页面时只写命中措辞与「无截图」）。
- **退出码**：0 = 无 error（仅 warn/info 也算 0）/ 1 = 有 error 或运行失败 / 2 = 跳过（无浏览器，打印 `SKIP: no browser (RND-0)`；加 `--allow-skip` 才退 0）。
- **证据目录**：默认 `~/.pi/design-evidence/<slug>/`，含 `desktop.png` / `mobile.png` / `render.json`，不进 git；`--out <dir>` 或环境变量 `PI_DESIGN_EVIDENCE` 可改。
- **页面身份（T9）**：截图前判 `title` + 正文开头，复用 `tools/lib/evidence.mjs` 的 `pageIdentity`（规则只有一份）。命中拦截页/迁移页 → `RND-9` error、verdict `BLOCK`、退出码 1，**不写截图**；假页面的布局结论不混进报告。
- **自检**：`node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs --selftest`（要浏览器，89 条，六个 fixture：四个真实页面 + 两个假页面样本）。

## 证据快照（T6：接进 lookup / route）

快照产物分两处：**文本入 git**（`skills/design-mode/assets/evidence/<slug>/{tokens.json,META.json}`）、**截图不入 git**（默认 `~/.pi/design-evidence/<slug>/`，`PI_DESIGN_EVIDENCE` 可覆盖）。生成用 `scripts/design-evidence.mjs`（quality≥良；幂等；`humanEdited:true` 永不覆盖）。

- **读取纪律（EVD-5）**：`design_lookup` / `design_route` 只输出 `existsSync` 为真的 META 路径；META 缺失或不合格一律不带路径，只在末尾给 `🟡 EVD-5` 汇总。禁止把"应该有"写成路径。
- **时效（EVD-4）**：`capturedAt` 距今 >90 天由**读取方**标 `stale:true`（复用 `tools/lib/evidence.mjs` 的 `staleFor`，写入方不改 META 的 stale）。
- **页面身份（T8）**：采集时额外采 `title` 与正文开头 200 字，由 `tools/lib/evidence.mjs` 的 `pageIdentity` 判「拦截页」（Cloudflare「Sorry, you have been blocked」「Just a moment...」「Attention Required」）与「迁移页」（「moved to a new home」「has moved to」「no longer available」）。命中即 `failed` + 具体原因，**不写 tokens、不建目录**；正常页面正文里出现 blocked / moved 不算命中（判定只看身份区）。
- **体积**：`assets/evidence/**` 总量 ≤2MB、单条 ≤40KB（`EVD-7`，`checks/evidence.test.mjs` 对真实数据也跑一遍）。
- **现状**：全机 6 条（linear-dark / lucide / dembrandt / google-fonts / refero-design / saasui-dashboard），3 条带桶；仍受"≥2 桶"约束，见 `docs/design-assets/HANDOFF.md` §9.1.3。

## 入口（不再注入）

**规则不再注入会话。** 入口是手动 `/skill:design-mode`：SKILL.md 只有 991 字符（触发表 + 三条铁律），
情境对应的步骤在 skill 的 `playbooks/` 7 份里，按需读 `references/`。

- 旧做法（已删）：`before_agent_start` 检测设计意图 → 注入 `inject-map.md`（17,266 字符）+ hallmark `SKILL.md`
- 删除理由：这两段是常驻成本，且 10 个工具本身带 schema 在上下文里，注入内容与 skill 重复
- 代价：忘记敲 `/skill:design-mode` 时模型会裸做设计（`~/.pi/agent/AGENTS.md` 里有一句提醒）
- 遗留：`tools/lib/trigger.mjs`（设计意图检测）保留但不再被调用，`checks/` 的自测仍覆盖它

## 维护

```bash
# registry 数据：registry.md 是真源，改后重新生成（禁止手改 registry.json）
# ⚠️ slug 映射是「名字子串匹配 + 首个生效」：新资源的名字若含已有条目的关键词会撞 slug，
#    更具体的映射必须排在前面（例：「海报构图词典 · 落地页子集」排在「海报构图词典」前）
node extensions/design-router/scripts/build-registry.mjs

# 全部 gate 回归测试（零依赖，25 个文件 / 934 断言；node 为准，bun 下计数多 3 见 g4.test.mjs 头注）
bun extensions/design-router/checks/run-tests.mjs

# 集成验证
pi -p "调用 design_lookup 工具查询分支 A2 环节 1 的资源，总结返回"
pi -p "调用 design_audit 工具扫描 <含 slop 的 html>，汇报检出"
pi -p "帮我设计一个落地页，先回答你收到的设计规则骨架与可用工具"  # 验证注入（归位映射）
```

**上游跟随**：Hallmark 更新 → 复核 `tools/lib/` 的 gate 号与 manifest 的 `hallmarkRuleVersion`；design-mode 改动**任一文件**（整棵技能树都在 `designReferencesHash` 覆盖内，含 `references/*`）→ 重跑 build-registry.mjs（同时更新 manifest 的 `designReferencesHash` / `registryGenerated` / `registryResourceCount`）。

**动效 gate 号迁移（2026-09-30，向共享 `workflow.md` 的 EM 清单对齐）**：旧 `EM-1`（ease-in 入场）→ **`EM-3`**、旧 `EM-3`（will-change 误用）→ **`EM-17`**、旧 `EM-4`（超长过渡）→ **`EM-5`**；`EM-2` 不变。**旧号作废**——存档的 punch list / waiver 按此换算（视觉层 `EM-11~EM-16` 不属机器 gate，未动）。

## 明确不做（边界）

- ❌ redesign 自动化、21 主题/宏结构生成（推理密集，留 skill）
- ❌ 全量 58 gates 机器化（视觉类 gate 6/8/28/29/31/32/35/36/44/45/52-54/56/57 留模型自查，audit 输出已注明）
- ❌ study 截图模式（第一版只做 URL；截图走 vision 工具）
- ❌ input 事件全自动路由（不抢 skill 的分支判断）

## 测试与验证状态

- ✅ gate 回归测试 938 断言全过（25 个文件）（`checks/run-tests.mjs`；node / bun 两种跑法均可）：typography(38a) / layout(gate 2/24 行为 11 断言 + 14 + DR-4 圆角值域 3 断言) / a11y(DR-A3~A8；DR-A4 为**元素级**解析，新增 8 断言：minified 单行 / 跨行开标签 / Vue `@click` / 大小写 / `data-onclick` 假阳性 / JSX `onClick={() => go()}` 的 `>` 不截断) / cheat(CS-2) / kill-slop(KS-*) / contrast(40 行内 style) / motion(EM-2/3/5/17) / verdict 三档分流 / integration（含「已登记空池不得过期」反向断言） / **pool-scope（池作用域 11 断言：logoExtra 不进 `design_lookup`，专项段必须用满池里每个键且成员具名钉死）** / **tool-smoke（真调 `design_audit` / `design_contrast` / `design_handoff_check`：管线里缺 import 这类错误只有真跑一次才炸得出；共用装载桩见 `checks/pi-harness.mjs`）** / **value-check（值域越界：三组分组计数、逐条位置→当前值、退出码 0/1/2、目录递归、确定性）**
- ✅ 集成检查（`checks/integration.test.mjs`）：registry 与真源同步（重跑生成器两文件不变）/ manifest 指纹 / 路由表桶名与死桶 / study 加载 / fetchDna 错误处理
- ⚠️ **已登记未修**（登记 ≠ 修好，新增才报错）：空池 2 处 `B3·1` `C3·1`（`design_lookup` 返回空池 + 退化链；`B3·4` `C2·4` 看似空，实际被 `hallmarkExtra` 填满）
- ✅ 集成：`design_lookup`（A2×环节1 返回 3 资源+铁律）、`design_audit`（真实 slop 文件 13 项全部属实）、注入（LLM 引用 hallmark 纪律原文 + 工具清单 + 走 design-context gate 三问）
