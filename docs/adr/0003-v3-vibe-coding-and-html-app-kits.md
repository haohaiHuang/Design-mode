# Design-mode 3.0：面向 Vibe Coding 的 HTML 与 App 套件及栈适配

---
status: accepted
date: 2026-12-03
supersedes: 仅依赖外网调研 + 静态 designs/<slug>/ 沙盒的前置审批流
---

## 背景

对 `v1.3.1` 全仓审计后确认两点结构性矛盾：
1. 原工作流假设「设计先于代码、产物落在 `designs/` 静态 HTML 原型」，每次开工要先走 3 轮问询、外网调研与约束确认，在 Vibe Coding 场景下阻力过大，易被用户一句话绕过直接改源码。
2. 即使转向 Vibe Coding 产品开发，若内置套件偏重 `workbench / dashboard / data-crud / settings-flow` 等企业后台形态，与作者个人高频构建 **HTML 页面与客户端 App（移动端/桌面端）** 的实际需求不匹配。

## 决策

1. **新增主路径 `playbooks/vibe-product.md`**：先嗅探当前项目栈 → 命中内置 6 套产品套件之一 → 编译栈原生 Token → 直接写项目源码（配工作区内 `<40` 行 `.design/SPEC.md`）+ 真实感与五态完整性 → 跑 `audit` / `check` / `design-render` 闭环（仍保持 ≤ 2 轮止损与禁打分）。原有 `audit-only`、`fix-existing`、`component-tweak`、`deliverable`、`reference-study`、`greenfield-page`、`handoff` 全部保留。
2. **内置 6 套 HTML & App 套件（`skills/design-mode/assets/kits/`）**：
   - `mobile-app`（移动端 App / H5 客户端）
   - `desktop-app`（桌面 / Mac 客户端应用）
   - `interactive-html`（单页 HTML 工具 / AI 微应用）
   - `launch-page`（产品官网 / 作品集 / 落地页）
   - `editorial-reader`（长文 / 博客 / 文档与 HTML 报告）
   - `metrics-tracker`（数据统计 / 追踪面板）
   每套由 `kit.json` + ≤200 行 `slice.html` + 真实 Chromium 预渲染的 `anchor.{desktop,mobile}.png` 组成，且全部通过 `check.mjs`、`audit.mjs`、`contrast.mjs` 与 `design-render.mjs`（`RND-1..9` 0 error / 0 warn）。
3. **栈原生 Token 编译与品牌主色自动对色**：`design_tokens`（`tools/tokens.mjs`）新增 `--format css|tailwind-v4|tailwind-v3|shadcn`、`--semantic`（状态色/焦点环/z-index）、`--accent #HEX`（自动计算合规 `--accent-fg`）以及 pi 侧 `domain` 参数。
4. **跨平台零依赖分发**：`install-design-router.sh --all-platforms` 连同 `tools/` 一并同步到各平台，`findAssetsDir()` 改为仓库相对路径优先于全局 `~/.agents/` 副本，避免本地开发被旧安装态抢占。
