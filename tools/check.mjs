#!/usr/bin/env node
/** 值域越界自检 → CLI：字号 / 圆角 / 时长与曲线（只读不改，可独立跑） */
import { cli, need } from "./cli.mjs";
import { runCheck } from "./core.mjs";

const usage = "node tools/check.mjs <file|dir> [--json]";

cli({
  name: "check",
  usage,
  supportsJson: true,
  run: (pos) => runCheck({ target: need(pos, 0, usage, "<file|dir>") }),
});
