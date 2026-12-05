# Design-mode 3.2

**English** | [中文](./README.zh.md)

A deterministic frontend product design skill + zero-dependency CLI & pi extension for **Vibe Coding** and UI engineering.

In **3.2**, Design-mode hardens real-world Vibe Coding & prototype handoff workflows with **5 cross-file/regex false-positive fixes**, a **mobile 375px visual truncation & button-wrap gate (`RND-11`)**, **ES Module (`<script type="module">`) guidance**, **native `--json` output across core verification CLIs**, and strict CLI flag documentation to eliminate source-reading token waste.

## What's New in 3.1 – 3.2

- **Cross-File & False-Positive Fixes (3.2 P0)**:
  - `contrast.mjs`: Aggregates CSS custom properties across all scanned files (`tokens.css` + `main.css`, including `@theme` and `:root`), eliminating false `contrast-unverifiable` warnings and catching cross-file contrast failures.
  - `layout.mjs` & `cheat.mjs`: Project-level CSS aggregation for `gate 51` (`overflow-wrap: anywhere`), `gate 34` (`overflow-x: clip`), `CS-3` (`-webkit-font-smoothing: antialiased`), and `CS-7` (`text-wrap: balance`), preventing false positives on `.js`/`.ts` files and split stylesheets.
  - `layout.mjs` `gate 56`: Strips interactive controls (`<form>`, `<button>`, `<select>`, `<nav>`, `<label>`, etc.) before counting Hero narrative words (≤ 25 words).
  - `value-check.mjs`: Exempts `@media (prefers-reduced-motion: reduce)` blocks and `<= 0.1ms` reset declarations (e.g. `0.01ms !important`).
  - `handoff.mjs`: Walks upward to locate the workspace root containing `designs/` when invoked on `designs/<slug>` subdirectories, preventing duplicated `designs/<slug>/...` path resolution errors.
- **Mobile 375px Gate `RND-11` & ESM / Evidence Guards (3.2 P1)**:
  - `design-render.mjs` adds `RND-11`: detects KPI/numeric nodes truncated by `text-overflow: ellipsis` (`scrollWidth > clientWidth + 1`), topbar/toolbar short buttons wrapping across lines (`white-space: nowrap; flex-shrink: 0`), and `file://` `<script type="module">` pages rendering as empty shells (prompting local HTTP serving or static initial DOM).
  - Read-only prototype flows (`fix-existing` / `component-tweak`) forbid pointing `design-render --out` at workspace root `.design-evidence/` (use the default isolated directory or `designs/<slug>/_render/`).
- **Zero-Trial CLI Flags & Native `--json` (3.2 P2)**:
  - `tools/audit.mjs`, `tools/check.mjs`, `tools/contrast.mjs`, and `tools/handoff.mjs` natively support `--json` (`{ tool, code, findings, text }`) with exact text parity when omitted.
  - `skills/design-mode/references/tools.md` lists exact CLI flag signatures and `--json` support, forbidding agents from reading `tools/*.mjs` or `extensions/` source just to guess CLI usage.
- **3.1 Foundations Retained**: `tablet` (`1024×768`) viewport + `RND-10` computed-style value-domain check (`design-render.mjs`), `--tone balanced|expressive` (`tokens.mjs`), `.design/SPEC.md` lightweight contract check (`VS-1..4`), oral aesthetic→parameter lookup (`ui-quickfix.md`), and interactive offline golden slices across all 6 UI kits.

## Core Architecture (3.0–3.2)

- **Primary Vibe Coding Path (`playbooks/vibe-product.md`)**: Sniff the project stack (`package.json`, Tailwind, existing components) → match 1 of 6 built-in Product UI Kits → compile stack-native tokens → write directly into `src/` (with a lightweight ≤40-line `.design/SPEC.md` lock) → verify in a real browser.
- **6 Built-in HTML & App UI Kits (`skills/design-mode/assets/kits/`)**: Ready-to-use interactive architectural slices (`≤200` lines each) with pre-rendered desktop (`1440×900`) & mobile (`375×812`) anchor screenshots, verified for 0 overflow, 0 contrast errors, and 0 value-domain violations:
  - `mobile-app` (Mobile App / H5 Client)
  - `desktop-app` (Desktop / macOS / Electron App)
  - `interactive-html` (Single-Page Interactive HTML Tool / AI Micro-App)
  - `launch-page` (Product Landing / Portfolio / Launch HTML)
  - `editorial-reader` (Longform / Blog / Docs / Editorial HTML Report)
  - `metrics-tracker` (Activity & Telemetry Metrics Tracker)
- **Stack Token Adapters & Brand Accent Injection**: `design_tokens` (`tools/tokens.mjs`) compiles the closed value-domain into `tailwind-v4` (`@theme`), `tailwind-v3`, `shadcn`, or `css`, adds semantic status tokens (`--success`, `--warning`, `--danger`, `--info`, `--focus-ring`, `--z-*`), supports `--tone balanced|expressive`, and computes WCAG-safe `--accent-fg` for any `--accent #HEX`.
- **Cross-Platform Out of the Box**: `install-design-router.sh --all-platforms` ships zero-dependency `tools/` alongside `skills/design-mode/` for Claude Code, Codex, Antigravity, Trae, and pi.

## Core Rules

1. **Do not start over.** If artifacts or a codebase already exist, align with them instead of restarting from step 0.
2. **Closed value domain.** Font sizes, radii, durations, and easings are derived from `tools/lib/value-domain.mjs` (`node tools/tokens.mjs --domain`). Out-of-range values fail `node tools/check.mjs`.
3. **Separate prototype vs. direct-build paths.** Use `vibe-product.md` when actively building inside a frontend codebase; use `fix-existing.md` / `component-tweak.md` when isolated `designs/<slug>/` prototypes are explicitly required; use `audit-only.md` for read-only reviews.
4. **Cap rework at 2 rounds.** Never loop infinitely; stop before round 3 and surface remaining blockers to the user.
5. **No numeric scoring.** Report concrete defects and violated rules/gates—never `X/10` scores.

## Eight Playbooks

| Request Signal | Playbook | Where Output Lands |
| --- | --- | --- |
| Vibe coding a frontend product (app / dashboard / table / settings / docs / landing) | `vibe-product` | Project `src/` + `.design/SPEC.md` |
| "this page is ugly / off" (review only) | `audit-only` | Reply only (0 files touched) |
| Adjust an existing screen in an isolated prototype | `fix-existing` | `designs/<slug>/` |
| Single button / card / color tweak prototype | `component-tweak` | `designs/<slug>/` |
| One-off media deliverable (poster / deck / magazine) | `deliverable` | `designs/<slug>/` |
| Study a reference site or screenshot | `reference-study` | `designs/studies/<slug>-dna.md` |
| Build an isolated static prototype from scratch (fallback) | `greenfield-page` | `designs/<slug>/` |
| Verify spec vs. prototype before dev handoff | `handoff` | `designs/DECISION.md` |

## Tools (11 Extension Tools × Zero-Dependency CLI)

| Tool / CLI | Purpose |
| --- | --- |
| `design_kit` / `node tools/kit.mjs` | Match or inspect the 6 built-in Product UI Kits + golden slices + anchor screenshots |
| `design_tokens` / `node tools/tokens.mjs` | Fetch bucket contract, compile `tailwind-v4`/`tailwind-v3`/`shadcn`/`css`, inject `--accent`, or print `--domain` JSON |
| `design_route` / `node tools/route.mjs` | Route product keywords → matched built-in kit + style buckets + evidence snapshots |
| `design_research` / `node tools/research.mjs` | External fallback research chain (local ledger → refero → web search) |
| `design_lookup` / `node tools/lookup.mjs` | Query the 3D resource registry (`branch × stage`) |
| `design_diversity` / `node tools/diversity.mjs` | Verify 3 candidates span ≥2 style buckets (`dataviz` excluded) with distinct source resources |
| `design_quality` / `node tools/quality.mjs` | Log/query objective source reliability signals |
| `design_audit` / `node tools/audit.mjs <file\|dir> [--json]` | Machine gates + craft + AI-slop (`KS-*`) + motion (`EM-*`) + a11y (`DR-A*`) + contrast (`--json` supported) |
| `design_contrast` / `node tools/contrast.mjs <file\|dir> [--json]` | WCAG 2.1 + APCA contrast scanner with cross-file CSS variable aggregation (`--json` supported) |
| `design_handoff_check` / `node tools/handoff.mjs <designs\|.design> [--project <dir>] [--json]` | Spec vs. prototype consistency verification (`HC-1..HC-9` / `.design/SPEC.md` `VS-1..4`, `--json` supported) |
| `hallmark_study_fetch` / `node tools/study.mjs` | Quick URL → preliminary DNA extraction |
| `node tools/check.mjs <file\|dir> [--json]` | Hard value-domain gate (exits 1 on out-of-range sizes / radii / durations / easings; exempts reduced-motion resets; `--json` supported) |
| `node extensions/design-router/scripts/design-render.mjs <file\|url> [--size desktop,tablet,mobile] [--out <dir>] [--json]` | Real Chromium/CDP verification (`RND-1..11`: overflow, comment breakage, dead tokens, CJK fallback, computed domain, 375px numeric truncation & button wrap, screenshots) |

## Install

```bash
./install-design-router.sh                   # install into pi (extension + tools + skill)
./install-design-router.sh --all-platforms   # distribute skill + zero-dep tools/ to all detected platforms
./install-design-router.sh --with-hallmark   # optional third-party hallmark corpus
```

## Verify

```bash
node extensions/design-router/checks/run-tests.mjs                          # 26 test files, 1161 assertions
node extensions/design-router/scripts/design-render.mjs --selftest          # 89 real-Chrome assertions
```

After editing any file under `skills/design-mode/`, re-run `node extensions/design-router/scripts/build-registry.mjs` to update `tools/data/manifest.json` (`designReferencesHash`).
