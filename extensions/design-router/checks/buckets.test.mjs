/**
 * checks/buckets.test.mjs — 5 份桶契约参数化测试（T2b 骨架 + ADR-0002 收敛，零依赖）
 *
 * 一次覆盖 SPEC §6.1 的 TOK-1..TOK-7 + PLAN T2 的四条验收：
 *   1. 每桶 TOK-1..7 0 error / 0 warn
 *   2. 对比度 fg/bg ≥7、muted/bg ≥4.5、accent/bg ≥3、accent-fg/accent ≥4.5
 *   3. 桶间不撞车（--bg 与 --font-display 不同时相同；签名互不相同）
 *   4. 冷色桶反例：darktech accent 色相 200–280，旧尺子 R≥G>B 判它不合格（钉 P4）
 *
 * 5 份桶契约（四桶 + dataviz 配色层）在 T2b 全部落地，DELIVERED 已是全量：缺文件 / 文件名拼错都直接判红，
 * 不再有"SKIP 成绿"的退路。bold / liquid / retro 已下线（ADR-0002），留在表里会当成漏交付。
 * 字号/圆角/时长/曲线由 --pick-* 推导（tools/lib/value-domain.mjs），本文件验的是推导后的契约。
 * TOK-8（design_tokens ≤120 行）在 checks/design-tokens.test.mjs。
 *
 * 运行: node checks/buckets.test.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseTokenContract, validateTokenContract } from "../../../tools/lib/tokens.mjs";
import { parseColor, relativeLuminance, wcagContrast } from "../../../tools/lib/contrast.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const TOKENS_DIR = join(here, "../../../skills/design-mode/assets/tokens");
const REGISTRY_PATH = join(here, "../../../tools/data/registry.json");

const BUCKETS = ["minimal", "darktech", "editorial", "warmpaper", "dataviz"];
// 全量交付：拼错文件名也必须红（T2a 时这里是两桶，缺的桶 SKIP 成绿）
const DELIVERED = [...BUCKETS];

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

const registry = JSON.parse(readFileSync(REGISTRY_PATH, "utf8"));
const SLUGS = new Set(registry.resources.map((r) => r.slug));

const hueOf = ({ r, g, b }) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
};

const contracts = new Map();

for (const bucket of BUCKETS) {
  const file = join(TOKENS_DIR, `${bucket}.css`);
  if (!existsSync(file)) {
    check(false, `${bucket}: 契约文件存在（${file}）`);
    continue;
  }

  const contract = parseTokenContract(readFileSync(file, "utf8"));
  contracts.set(bucket, contract);

  const findings = validateTokenContract(contract, { file, registryNames: SLUGS });
  const errors = findings.filter((f) => f.severity === "error");
  const warns = findings.filter((f) => f.severity === "warn");
  check(errors.length === 0, `${bucket}: TOK-1..7 无 error${errors.length ? `（${errors.map((f) => f.gate).join(",")}）` : ""}`);
  check(warns.length === 0, `${bucket}: TOK-1..7 无 warn${warns.length ? `（${warns.map((f) => f.message).join("；")}）` : ""}`);
  check(contract.bucket === bucket, `${bucket}: 头注释 bucket 与文件名一致`);

  const vars = contract.vars;
  const missingComponents = [".ds-btn", ".ds-card", ".ds-field"].filter(
    (sel) => !contract.components.some((c) => c.selector === sel),
  );
  check(missingComponents.length === 0, `${bucket}: 含 .ds-btn/.ds-card/.ds-field（缺 ${missingComponents.join(",")}）`);

  const steps = [...Array(6)].map((_, i) => vars.get(`--step-${i + 1}`)).filter(Boolean);
  const spaces = [...Array(8)].map((_, i) => vars.get(`--space-${i + 1}`)).filter(Boolean);
  check(steps.length === 6, `${bucket}: --step-1..6 齐全`);
  check(spaces.length === 8, `${bucket}: --space-1..8 齐全`);

  // 组件里引用的变量必须在本文件有定义（断链就等着换桶时静默失效）
  for (const comp of contract.components) {
    const refs = [...comp.body.matchAll(/var\(\s*--([\w-]+)/g)].map((m) => `--${m[1]}`);
    const broken = refs.filter((r) => !vars.has(r));
    check(broken.length === 0, `${bucket} ${comp.selector}: 无断链（缺 ${broken.join(",")}）`);
  }

  const color = (name) => parseColor(vars.get(name) ?? "");
  const ratio = (fg, bg) => {
    const a = color(fg);
    const b = color(bg);
    return a && b ? wcagContrast(a, b) : NaN;
  };
  check(ratio("--fg", "--bg") >= 7, `${bucket}: fg/bg ≥ 7（${ratio("--fg", "--bg").toFixed(2)}）`);
  check(ratio("--muted", "--bg") >= 4.5, `${bucket}: muted/bg ≥ 4.5（${ratio("--muted", "--bg").toFixed(2)}）`);
  check(ratio("--accent", "--bg") >= 3, `${bucket}: accent/bg ≥ 3（${ratio("--accent", "--bg").toFixed(2)}）`);
  check(
    ratio("--accent-fg", "--accent") >= 4.5,
    `${bucket}: accent-fg/accent ≥ 4.5（${ratio("--accent-fg", "--accent").toFixed(2)}）`,
  );
}

// ── 桶间不撞车（只比对已落地的桶；T2b 补齐后自动扩展）────────────────────
const present = [...contracts.keys()];
for (let i = 0; i < present.length; i++) {
  for (let j = i + 1; j < present.length; j++) {
    const a = contracts.get(present[i]);
    const b = contracts.get(present[j]);
    const sameBg = (a.vars.get("--bg") ?? "").toLowerCase() === (b.vars.get("--bg") ?? "").toLowerCase();
    const sameFont =
      (a.vars.get("--font-display") ?? "").toLowerCase() === (b.vars.get("--font-display") ?? "").toLowerCase();
    check(!(sameBg && sameFont), `${present[i]} / ${present[j]}: --bg 与 --font-display 不同时相同`);
    check(a.signature !== b.signature, `${present[i]} / ${present[j]}: 标志手法（signature）互不相同`);
  }
}

// ── 冷色桶反例：旧尺子 R≥G>B 会误伤深蓝紫 accent ──────────────────────────
if (contracts.has("darktech")) {
  const accent = parseColor(contracts.get("darktech").vars.get("--accent") ?? "");
  const hue = accent ? hueOf(accent) : NaN;
  check(hue >= 200 && hue <= 280, `darktech: accent 色相落在 200–280（${hue.toFixed(0)}°）`);
  check(
    accent ? !(accent.r >= accent.g && accent.g >= accent.b) : false,
    "darktech: 旧尺子 R≥G>B 判 accent 不合格（P4 误伤已钉住）",
  );
  const bg = parseColor(contracts.get("darktech").vars.get("--bg") ?? "");
  check(bg ? relativeLuminance(bg) < 0.05 : false, "darktech: --bg 是暗色底（亮度 < 0.05）");
  // 签名"三阶表面阶梯靠面色分层"的可测部分：bg < surface < surface-2，且边是发丝半透明描边
  const surfaces = ["--bg", "--surface", "--surface-2"].map((n) =>
    parseColor(contracts.get("darktech").vars.get(n) ?? ""),
  );
  const lums = surfaces.map((s) => (s ? relativeLuminance(s) : NaN));
  check(
    lums.every(Number.isFinite) && lums[0] < lums[1] && lums[1] < lums[2],
    `darktech: 三阶表面亮度递增（${lums.map((x) => x.toFixed(3)).join(" < ")}）`,
  );
  check(
    /rgba?\(/i.test(contracts.get("darktech").vars.get("--border") ?? ""),
    "darktech: 发丝边用半透明描边（不靠实色分隔）",
  );
}

if (contracts.has("minimal")) {
  const bg = parseColor(contracts.get("minimal").vars.get("--bg") ?? "");
  check(bg ? relativeLuminance(bg) > 0.8 : false, "minimal: --bg 是亮色纸面（亮度 > 0.8）");
  check(
    contracts.get("minimal").vars.get("--shadow-2") === "none",
    "minimal: 无装饰阴影（签名『无装饰阴影』的可测特征）",
  );
}

// TOK-8（design_tokens 单桶 ≤120 行）在 checks/design-tokens.test.mjs：那个文件还要核对
// signature.json 与 CSS 的一致性，放这里会让本文件同时依赖 scripts/ 下的工具核心。
console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
