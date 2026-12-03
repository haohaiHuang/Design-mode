#!/usr/bin/env node
/** design_diversity → CLI：3 候选差异度机器检查（PASS 退出 0，FAIL 退出 1） */
import { cli, need } from "./cli.mjs";
import { runDiversity } from "./core.mjs";

const usage = "node tools/diversity.mjs <c1> <c2> <c3>";
cli({
  name: "diversity",
  usage,
  run: (pos) =>
    runDiversity({ c1: need(pos, 0, usage, "<c1>"), c2: need(pos, 1, usage, "<c2>"), c3: need(pos, 2, usage, "<c3>") }),
});
