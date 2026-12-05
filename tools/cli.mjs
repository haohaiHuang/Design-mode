/**
 * tools/cli.mjs — 命令行外壳（零依赖）
 *
 * 约定（十个命令共用，脚本可直接依赖）：
 *   · stdout 只放能力输出原文（就是 pi 工具里看到的文本），末尾补一个换行
 *   · 退出码 0 = 跑完且无 error 级问题；1 = 有 error 级问题 / 判定 FAIL / 参数或读取错误；
 *     2 = 用法错误（缺参数、未知 --选项、非法取值）
 *   · 诊断信息走 stderr，不污染 stdout
 */

export class UsageError extends Error {}

/** 用法错误 = 退出码 2（与 design-render 的 0/1/2 约定一致） */
export function usageError(message) {
  throw new UsageError(message);
}

/** 极简参数解析：位置参数 + `--flag value` / `--flag=value` / `--flag`；booleanFlags 为开关参数，不吞下一个位置参数 */
export function parseArgs(argv, booleanFlags = []) {
  const pos = [];
  const opts = {};
  const boolSet = new Set(booleanFlags);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      pos.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    if (eq !== -1) {
      const k = a.slice(2, eq);
      const v = a.slice(eq + 1);
      opts[k] = boolSet.has(k) ? v !== "false" && v !== "0" : v;
    } else {
      const k = a.slice(2);
      if (!boolSet.has(k) && i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
        opts[k] = argv[++i];
      } else {
        opts[k] = true;
      }
    }
  }
  return { pos, opts };
}

/** 取第 i 个位置参数，缺失即用法错误 */
export function need(pos, i, usage, label) {
  if (pos[i] === undefined) usageError(`缺少参数 ${label}`);
  return pos[i];
}

/**
 * 命令入口。run(pos, opts) 返回 core 的 { texts, details, code, findings? }。
 * 未知 --选项一律报用法错误：命令行的选项面就是文档面，静默忽略会让人以为生效了。
 * supportsJson=true 时原生支持 --json 输出结构化 { tool, code, findings, text }。
 */
export function cli({ name, usage, flags = [], booleanFlags = [], supportsJson = false, run }) {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(`用法: ${usage}\n`);
    return;
  }
  const allowedFlags = supportsJson && !flags.includes("json") ? [...flags, "json"] : flags;
  const boolFlags = supportsJson && !booleanFlags.includes("json") ? [...booleanFlags, "json"] : booleanFlags;
  (async () => {
    try {
      const { pos, opts } = parseArgs(argv, boolFlags);
      for (const k of Object.keys(opts)) {
        if (!allowedFlags.includes(k)) usageError(`未知选项 --${k}`);
      }
      const result = await run(pos, opts);
      const text = result.texts.join("");
      const code = result.code ?? 0;
      if (supportsJson && opts.json) {
        process.stdout.write(
          JSON.stringify({ tool: name, code, findings: result.findings ?? [], text }, null, 2) + "\n",
        );
      } else {
        process.stdout.write(text.endsWith("\n") ? text : text + "\n");
      }
      process.exitCode = code;
    } catch (e) {
      if (e instanceof UsageError) {
        process.stderr.write(`用法错误：${e.message}\n用法: ${usage}\n`);
        process.exitCode = 2;
      } else {
        process.stderr.write(`${name}: ${e?.stack || e}\n`);
        process.exitCode = 1;
      }
    }
  })();
}
