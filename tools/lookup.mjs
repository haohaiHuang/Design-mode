#!/usr/bin/env node
/** design_lookup → CLI：按分支×环节查资源注册表 */
import { cli, need } from "./cli.mjs";
import { runLookup } from "./core.mjs";

const usage = "node tools/lookup.mjs <branch> <stage>";
cli({
  name: "lookup",
  usage,
  run: (pos) => runLookup({ branch: need(pos, 0, usage, "<branch>"), stage: Number(need(pos, 1, usage, "<stage>")) }),
});
