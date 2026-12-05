#!/usr/bin/env node
/** design_handoff_check → CLI：交付物一致性机械核对（HC-1~HC-9 / .design/SPEC.md VS-1~VS-4） */
import { cli, need } from "./cli.mjs";
import { runHandoff } from "./core.mjs";

const usage = "node tools/handoff.mjs <designs 或 .design 目录> [--project <原项目目录>] [--json]";
cli({
  name: "handoff",
  usage,
  flags: ["project"],
  supportsJson: true,
  run: (pos, opts) => runHandoff({ target: need(pos, 0, usage, "<designs 或 .design 目录>"), project: opts.project }),
});
