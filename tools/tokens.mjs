#!/usr/bin/env node
/** design_tokens → CLI：按桶取 token 契约片段；--domain 输出封闭值域（字号/圆角/时长/曲线） */
import { cli, need, usageError } from "./cli.mjs";
import { runTokens } from "./core.mjs";

const usage =
  "node tools/tokens.mjs <bucket> [--parts color,type,space,shape,motion,components] [--format contract|css|tailwind-v4|tailwind-v3|shadcn] [--accent #HEX] [--tone balanced|expressive] [--semantic] | node tools/tokens.mjs --domain";
cli({
  name: "tokens",
  usage,
  flags: ["parts", "domain", "format", "accent", "semantic", "tone"],
  run: (pos, opts) => {
    if (opts.domain) {
      // --domain 是开关：`--domain minimal` 会被 parseArgs 吃成 flag 值，桶名静默消失——显式报错
      if (opts.domain !== true) usageError("--domain 是开关，不带值（桶名写在 <bucket> 位置参数）");
      if (pos.length) usageError("--domain 不与 <bucket> 同用");
      return runTokens({ domain: true });
    }
    return runTokens({
      bucket: need(pos, 0, usage, "<bucket>"),
      parts: opts.parts,
      format: opts.format,
      accent: opts.accent,
      tone: opts.tone,
      semantic: Boolean(opts.semantic),
    });
  },
});
