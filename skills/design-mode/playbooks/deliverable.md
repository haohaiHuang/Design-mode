# deliverable — 一次性交付物

**何时**：海报 / 杂志封面插图 / PPT / 落地页 / 文档排版 —— 从零交付一件成品。
**落点**：`designs/<slug>/`（文书 + 原型）。**只有要转开发时**才在同级建 `project/`，并转 `handoff.md`。

## 步骤

| 环节 | 动作 |
|---|---|
| 0 意图 | 读 `references/ask-protocol.md` 对应行，**一次问完（≤3 问）**：媒介 / 尺寸或开本 / 渠道 / 内容量。风格方向开放时必须问一次，并附参考库候选 |
| 1 调研 | 需求路由（风格桶组合）→ 参考调研（带证据来源）。任一能力不可用 → 自行检索并声明「未经工具校验」。海报加 `references/poster-compositions.md`（内容量 × 情绪选主构图）。候选 2–3 个、≥2 个不同桶、差异度校验 PASS 后才给用户挑 |
| 2 约束 | 候选 → ≤10 条**带来源**的约束：配色字体引桶契约（无能力时直引 `assets/tokens/<bucket>.css`），禁忌先读 `references/anti-patterns.md` 转译进来（前置防线，不是产出后再打回） |
| 3 产出 | 严格按约束。产出前逐项过六个检查维度，**每维只列具体问题，不打分**（`references/stages.md` 环节 3 行） |
| 4 校验 | 机器扫描 + genre 豁免（`genre-exemptions.md`）+ slop 自查（`slop-test.md`）+ 独立评审；分档见 `verdict-tiers.md`；轮次上限见铁律 13 |

## 读

`ask-protocol.md` → `stage-map.md`（B 分支表）→ `stages.md`（环节行）→ `poster-compositions.md` / `anti-patterns.md` / `slop-test.md`（按需，每环节 ≤3 个文件）。出品牌 Logo/图形时 `brand-mark.md`；要写规范文档时 `tools.md` 的降级链。大文件用 `grep -n` 取片段，不整读。

## 不做

不从零发明配色（用桶契约）；不跳过用户选型直接产出；交付物不散落在仓库根目录；不为了"丰富"堆装饰。
