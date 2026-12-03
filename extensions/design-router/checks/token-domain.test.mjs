/**
 * checks/token-domain.test.mjs — 令牌契约「推导式」回归（零浏览器 · 只读 · 不联网）
 *
 * 运行: checks/run-tests.mjs 收录（也可单跑 node checks/token-domain.test.mjs）
 *
 * 为什么有这一份：字号/圆角/时长/曲线曾经是 8 份 CSS 各自手写的自由值——字号阶梯比值
 * 从 1.17 漂到 1.78、圆角散成 1/3/5/7px、动效曲线七种。改成推导式以后，"契约里出现的
 * 每个值都落在允许集内"必须是机器事实，否则下一次手改 CSS 又能悄悄带进自由值。
 *
 * 口径（只走 CLI 边界，不 import 内部实现）：
 *   D-1 `--domain` 输出的值域本身自洽（0.5px 枚举 / 两条比例阶梯 / 圆角枚举 / 三档时长 / 允许曲线集）
 *   D-2 5 份桶契约的 step / radius / dur / ease 全部落在 D-1 的值域内，且按规则递增
 *   D-3 展示阶梯服从 base×ratio（step-3..6 = 16·r^k 取整），比例只取 1.25 / 1.333
 *   D-4 推导参数（--pick-*）不进契约输出；同桶两次输出字节相同（确定性）
 *   D-5 已下线的 bold / liquid / retro 不可路由：报错且只列 5 个可选项
 *   D-6 圆角没有「基准单位 × 乘数」痕迹（值里不出现 calc( 或 *）
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "../../..");
const CLI = join(REPO, "tools/tokens.mjs");

// 只读仓库副本：本机 ~/.agents / ~/.pi 装没装、旧到哪一版都不影响这里
process.env.DESIGN_ASSETS_DIR = join(REPO, "skills/design-mode/assets");

/** 桶集合写死（不从被测对象导出）：少一个桶、改名、复活下线桶都要在这里红一次 */
const BUCKETS = ["minimal", "darktech", "editorial", "warmpaper", "dataviz"];
const REMOVED = ["bold", "liquid", "retro"];

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

const run = (...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", cwd: REPO });
  return { code: r.status, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
};

/** 从契约输出里取变量值（`--step-1: 12px;`），取不到返回 undefined */
const varsOf = (text) => {
  const vars = new Map();
  for (const m of text.matchAll(/^(--[a-z0-9-]+):\s*([^;\n]+);/gim)) vars.set(m[1], m[2].trim());
  return vars;
};
const num = (value) => Number(String(value ?? "").replace(/[^\d.-]/g, ""));

// ───────────────────────── D-1：值域自洽 ─────────────────────────
const domainRun = run("--domain");
const domainAgain = run("--domain");
check(domainRun.code === 0, `--domain 退出码 0（实际 ${domainRun.code}）`);
check(domainRun.out === domainAgain.out, "D-1 值域输出两次字节相同（无时间戳/随机序）");

let domain = {};
try {
  domain = JSON.parse(domainRun.out);
} catch {
  check(false, "--domain 输出是合法 JSON");
}

const UI = (domain.fontSizes ?? []).filter((n) => n <= 16);
check(
  UI.length === 14 && UI.every((n, i) => Math.abs(n - (9.5 + i * 0.5)) < 1e-9),
  `D-1 UI 密集区 9.5–16 按 0.5px 步长枚举（${UI.length} 档：${UI[0]}…${UI.at(-1)}）`,
);
check(domain.display?.base === 16, `D-1 展示区基准 16（实际 ${domain.display?.base}）`);
const ratios = domain.display?.ratios ?? [];
check(
  ratios.length === 2 && ratios.every((r) => r === 1.25 || r === 1.333),
  `D-1 展示比例只允许 1.25 / 1.333（实际 ${JSON.stringify(ratios)}）`,
);
check(
  JSON.stringify(domain.display?.ladders?.["1.25"]) === JSON.stringify([16, 20, 25, 31]),
  `D-1 1.25 阶梯 = 16/20/25/31（实际 ${JSON.stringify(domain.display?.ladders?.["1.25"])}）`,
);
check(
  JSON.stringify(domain.display?.ladders?.["1.333"]) === JSON.stringify([16, 21, 28, 38]),
  `D-1 1.333 阶梯 = 16/21/28/38（实际 ${JSON.stringify(domain.display?.ladders?.["1.333"])}）`,
);
check(
  JSON.stringify(domain.radii) === JSON.stringify(["none", 2, 4, 6, 8, 12, "full"]),
  `D-1 圆角是显式枚举 none/2/4/6/8/12/full（实际 ${JSON.stringify(domain.radii)}）`,
);
check(JSON.stringify(domain.durations) === JSON.stringify([120, 200, 320]), `D-1 时长三档 120/200/320（实际 ${JSON.stringify(domain.durations)}）`);
const easings = domain.easings ?? [];
check(
  easings.length > 0 && easings.every((e) => /^cubic-bezier\((?:\s*-?[\d.]+,\s*){3}-?[\d.]+\s*\)$/.test(e)),
  `D-1 曲线都是显式 cubic-bezier（${easings.length} 条）`,
);
check(new Set(easings).size === easings.length, "D-1 允许曲线集无重复");

// ───────────────────────── D-2 / D-3 / D-4：逐桶契约 ─────────────────────────
const RADIUS_PX = domain.radiusPx ?? [];
const STEP_KEYS = [1, 2, 3, 4, 5, 6].map((i) => `--step-${i}`);

for (const bucket of BUCKETS) {
  const first = run(bucket);
  const second = run(bucket);
  const text = first.out;
  const vars = varsOf(text);

  check(first.code === 0, `${bucket}: 退出码 0`);
  const steps = STEP_KEYS.map((k) => num(vars.get(k)));
  check(
    steps.every((v) => Number.isFinite(v)),
    `${bucket}: 6 档字号齐全（${steps.join("/")}）`,
  );
  check(
    steps.every((v, i) => i === 0 || v > steps[i - 1]),
    `${bucket}: 字号阶梯严格递增（${steps.join(" < ")}）`,
  );
  check(
    steps.every((v) => (domain.fontSizes ?? []).includes(v)),
    `${bucket}: 每个字号都在允许集内（越界: ${steps.filter((v) => !(domain.fontSizes ?? []).includes(v)).join(",") || "无"}）`,
  );
  // D-3 展示区就是两条允许阶梯中的一条（不从输出反推比例，避免取整误差）
  const ladderOf = (r) => [0, 1, 2, 3].map((k) => Math.round(16 * r ** k));
  const matched = ratios.filter((r) => JSON.stringify(ladderOf(r)) === JSON.stringify(steps.slice(2)));
  check(
    matched.length === 1,
    `${bucket}: step-3..6 就是某条允许阶梯（${steps.slice(2).join("/")}；命中 ${matched.join(",") || "无"}）`,
  );

  const radii = ["--radius-sm", "--radius-md", "--radius-lg"].map((k) => num(vars.get(k)));
  check(
    radii.every((v) => RADIUS_PX.includes(v)),
    `${bucket}: 圆角都在枚举内（${radii.join("/")}；越界: ${radii.filter((v) => !RADIUS_PX.includes(v)).join(",") || "无"}）`,
  );
  check(
    radii.every((v, i) => i === 0 || v >= radii[i - 1]),
    `${bucket}: 圆角 sm ≤ md ≤ lg（${radii.join(" ≤ ")}）`,
  );
  check(
    ["--radius-sm", "--radius-md", "--radius-lg"].every((k) => !/calc\(|\*/.test(vars.get(k) ?? "")),
    `${bucket}: D-6 圆角不是「基准 × 乘数」算出来的`,
  );

  check(num(vars.get("--dur-fast")) === 120, `${bucket}: fast 锚点 120ms（实际 ${vars.get("--dur-fast")}）`);
  check(
    (domain.durations ?? []).includes(num(vars.get("--dur-base"))),
    `${bucket}: 慢档时长在允许集内（实际 ${vars.get("--dur-base")}）`,
  );
  check(easings.includes(vars.get("--ease-out")), `${bucket}: 曲线属于允许集（实际 ${vars.get("--ease-out")}）`);
  check(![...vars.keys()].some((k) => k.startsWith("--pick-")), `${bucket}: D-4 推导参数不出现在契约输出里`);
  check(first.out === second.out, `${bucket}: D-4 同桶两次输出字节相同`);
}

/** 合同变量名集合：5 份契约只差数据不差逻辑（AC：桶间结构一致） */
const seenShapes = new Map();
for (const bucket of BUCKETS) {
  const full = run(bucket).out;
  const names = [...full.matchAll(/^(--[a-z0-9-]+):/gim)].map((m) => m[1]);
  seenShapes.set(bucket, names.join(","));
}
const shapes = [...new Set(seenShapes.values())];
check(
  shapes.length === 1 && shapes[0].split(",").length >= 30,
  `桶间只差数据不差逻辑：5 份契约变量名完全相同（${shapes[0]?.split(",").length ?? 0} 个变量 / ${shapes.length} 种形状）`,
);

// ───────────────────────── D-5：已下线桶不可路由 ─────────────────────────
for (const gone of REMOVED) {
  const r = run(gone);
  check(r.code === 1, `${gone}: 已下线 → 退出码 1（实际 ${r.code}）`);
  const msg = `${r.out} ${r.err}`;
  check(BUCKETS.every((b) => msg.includes(b)), `${gone}: 报错列出 5 个可选项`);
  check(!new RegExp(`\\b${gone}\\b`).test(msg.split("可选")[1] ?? ""), `${gone}: 可选项里不含已下线的自己`);
}

if (failed) {
  console.log("\n❌ token-domain 未通过");
  process.exit(1);
}
console.log("\n✅ token-domain 全通过");
