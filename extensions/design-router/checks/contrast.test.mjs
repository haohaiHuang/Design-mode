/**
 * checks/contrast.test.mjs — 色值解析回归（零依赖）
 *
 * 为什么单列一份：`parseOklch` 曾缺 sRGB gamma 编码（线性 RGB 直接 ×255），
 * 暗色区间偏差极大 —— `oklch(24% …)` 得 #030406（应 #192029），
 * muted/bg 真值 5.06 被算成 13.77。这是"放行不合格值"的方向，必须钉死。
 *
 * 运行: node checks/contrast.test.mjs
 */
import { parseColor, wcagContrast } from "../../../tools/lib/contrast.mjs";

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

const hex = (value) => {
  const c = parseColor(value);
  if (!c) return null;
  return "#" + [c.r, c.g, c.b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("").toUpperCase();
};

// ── oklch → sRGB：gamma 编码必须补上 ───────────────────────────────────────
check(hex("oklch(53% 0.013 255)") === "#676C73", `oklch(53% 0.013 255) → #676C73（实际 ${hex("oklch(53% 0.013 255)")}）`);
check(hex("oklch(24% 0.020 258)") === "#192029", `oklch(24% 0.020 258) → #192029（实际 ${hex("oklch(24% 0.020 258)")}）`);
check(hex("oklch(98.5% 0.004 250)") === "#F8FAFD", `oklch(98.5% 0.004 250) → #F8FAFD（实际 ${hex("oklch(98.5% 0.004 250)")}）`);
check(
  hex("oklch(24% 0.020 258)") !== "#030406",
  "暗值不再被压成近黑（旧的错误结果 #030406）",
);

// CSS 允许省略百分号：oklch(0.53 …) 与 oklch(53% …) 同值
check(hex("oklch(0.53 0.013 255)") === "#676C73", "oklch 亮度支持 0–1 小数写法");

// ── 对比度用真值而非线性 RGB ────────────────────────────────────────────────
const ratio = wcagContrast(parseColor("#676C73"), parseColor("#F8FAFD"));
check(ratio > 4.5 && ratio < 5.5, `#676C73 on #F8FAFD ≈ 5.06（实际 ${ratio.toFixed(2)}）`);

// ── 既有格式不回归 ──────────────────────────────────────────────────────────
check(hex("#fff") === "#FFFFFF", "3 位 hex 仍可解析");
check(hex("rgb(0 0 0 / 50%)") === "#000000", "rgb() 仍可解析");
check(hex("hsl(0 100% 50%)") === "#FF0000", "hsl() 仍可解析");
check(hex("not-a-color") === null, "非法色值返回 null");
check(hex("oklch(0% 0 0)") === "#000000", "oklch 下界 = #000000");
check(hex("oklch(100% 0 0)") === "#FFFFFF", "oklch 上界 = #FFFFFF");

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
