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

/** 极简参数解析：位置参数 + `--flag value` / `--flag=value` / `--flag` */
export function parseArgs(argv) {
  const pos = [];
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      pos.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    if (eq !== -1) {
      opts[a.slice(2, eq)] = a.slice(eq + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      opts[a.slice(2)] = argv[++i];
    } else {
      opts[a.slice(2)] = true;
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
 * 命令入口。run(pos, opts) 返回 core 的 { texts, details, code }。
 * 未知 --选项一律报用法错误：命令行的选项面就是文档面，静默忽略会让人以为生效了。
 */
export function cli({ name, usage, flags = [], run }) {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(`用法: ${usage}\n`);
    return;
  }
  (async () => {
    try {
      const { pos, opts } = parseArgs(argv);
      for (const k of Object.keys(opts)) {
        if (!flags.includes(k)) usageError(`未知选项 --${k}`);
      }
      const result = await run(pos, opts);
      const text = result.texts.join("");
      process.stdout.write(text.endsWith("\n") ? text : text + "\n");
      process.exitCode = result.code ?? 0;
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
