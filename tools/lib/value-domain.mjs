/**
 * tools/lib/value-domain.mjs — 封闭值域（字号 / 圆角 / 时长 / 曲线）的唯一真源 + 推导函数
 *
 * 为什么不是"每桶手写一套值"：八份手写 CSS 已经漂移过（字号阶梯比值 1.17→1.78、
 * 七种动效曲线、圆角散成 1/3/5/7px）。所以契约里这几组值不再由人写，而是由本文件的
 * 两条机制推导出来：
 *   · 字号 —— UI 密集区 0.5px 步长枚举（半像素微调是真实用量，几何比例够不到）；
 *             展示区 16 起、按桶选 1.25 / 1.333 的比例阶梯。
 *   · 圆角 —— 显式小枚举（含 none / full），没有"基准单位 × 乘数"。
 *   · 时长 —— 三档，fast 锚点 120ms。
 *   · 曲线 —— 只能取项目允许的曲线集（references/motion.md），浏览器默认一律不合格。
 *
 * 桶数据（assets/tokens/<bucket>.css）只声明"挑哪个"（--pick-*），值由 deriveTokens 算。
 * 因此"桶之间只差数据，不差逻辑"是结构事实，不是约定。
 *
 * 用法：CLI 侧 `node tools/tokens.mjs --domain` 输出本文件的值域 JSON（测试只走 CLI 边界）。
 */

/** UI 密集区字号：9.5–16，步长 0.5（来自 3 个真实产物的用量实测，见 ADR-0002） */
export const UI_STEPS = [9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5, 16];

/** 展示区：base 16 起，比例按桶选一 */
export const DISPLAY_BASE = 16;
export const DISPLAY_RATIOS = [1.25, 1.333];

/** 圆角小枚举：none / full 固定，其余为 px */
export const RADIUS_STEPS = ["none", 2, 4, 6, 8, 12, "full"];

/** 时长三档；fast 锚点不可改（120ms），慢档从后两档里挑 */
export const DURATIONS = [120, 200, 320];
export const FAST_ANCHOR = DURATIONS[0];

/** 曲线允许集：进/出/状态切换各一条（references/motion.md），值就是唯一写法 */
export const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
export const EASINGS = [EASE_OUT, "cubic-bezier(0.7, 0, 0.84, 0)", "cubic-bezier(0.65, 0, 0.35, 1)"];

/** 比例阶梯：base × ratio^k 取整（k = 0..3）。1.25 → 16/20/25/31，1.333 → 16/21/28/38 */
export const displayLadder = (ratio) => [0, 1, 2, 3].map((k) => Math.round(DISPLAY_BASE * ratio ** k));

/** 允许的字号全集：UI 枚举 ∪ 各比例阶梯（契约生成与校验读同一份） */
export const FONT_SIZES = [...new Set([...UI_STEPS, ...DISPLAY_RATIOS.flatMap(displayLadder)])].sort(
  (a, b) => a - b,
);

/** 圆角挑法 → px 数值（none=0 / full=9999，9999 是"胶囊"的机器值） */
export const radiusPx = (pick) =>
  pick === "none" ? 0 : pick === "full" ? 9999 : Number(String(pick).replace(/px$/, ""));

export const RADIUS_PX = RADIUS_STEPS.map(radiusPx);

/** 桶 CSS 里声明推导参数的变量名前缀；值不进契约输出，只被 deriveTokens 消费 */
export const PICK_PREFIX = "--pick-";

const px = (n) => `${Number.isInteger(n) ? n : n.toFixed(1)}px`;

/**
 * 推导参数 → 契约变量表。
 * 参数非法直接抛错：封闭值域只有这一个出口，没有"差不多能用"的降级。
 *
 * @param {{ui1:number, ui2:number, ratio:number, radius:number[]|string[], durBase:number}} picks
 * @returns {Map<string,string>} --step-1..6 / --radius-* / --dur-* / --ease-out
 */
export function deriveTokens(picks) {
  const { ui1, ui2, ratio, radius, durBase } = picks;
  const fail = (msg) => {
    throw new Error(`推导参数非法：${msg}`);
  };

  if (!UI_STEPS.includes(ui1) || !UI_STEPS.includes(ui2)) {
    fail(`UI 字号 ${ui1}/${ui2} 不在枚举内（${UI_STEPS.join(", ")}）`);
  }
  if (!(ui1 < ui2 && ui2 < DISPLAY_BASE)) fail(`UI 字号须递增且小于 ${DISPLAY_BASE}（收到 ${ui1}/${ui2}）`);
  if (!DISPLAY_RATIOS.includes(ratio)) fail(`展示比例 ${ratio} 不在允许集（${DISPLAY_RATIOS.join(" / ")}）`);

  if (!Array.isArray(radius) || radius.length !== 3) fail("圆角须给 sm/md/lg 三个挑法");
  for (const r of radius) {
    if (!RADIUS_STEPS.includes(r)) fail(`圆角 ${r} 不在枚举内（${RADIUS_STEPS.join(" / ")}）`);
  }
  const [rs, rm, rl] = radius.map(radiusPx);
  if (!(rs <= rm && rm <= rl)) fail(`圆角须 sm ≤ md ≤ lg（收到 ${radius.join("/")}）`);
  if (!DURATIONS.includes(durBase) || durBase <= FAST_ANCHOR) {
    fail(`慢档时长 ${durBase} 须取自 ${DURATIONS.slice(1).join(" / ")}`);
  }

  const ladder = displayLadder(ratio);
  return new Map([
    ["--step-1", px(ui1)],
    ["--step-2", px(ui2)],
    ["--step-3", px(ladder[0])],
    ["--step-4", px(ladder[1])],
    ["--step-5", px(ladder[2])],
    ["--step-6", px(ladder[3])],
    ["--radius-sm", px(rs)],
    ["--radius-md", px(rm)],
    ["--radius-lg", px(rl)],
    ["--dur-fast", `${FAST_ANCHOR}ms`],
    ["--dur-base", `${durBase}ms`],
    ["--ease-out", EASE_OUT],
  ]);
}

/**
 * 把 `<bucket>.css` 里的 --pick-* 展开成契约变量（原地写入 vars）。
 * 没有 --pick-* 的契约（测试夹具那种全手写 37 变量的）原样返回，不推导。
 */
export function applyDerivation(vars) {
  const raw = new Map();
  for (const [name, value] of vars) if (name.startsWith(PICK_PREFIX)) raw.set(name.slice(PICK_PREFIX.length), value);

  if (raw.size === 0) return vars;
  const num = (key) => {
    const v = raw.get(key);
    if (v === undefined) throw new Error(`契约缺推导参数 ${PICK_PREFIX}${key}`);
    return Number(String(v).replace(/(px|ms)$/, ""));
  };
  // 圆角挑法：`6px` / `6` 都归一成 6，`none` / `full` 保留关键字
  const radii = ["radius-sm", "radius-md", "radius-lg"].map((k) => {
    const v = raw.get(k);
    if (v === undefined) throw new Error(`契约缺推导参数 ${PICK_PREFIX}${k}`);
    const bare = String(v).replace(/px$/, "").trim().toLowerCase();
    return /^\d+$/.test(bare) ? Number(bare) : bare;
  });

  for (const [name, value] of deriveTokens({ ui1: num("ui-1"), ui2: num("ui-2"), ratio: num("ratio"), radius: radii, durBase: num("dur-base") })) {
    vars.set(name, value);
  }
  return vars;
}

/** `--domain` 的机器可读值域（测试与外部消费方只读这一份） */
export function domainJson() {
  return {
    fontSizes: FONT_SIZES,
    display: {
      base: DISPLAY_BASE,
      ratios: DISPLAY_RATIOS,
      ladders: Object.fromEntries(DISPLAY_RATIOS.map((r) => [r, displayLadder(r)])),
    },
    radii: RADIUS_STEPS,
    radiusPx: RADIUS_PX,
    durations: DURATIONS,
    easings: EASINGS,
  };
}
