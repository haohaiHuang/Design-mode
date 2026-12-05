#!/usr/bin/env node
/** design_contrast → CLI：color/background 配对对比度（gate 40-41） */
import { cli, need } from "./cli.mjs";
import { runContrast } from "./core.mjs";

const usage = "node tools/contrast.mjs <file|dir> [--json]";
cli({
  name: "contrast",
  usage,
  supportsJson: true,
  run: (pos) => runContrast({ target: need(pos, 0, usage, "<file|dir>") }),
});
