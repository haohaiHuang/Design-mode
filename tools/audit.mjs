#!/usr/bin/env node
/** design_audit → CLI：对文件/目录跑机器化 slop gates（只读不改） */
import { cli, need } from "./cli.mjs";
import { runAudit } from "./core.mjs";

const usage = "node tools/audit.mjs <file|dir> [--json]";
cli({
  name: "audit",
  usage,
  supportsJson: true,
  run: (pos) => runAudit({ target: need(pos, 0, usage, "<file|dir>"), cwd: process.cwd() }),
});
