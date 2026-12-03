#!/usr/bin/env node
/** design_contrast → CLI：color/background 配对对比度（gate 40-41） */
import { cli, need } from "./cli.mjs";
import { runContrast } from "./core.mjs";

cli({
  name: "contrast",
  usage: "node tools/contrast.mjs <file|dir>",
  run: (pos) => runContrast({ target: need(pos, 0, "node tools/contrast.mjs <file|dir>", "<file|dir>") }),
});
