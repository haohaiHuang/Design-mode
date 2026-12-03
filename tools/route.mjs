#!/usr/bin/env node
/** design_route → CLI：需求特征 → 风格桶组合 */
import { cli, need } from "./cli.mjs";
import { runRoute } from "./core.mjs";

const usage = "node tools/route.mjs <关键词>";
cli({
  name: "route",
  usage,
  run: (pos) => runRoute({ query: need(pos, 0, usage, "<关键词>（含空格请加引号）") }),
});
