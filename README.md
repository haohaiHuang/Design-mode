# Design-mode 3.0

**English** | [中文](./README.zh.md)

A deterministic frontend product design skill + zero-dependency CLI & pi extension for **Vibe Coding** and UI engineering.

In **3.0**, Design-mode shifts from a heavyweight "external research + static sandbox first" agency flow to **Vibe Coding Guardrails**: built-in product UI skeletons, Tailwind/shadcn token compilation, realism & 5-state completeness rules, and real headless-browser DOM verification (`design-render`).

## What changed in 3.0

- **Primary Vibe Coding Path (`playbooks/vibe-product.md`)**: Sniff the project stack (`package.json`, Tailwind, existing components) → match 1 of 6 built-in Product UI Kits → compile stack-native tokens → write directly into `src/` (with a lightweight `.design/SPEC.md` lock) → verify in a real browser. No mandatory 3-round Q&A or external web scraping before the first pixel renders.
- **6 Built-in HTML & App UI Kits (`skills/design-mode/assets/kits/`)**: Ready-to-use architectural slices (`≤200` lines each) with pre-rendered desktop (`1440×900`) & mobile (`375×812`) anchor screenshots, verified for 0 overflow, 0 contrast errors, and 0 value-domain violations:
  - `mobile-app` (Mobile App / H5 Client)
  - `desktop-app` (Desktop / macOS / Electron App)
  - `interactive-html` (Single-Page Interactive HTML Tool / AI Micro-App)
  - `launch-page` (Product Landing / Portfolio / Launch HTML)
  - `editorial-reader` (Longform / Blog / Docs / Editorial HTML Report)
  - `metrics-tracker` (Activity & Telemetry Metrics Tracker)
- **Stack Token Adapters & Brand Accent Injection**: `design_tokens` (`tools/tokens.mjs`) now compiles the closed value-domain into `tailwind-v4` (`@theme`), `tailwind-v3`, `shadcn`, or `css`, adds semantic status tokens (`--success`, `--warning`, `--danger`, `--info`, `--focus-ring`, `--z-*`), and computes WCAG-safe `--accent-fg` for any `--accent #HEX`.
- **Cross-Platform Out of the Box**: `install-design-router.sh --all-platforms` now ships the zero-dependency `tools/` alongside `skills/design-mode/` so Claude Code, Codex, Antigravity, Trae, and pi all have full deterministic CLI support (`node tools/kit.mjs`, `audit.mjs`, `check.mjs`, `tokens.mjs`).
- **Consistency & Bug Fixes**: Removed contradictory `Score /10` prompts from `design-critic` and `workflow.md` (strictly enforcing Iron Rule 14: no numeric self-scoring), fixed `design_diversity` bucket-vs-resource checking (`dataviz` excluded from bucket count), exposed `domain` in pi `design_tokens` schema, and cleaned up stale host paths and dangling doc links.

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
| `design_audit` / `node tools/audit.mjs` | Machine gates + craft + AI-slop (`KS-*`) + motion (`EM-*`) + a11y (`DR-A*`) + contrast |
| `design_contrast` / `node tools/contrast.mjs` | WCAG 2.1 + APCA contrast scanner |
| `design_handoff_check` / `node tools/handoff.mjs` | Spec vs. prototype consistency verification (`HC-1..HC-9`) |
| `hallmark_study_fetch` / `node tools/study.mjs` | Quick URL → preliminary DNA extraction |
| `node tools/check.mjs <file\|dir>` | Hard value-domain gate (exits 1 on out-of-range sizes / radii / durations / easings) |
| `node extensions/design-router/scripts/design-render.mjs <file\|url>` | Real Chromium/CDP verification (`RND-1..9`: overflow, comment breakage, dead tokens, CJK fallback, screenshots) |

## Install

```bash
./install-design-router.sh                   # install into pi (extension + tools + skill)
./install-design-router.sh --all-platforms   # distribute skill + zero-dep tools/ to all detected platforms
./install-design-router.sh --with-hallmark   # optional third-party hallmark corpus
```

## Verify

```bash
node extensions/design-router/checks/run-tests.mjs
```

After editing any file under `skills/design-mode/`, re-run `node extensions/design-router/scripts/build-registry.mjs` to update `tools/data/manifest.json` (`designReferencesHash`).
