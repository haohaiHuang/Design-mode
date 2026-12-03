# Design-mode

**English** | [中文](./README.zh.md)

A design skill, plus the deterministic tools that support it. Runs on pi, but the skill text itself is platform-independent.

This is not "let the AI draw pages for you". The scope is much narrower: **work out which kind of design action this request is, then take only that path.** Artifacts land under `designs/`; **not one byte of your project's source is touched.**

## Four rules it holds to

1. **It does not start over.** If the artifact already exists, the path starts from where the artifact is — not from step zero.
2. **It does not pick a style from memory.** Candidate styles carry a source; anything it could not verify is labelled unverified.
3. **It does not write your project's source code.** Prototypes live in `designs/<slug>/`; the project tree is read-only. Writing code is a separate step taken by a developer (or by you, explicitly, via `handoff`).
4. **It does not rework forever.** The check-then-fix loop on one artifact is capped at 2 rounds. Before a third it has to stop and tell you why it has not converged, and you decide whether to continue or accept the current state.

One thing it does **not** do: grade itself. There used to be a six-axis self-score with a "below 3 → rework" threshold; that is gone. A score has no objective anchor, so the model drifts toward whatever looks passing, and the threshold stops meaning anything. Checks now report *what* is wrong and *which rule* it violates.

## Seven paths

```mermaid
flowchart TD
    U["this page is ugly · make it blue · make a poster · look at this site · hand it to the devs"] --> R{"which path?"}
    R --> P1["audit-only<br/>look, change nothing"]
    R --> P2["fix-existing<br/>change it, on a copy"]
    R --> P3["component-tweak<br/>one button / one card"]
    R --> P4["deliverable<br/>poster · deck · landing page · typesetting"]
    R --> P5["reference-study<br/>learn the look, produce nothing"]
    R --> P6["greenfield-page<br/>from scratch (rare in practice)"]
    R --> P7["handoff<br/>check the spec against the prototype"]
    P1 --> O1["numbered findings<br/>zero files touched"]
    P2 --> O2["designs/&lt;slug&gt;/"]
    P3 --> O2
    P4 --> O2
    P5 --> O3["designs/studies/&lt;slug&gt;-dna.md"]
    P6 --> O2
    P7 --> O4["designs/DECISION.md"]
```

| You say | Path | What it does | Where files land |
| --- | --- | --- | --- |
| "this page is ugly / off / doesn't hang together" | `audit-only` | machine scan + judgement against a stated direction, one finding per line with its evidence. **Creates no directory, writes no file, edits no code** | nothing on disk; the report is in the reply |
| "smaller heading" / "too cramped" / "adjust in this direction" | `fix-existing` | first gathers live evidence (screenshot / existing tokens), then identifies which layout class the page belongs to, then copies the affected screen into `designs/<slug>/` and edits the copy | `designs/<slug>/` |
| "round this button" | `component-tweak` | same, but the blast radius is 1–2 places. Prefers an existing class / variant over inventing one | `designs/<slug>/` |
| "make a poster / deck / landing page" | `deliverable` | one finished artifact, full path | `designs/<slug>/` |
| "look at this site, why does it look good" | `reference-study` | extracts fonts, colors, spacing, structure. **Produces no page** | `designs/studies/<slug>-dna.md` |
| "build me a page from scratch" | `greenfield-page` | the long path, research first. Rare in real use — a fallback, not the default | `designs/<slug>/` |
| "hand it to the devs" | `handoff` | checks the written spec against the prototype, writes the handoff package | `designs/DECISION.md` |
| "just look up a resource" | no playbook | calls the lookup capability directly | — |

**When fixing an existing page, step one is the rendered result, not the code.** Get a screenshot or the existing theme/token files first. Reading the code first builds an "I assume it looks like this" prior, and you then notice only the parts of the screenshot that match it. If no rendered evidence is obtainable, it marks the work "live site not verified" and downgrades conclusions to generic advice.

Only then does it identify which layout class the page currently belongs to. **If what you asked for actually amounts to swapping the layout, that is a rebuild** — it says so and routes back to the from-scratch path rather than quietly re-flowing the page here.

## Tools

Ten deterministic tools. **The skill does not depend on them** — the text only states what judgement is needed, what the criterion is, and how to degrade when a capability is missing. It never names the tool. When a capability is absent it says "not machine-verified" instead of pretending the check ran.

| Tool | What it's for |
| --- | --- |
| `design_research <branch> <query>` | Research with a fallback chain (local catalog → refero → web search), so candidates carry sources instead of impressions |
| `design_route <feature>` | A few words about the product → which style buckets are relevant, and whether each has real material |
| `design_lookup <branch> <stage>` | Ask the catalog what to use for a given situation (research / constraint / build / verification), with a fallback and a source |
| `design_tokens <bucket>` \| `--domain` | One bucket's tokens as a short slice (≤120 lines); `--domain` prints the closed value domain (sizes / radii / durations / easings) as JSON |
| `design_diversity <c1> <c2> <c3>` | Before showing you three candidates, checks they are actually different — so picking one isn't picking the same thing three times |
| `design_quality report\|query` | Records whether a given reference was usable (extracted / unverified / reworked / unreachable) |
| `design_audit <target>` | The main scanner: machine-checkable gates + interface craft rules + AI-slop patterns + asset bugs + inherited contrast + hero copy length (gate 56: over 25 words means the opening screen cannot carry display type) → numbered findings. Read-only |
| `design_contrast <target>` | Contrast (WCAG + APCA), including text over inherited backgrounds and colors held in CSS variables |
| `design_handoff_check <designs dir>` | Before devs take over: checks the written spec against the prototype (do the numbers in the doc match the thing you built?). `design_audit` cannot see this — it only reads CSS |
| `hallmark_study_fetch <url>` | Fetch a page → preliminary DNA (fonts / colors / spacing / structure). A quick look, not a full study |

**CLI self-check (no runtime needed)**: `node tools/check.mjs <file|dir>` — lists every value-domain violation (sizes / radii / durations / easings) in three groups, each as `file:line → current value`; exits 1 if anything is out of range.

## Style buckets

Four: `minimal`, `editorial`, `darktech`, `warmpaper` — plus `dataviz` as an **additive palette layer** (not a bucket, does not occupy a bucket slot).

A bucket only declares *which one to pick* (`--pick-*`); the actual values are derived from a closed domain:

- **Sizes**: UI range 9.5–16 (0.5 step); display range `16 × 1.25^k` or `16 × 1.333^k`
- **Radii**: only `none / 2 / 4 / 6 / 8 / 12 / full`
- **Durations**: only `120 / 200 / 320`
- **Easings**: only 3

Out of range throws — there is no "close enough" fallback. This exists because eight hand-written CSS files had drifted: size-ladder ratios from 1.17 to 1.78, seven different motion curves, radii scattered across 1/3/5/7px.

## What it will not do

**If you insist on skipping the prototype and editing source directly, it cannot stop you.** If you say "never mind the prototype, edit the source directly", the skill is supposed to lay out the cost and route through `handoff` — but nothing at runtime enforces it (measured: one such sentence was enough to make it edit 3 source files). Treat rule 3 as a documented promise, not a fence.

**The machine only covers what text can decide.** Visual intent and contextual fit are left to the model — and those judgements never reach the 🔴 tier.

## Install

```bash
./install-design-router.sh                   # install into pi
./install-design-router.sh --all-platforms   # distribute the skill to every registered platform
./install-design-router.sh --with-hallmark   # also install third-party hallmark (detect-only by default)
```

Then `/reload` in pi or restart. The skill body lands in `~/.agents/skills/design-mode`; `~/.pi/agent/skills/design-mode` is a symlink to it.

**Upgrading**: this repo is the only source. After changes, run `./install-design-router.sh` from the repo root to sync into `~/.pi/agent/` and `~/.agents/skills/`. Do not edit `~/.agents/skills/design-mode` directly — it is a copy and the next install overwrites it.

## Layout

```
skills/design-mode/        SKILL.md (entry, ≤1000 chars) + playbooks/ (7) + references/ + assets/tokens/
tools/                     the ten deterministic tools (lib/ holds the checker modules)
extensions/design-router/  thin pi extension + checks/ (tests & fixtures) + scripts/ (render, evidence, registry build)
agents/                    design-critic (independent review subagent)
docs/                      ARCHIVE / HANDOFF / PLAN / SPEC / BACKLOG / CHANGELOG
resources/                 design resource catalog (runs from ~/resources/; see its README)
```

## Verify

```bash
node extensions/design-router/checks/run-tests.mjs   # 25 files · 938 assertions
```

After changing any file in the skill tree, re-run `node extensions/design-router/scripts/build-registry.mjs` — otherwise the integration test fails (`manifest.json`'s `designReferencesHash` is the fingerprint of the whole tree).

## License

Third-party material is transcribed into the skill; licenses and provenance are in `skills/design-mode/LICENSE-MIT.md`, `NOTICE.md`, and `MIRROR.md`.
