#!/usr/bin/env node
/** design_research → CLI：环节 1 退化链调研（本地台账 → refero → tvly） */
import { cli, need } from "./cli.mjs";
import { runResearch } from "./core.mjs";

const usage = "node tools/research.mjs <branch> <关键词>";
cli({
  name: "research",
  usage,
  run: (pos) => runResearch({ branch: need(pos, 0, usage, "<branch>"), query: need(pos, 1, usage, "<关键词>（含空格请加引号）") }),
});
