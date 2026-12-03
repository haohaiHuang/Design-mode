# 工具与数据源

## 确定性工具（pi extension `design-router`）

| 工具 | 用途 | 在哪一步 |
|---|---|---|
| `design_route <特征>` | 需求特征 → 推荐风格桶组合 + 桶健康度（空桶带查询指引） | 环节 1 第一步 |
| `design_research <branch> <query>` | 调研退化链：本地台账 → refero 探测 → web 搜索，带证据来源 | 环节 1 |
| `design_lookup` | 资源三维索引查询（角色 × 形态 × 层级），输出桶 + 质量等级，差质沉底 | 环节 1 / 纯查询 |
| `design_tokens <bucket> [--parts]` | 取单桶 token 契约片段（≤120 行），不读整个 CSS | 环节 2 |
| `design_diversity c1 c2 c3` | 3 候选差异度机器校验（色相 / 字体 / 来源桶） | 环节 1 收尾 |
| `design_audit <目标>` | 机器化反模式扫描（Hallmark 可机器化 gate + 环节 4 扫描 + kill-ai-slop 子集） | 环节 4 |
| `design_contrast <目标>` | WCAG 对比度（含继承链配对、ink-on-ink） | 环节 4 |
| `design_handoff_check <designs>` | 交付物自洽核对 HC-1~HC-9 | 转开发前 |
| `design_quality report\|query` | 质量信号记账（本地文件，不入 git） | 任务收尾 |
| `hallmark_study_fetch <url>` | URL → DNA 快验（字体 / 色值 / 间距 / 结构信号） | reference-study |

**验证升级**：`dembrandt <url> --design-md --save-output`（全局 npm CLI，真浏览器渲染，产精确计算值 + 规范 DESIGN.md）—— `hallmark_study_fetch` 快验不够时用。

## 数据源

- 资源台账（个人）：`~/resources/design-references.md`
- 资源三维索引：`references/registry.md`（生成物 `data/registry.json`，**禁止手改**）
- 环节操作手册：`references/workflow.md`
- 桶契约：`assets/tokens/<bucket>.css`（5 份：4 桶 + dataviz 配色层；37 变量 + `.ds-btn` / `.ds-card` / `.ds-field`）+ `assets/signature.json`（5 份 × 字体对 / 色派 / 留白档 / 标志手法 + 可测特征）。**CSS 只声明 `--pick-*` 推导参数**，字号 / 圆角 / 时长 / 曲线由 `tools/lib/value-domain.mjs` 的封闭值域算出（`node tools/tokens.mjs --domain` 可读）
- 上游基线：`MIRROR.md`（每个抄入文件的来源与指纹）

## 依赖分层

① **判断**（本 skill）随技能树走，缺了就是技能不完整；② **执行能力**（浏览器 / 视觉直读 / token 萃取 / PDF 校验）是机器能力，缺失时**不得声称"渲染核对通过"**，只能标"未核对"；③ **形态适配**（文档排版 / PPT / 插画）可选，缺失时手写 HTML 并**声明形态降级**。

**引用能力，不引用技能名** —— 名字会变（停更 / 改名 / 下架），能力不会。资源名单的真源是 `registry.md`。
