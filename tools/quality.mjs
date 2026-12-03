#!/usr/bin/env node
/** design_quality → CLI：来源质量信号记录/查询（写 ~/.pi/design-router-quality.json） */
import { cli, need } from "./cli.mjs";
import { runQuality } from "./core.mjs";

const usage = "node tools/quality.mjs report <slug> --quality 优|良|中|差 [--reason ...]\n       node tools/quality.mjs query <slug|all>";
cli({
  name: "quality",
  usage,
  flags: ["quality", "reason"],
  run: (pos, opts) =>
    runQuality({
      action: need(pos, 0, usage, "report|query"),
      slug: need(pos, 1, usage, "<slug>"),
      quality: opts.quality,
      reason: opts.reason,
    }),
});
