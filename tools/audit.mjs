#!/usr/bin/env node
/** design_audit → CLI：对文件/目录跑机器化 slop gates（只读不改） */
import { cli, need } from "./cli.mjs";
import { runAudit } from "./core.mjs";

cli({
  name: "audit",
  usage: "node tools/audit.mjs <file|dir>",
  run: (pos) => runAudit({ target: need(pos, 0, "node tools/audit.mjs <file|dir>", "<file|dir>"), cwd: process.cwd() }),
});
