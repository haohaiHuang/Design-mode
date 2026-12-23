#!/usr/bin/env node
/** design_kit → CLI：匹配/读取内置 6 套前端产品 UI 套件 */
import { cli } from "./cli.mjs";
import { runKit } from "./core.mjs";

const usage = "node tools/kit.mjs [<kit-id>] [--query <需求>] [--slice]";
cli({
  name: "kit",
  usage,
  flags: ["query", "slice"],
  booleanFlags: ["slice"],
  run: (pos, opts) =>
    runKit({
      id: pos[0],
      query: typeof opts.query === "string" ? opts.query : undefined,
      slice: Boolean(opts.slice),
    }),
});
