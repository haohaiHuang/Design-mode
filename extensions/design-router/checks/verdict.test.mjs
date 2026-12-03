/**
 * checks/verdict.test.mjs — 环节 4 三档分流的回归测试（零依赖）
 *
 * 运行: bun checks/verdict.test.mjs
 *
 * 为什么单独测：这一行是整个档位体系落地的地方 —— `design_audit` 的
 * error/warn/info 计数最终只通过它变成「回炉 / 可豁免 / 只记」的动作指令。
 * 它坏掉不会有任何别的信号，所以四种组合全锁一遍。
 */
import { verdictOf } from "../../../tools/lib/types.mjs";

let failed = false;
const check = (cond, name) => {
  console.log(`${cond ? "✅" : "❌"} ${name}`);
  if (!cond) failed = true;
};

const v = (error, warn, info) => verdictOf({ error, warn, info });

// ---- 四档各自命中 ----
check(v(1, 0, 0).startsWith("BLOCK"), "有 error → BLOCK");
check(v(0, 1, 0).startsWith("PASS-WITH-WAIVER"), "无 error 有 warn → PASS-WITH-WAIVER");
check(v(0, 0, 1).startsWith("PASS"), "仅 info → PASS");
check(v(0, 0, 0).startsWith("PASS"), "全 0 → PASS，且不谎报「仅 🔵 info」");
check(v(0, 0, 0).includes("未检出"), "全 0 说的是「未检出」而不是「仅 info」");

// ---- 优先级：高档必须盖过低档，不能因为 warn 多就降档 ----
check(v(1, 99, 99).startsWith("BLOCK"), "error 存在时 warn/info 再多也是 BLOCK");
check(v(0, 1, 99).startsWith("PASS-WITH-WAIVER"), "warn 存在时 info 再多也不降成 PASS");

// ---- 不变式：文案必须带动作，不只是档位标签 ----
check(v(1, 0, 0).includes("回环节 2"), "BLOCK 说清动作：回环节 2");
check(v(1, 0, 0).includes("bypass"), "BLOCK 标明不可 bypass");
check(v(0, 1, 0).includes("waived"), "PASS-WITH-WAIVER 说清动作：waived:<理由>");
check(v(0, 0, 1).includes("只记"), "PASS 说清 info 只记不拦");

// ---- 三档首词互不相同（模型可能是按首词分流的）----
const heads = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].map((s) => s.split(" ")[0]);
check(new Set(heads).size === 3, `三档首词互不重复（实际：${heads.join(" / ")}）`);

process.exit(failed ? 1 : 0);
