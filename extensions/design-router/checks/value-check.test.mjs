/**
 * checks/value-check.test.mjs — 值域越界自检的 CLI 边界回归（零浏览器 · 只读 · 不联网）
 *
 * 运行: checks/run-tests.mjs 收录（也可单跑 node checks/value-check.test.mjs）
 *
 * 为什么有这一份：`node tools/check.mjs` 是"细节质量差"从感觉变成数字的那条命令。
 * 它一旦静默漏报（值域读错、var() 解析断链）或误报（合法产物一堆噪音），
 * 后面所有"产物有没有变好"的比较都是假的。所以两个方向都钉住：
 *   V-1 越界样例：三类分组计数 + 逐条 `文件:行 → 当前值`（含 var() 间接越界）
 *   V-2 全合法样例：零越界、零噪音、退出码 0
 *   V-3 缺参数 = 退出码 2；目标不存在 = 退出码 1 + 明确提示（不静默通过）
 *   V-4 有越界 = 退出码 1（可直接当 CI 门禁）；同输入两次输出字节相同
 *
 * 口径：只走 CLI 边界（spawnSync + stdout + 退出码），不 import tools/ 内部实现。
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../../..");
const CLI = join(REPO, "tools/check.mjs");
const FIX = join(HERE, "fixtures/value-check");
const OFF = join(FIX, "off-domain.html");
const CLEAN = join(FIX, "clean.html");

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

const run = (...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd: REPO });
  return { code: r.status, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
};

// ───────────────────────── V-3：缺参数 / 目标不存在 ─────────────────────────
const noArg = run();
check(noArg.code === 2, `V-3 缺参数退出码 2（实际 ${noArg.code}）`);
check(noArg.out === "", "V-3 缺参数不往 stdout 写东西");
check(/缺少参数/.test(noArg.err) && /check\.mjs/.test(noArg.err), "V-3 缺参数给出「缺少参数」+ 用法（stderr）");

const missing = run(join(FIX, "does-not-exist.html"));
check(missing.code === 1, `V-3 目标不存在退出码 1（实际 ${missing.code}）`);
check(/目标不存在/.test(missing.out), "V-3 目标不存在给出明确提示（不静默通过）");

// ───────────────────────── V-1：越界样例 ─────────────────────────
const off = run(OFF);
check(off.code === 1, `V-1 有越界退出码 1（实际 ${off.code}）`);

// 三类分组的计数各自可辨，不混成一个总数
check(/^字号越界 3 处/m.test(off.out), "V-1 字号组单独成段且计数=3");
check(/^圆角越界 3 处/m.test(off.out), "V-1 圆角组单独成段且计数=3");
check(/^时长与曲线越界 4 处/m.test(off.out), "V-1 时长与曲线组单独成段且计数=4");
check(/^共 10 处越界（字号 3 \/ 圆角 3 \/ 时长与曲线 4）$/m.test(off.out), "V-1 末尾总计分行列出三类，不混算");

// 每条越界都到 `文件:行号 → 当前值`
const REL = "extensions/design-router/checks/fixtures/value-check/off-domain.html";
const EXPECTED = [
  `${REL}:14 → 13.7px`, // 字号裸值
  `${REL}:19 → 1rem`, // 字号非 px 单位
  `${REL}:29 → var(--step-bad) = 13.7px`, // 字号经 var()：解析路径不能静默跳过
  `${REL}:15 → 5px`, // 圆角裸值
  `${REL}:25 → var(--radius-bad) = 5px`, // 圆角经 var()
  `${REL}:31 → 3px`, // 行内 style="…"：值到引号为止（曾把 `3px">x</div>` 整段当值）
  `${REL}:16 → 400ms`, // 时长四档之外
  `${REL}:16 → ease-in`, // 曲线不在允许集
  `${REL}:22 → 未声明曲线 → 浏览器默认 ease`, // 留了浏览器默认
  `${REL}:26 → 250ms`, // 时长经 var()
];
for (const line of EXPECTED) check(off.out.includes(line), `V-1 命中 ${line}`);

// ───────────────────────── V-2：全合法样例 ─────────────────────────
const clean = run(CLEAN);
check(clean.code === 0, `V-2 合法产物退出码 0（实际 ${clean.code}）`);
check(clean.out.startsWith("✅"), "V-2 合法产物以 ✅ 开头");
check(!clean.out.includes("→"), "V-2 合法产物零越界、不产生噪音");
check(/字号 0 \/ 圆角 0 \/ 时长与曲线 0/.test(clean.out), "V-2 三类计数都为 0");

// 反空泛：合法样例里真的有字号/圆角/动效声明（否则"零越界"是因为没东西可查）
const cleanText = readFileSync(CLEAN, "utf8");
check(
  /font-size\s*:/.test(cleanText) && /border-radius\s*:/.test(cleanText) && /transition\s*:/.test(cleanText),
  "V-2 合法样例含 font-size / border-radius / transition（零越界不是空跑）",
);
check(/var\(/.test(cleanText), "V-2 合法样例含 var() 引用（token 引用不得被误报）");
check(
  /cubic-bezier\(0\.70,/.test(cleanText),
  "V-2 合法样例含补零曲线（0.70 与 0.7 同一条，不得误报）",
);

// ───────────────────────── V-4：目录输入 + 确定性 ─────────────────────────
const dir = run(FIX);
check(dir.code === 1, `V-4 目录输入有越界退出码 1（实际 ${dir.code}）`);
check(/扫描 2 个文件/.test(dir.out), "V-4 目录输入递归收集到 2 个文件");
check(dir.out.includes(`${REL}:14 → 13.7px`), "V-4 目录输入命中同一批越界项（含 off-domain.html）");

const again = run(OFF);
check(again.out === off.out, "V-4 同输入两次输出字节相同（确定性）");

// ───────────────────────── V-5：减动效复位豁免（正/反例）─────────────────────────
{
  const tmp = mkdtempSync(join(tmpdir(), "vc-reduced-"));
  try {
    const okCss = join(tmp, "reduced-ok.css");
    writeFileSync(
      okCss,
      [
        ".btn { transition: opacity 120ms cubic-bezier(0.16, 1, 0.3, 1); }",
        ".reset { transition-duration: 0.01ms !important; }",
        "@media (prefers-reduced-motion: reduce) {",
        "  *, *::before, *::after {",
        "    animation-duration: 0.01ms !important;",
        "    transition-duration: 0.01ms !important;",
        "    transition: opacity 1ms ease;",
        "  }",
        "}",
      ].join("\n"),
    );
    const okRes = run(okCss);
    check(okRes.code === 0, `V-5 合法减动效复位（prefers-reduced-motion: reduce + 0.01ms）退出码 0（实际 ${okRes.code}）`);
    check(okRes.out.startsWith("✅"), "V-5 合法减动效复位零越界");

    const badCss = join(tmp, "reduced-bad.css");
    writeFileSync(
      badCss,
      [
        "@media (prefers-reduced-motion: reduce) {",
        "  * { transition-duration: 0.01ms !important; }",
        "}",
        "@media (prefers-reduced-motion: no-preference) {",
        "  .card { transition: opacity 400ms ease-in; }",
        "}",
        ".slow { transition-duration: 0.5ms; }",
      ].join("\n"),
    );
    const badRes = run(badCss);
    check(badRes.code === 1, `V-5 块外及 no-preference 越界时长仍报 FAIL（实际 ${badRes.code}）`);
    check(badRes.out.includes("400ms") && badRes.out.includes("ease-in"), "V-5 仍检出 no-preference 块内的 400ms 与 ease-in");
    check(badRes.out.includes("0.5ms"), "V-5 仍检出 >0.1ms 的越界时长 0.5ms");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// ───────────────────────── V-6：check.mjs --json 输出契约 ─────────────────────────
{
  const jOff = run("--json", OFF);
  check(jOff.code === 1, `V-6 check --json 有越界退出码 1（实际 ${jOff.code}）`);
  const parsed = JSON.parse(jOff.out);
  check(
    parsed.tool === "check" && parsed.code === 1 && Array.isArray(parsed.findings) && parsed.findings.length === 10 && parsed.text === off.out,
    "V-6 check --json 输出 { tool, code, findings, text } 且 text 与文本模式逐字节一致",
  );
  const jClean = run(CLEAN, "--json");
  const parsedClean = JSON.parse(jClean.out);
  check(
    jClean.code === 0 && parsedClean.tool === "check" && parsedClean.code === 0 && parsedClean.findings.length === 0 && parsedClean.text === clean.out,
    "V-6 check --json 合法产物退出码 0、findings=[] 且 text 一致",
  );
}

// ───────────────────────── V-7：单行多声明与 font 简写 ─────────────────────────
{
  const tmp = mkdtempSync(join(tmpdir(), "vc-shorthand-"));
  try {
    const cssPath = join(tmp, "mixed.css");
    writeFileSync(
      cssPath,
      [
        ".a{font-size:16px}.b{font-size:17px}",
        ".r{border-radius:6px}.r2{border-radius:5px}",
        ".bad{font:700 17px/1.2 sans-serif}",
        ".ok{font:700 16px/23px sans-serif}",
        ".sys{font:inherit}",
      ].join("\n"),
    );
    const res = run(cssPath, "--json");
    const parsed = JSON.parse(res.out);
    check(res.code === 1 && parsed.findings.length === 3, `V-7 检出单行多声明与 font 简写越界（实际 ${parsed.findings.length} 处）`);
    check(parsed.findings.some((f) => f.group === "font" && f.line === 1 && f.value === "17px"), "V-7 捕获同行第二个 font-size: 17px");
    check(parsed.findings.some((f) => f.group === "radius" && f.line === 2 && f.value === "5px"), "V-7 捕获同行第二个 border-radius: 5px");
    check(parsed.findings.some((f) => f.group === "font" && f.line === 3 && /17px/.test(f.value)), "V-7 捕获 font 简写 17px 且不误报 line-height 23px 或 font: inherit");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

process.exit(failed ? 1 : 0);
