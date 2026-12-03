#!/usr/bin/env node
/** hallmark_study_fetch → CLI：URL 抓取 → DNA 草稿 */
import { cli, need } from "./cli.mjs";
import { runStudy } from "./core.mjs";

const usage = "node tools/study.mjs <http(s) URL>";
cli({
  name: "study",
  usage,
  run: (pos) => runStudy({ url: need(pos, 0, usage, "<URL>") }),
});
