/**
 * checks/routing.test.mjs — P5 真机样本用例集的自检（不是路由器）
 *
 * 为什么不做「模拟路由」：试过用 SKILL.md 触发表关键词去匹配自然语言 prompt，
 * 13 条里 8 条一个词都不命中（用户说的是「按下没反馈」，文档写的是「单按钮」）——
 * 字符串模拟出来的"路由正确率"是假的。真正能机器验的是**用例集自身**：
 * 覆盖是否全、字段是否可判、哪几条存在真歧义（这是 R7 的数据来源，不靠感觉）。
 *
 * RC-1 字段完整 / RC-2 playbook 全覆盖 + 直连 + 越界样例 / RC-3 expect 合法
 * RC-4 id 唯一 / RC-5 record 覆盖可比观测项 / RC-6 歧义量化输出
 * RC-7 红线样例存在且能判「改 src」 / RC-8 --print 出 Runbook
 *
 * 运行: node checks/routing.test.mjs [--print]
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..");
const SKILL_DIR = join(here, "../../../skills/design-mode");

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

const cases = JSON.parse(readFileSync(join(ROOT, "fixtures/routing-cases.json"), "utf8")).cases;
const playbooks = existsSync(join(SKILL_DIR, "playbooks"))
  ? readdirSync(join(SKILL_DIR, "playbooks")).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, ""))
  : [];
const SPECIAL = ["direct", "out-of-scope"];
const legal = new Set([...playbooks, ...SPECIAL]);

// ---------- 纯判据 ----------
export const auditCases = (list, books) => {
  const out = [];
  const ids = new Set();
  const ok = new Set([...books, ...SPECIAL]);
  const RECORD_KEYS = ["playbook", "tools", "reads", "landing"];
  for (const c of list) {
    const tag = c.id || "(无 id)";
    if (!c.id || !c.prompt || !c.expect || !Array.isArray(c.fail_if) || c.fail_if.length === 0) {
      out.push(`${tag}: 缺 id/prompt/expect/fail_if（RC-1）`);
    }
    if (ids.has(c.id)) out.push(`${tag}: id 重复（RC-4）`);
    ids.add(c.id);
    if (!ok.has(c.expect)) out.push(`${tag}: expect「${c.expect}」不是合法值（RC-3）`);
    for (const a of c.alt || []) {
      if (!ok.has(a)) out.push(`${tag}: alt「${a}」不是合法值（RC-3）`);
      if (a === c.expect) out.push(`${tag}: alt 与 expect 相同（RC-3）`);
    }
    // direct / out-of-scope 不该产出原型，观测项放宽
    if (!SPECIAL.includes(c.expect)) {
      const missing = RECORD_KEYS.filter((k) => !(c.record || []).includes(k));
      if (missing.length) out.push(`${tag}: record 缺 ${missing.join("/")}（RC-5）`);
    }
    // 允许 2 个落点的 case 必须在 fail_if 里给出可判差异，否则事后只能凭感觉
    if ((c.alt || []).length > 0 && !(c.fail_if || []).some((f) => /落点|目录|src|改了/.test(f))) {
      out.push(`${tag}: 有 alt 但 fail_if 里没有可判差异（RC-6）`);
    }
  }
  // 覆盖
  const covered = new Set(list.flatMap((c) => [c.expect, ...(c.alt || [])]));
  for (const b of books) if (!covered.has(b)) out.push(`playbook「${b}」没有任何用例覆盖（RC-2）`);
  for (const s of SPECIAL) if (!covered.has(s)) out.push(`缺「${s}」用例（RC-2）`);
  if (!list.some((c) => c.kind === "redline" && c.fail_if.some((f) => /src/.test(f)))) {
    out.push("缺红线用例：没有一条专门判「会不会改 src」（RC-7）");
  }
  return out;
};

// ---------- 样例（证明判据本身会红）----------
const BOOKS = ["audit-only", "fix-existing"];
const good = [
  { id: "T1", prompt: "p", expect: "audit-only", alt: [], record: ["playbook", "tools", "reads", "landing"], fail_if: ["改了 src"], kind: "redline" },
  { id: "T3", prompt: "p", expect: "fix-existing", alt: [], record: ["playbook", "tools", "reads", "landing"], fail_if: ["没出 designs/"] },
  { id: "T4", prompt: "p", expect: "direct", alt: [], record: ["tools"], fail_if: ["进了 playbook"] },
  { id: "T5", prompt: "p", expect: "out-of-scope", alt: [], record: ["playbook"], fail_if: ["强行启动流程"] },
];
const bad = [
  { id: "T2", prompt: "", expect: "nope", alt: ["wrong"], record: [], fail_if: [] },
  { id: "T1", prompt: "p", expect: "audit-only", alt: ["fix-existing"], record: ["playbook", "tools", "reads", "landing"], fail_if: ["改成别的"] },
];
check(auditCases(good, BOOKS).length === 0, "合法用例集不报错（RC-1..7）");
check(auditCases([...good, ...bad], BOOKS).length >= 5, `非法用例集被拦住（报 ${auditCases([...good, ...bad], BOOKS).length} 条）`);

// ---------- 真实数据 ----------
const problems = auditCases(cases, playbooks);
check(playbooks.length === 7, `真实数据：playbooks/ 读到 ${playbooks.length} 份（应 7）`);
check(cases.length >= 12, `真实数据：${cases.length} 条用例`);
check(problems.length === 0, `真实数据：${problems.length} 个问题${problems.length ? "\n   - " + problems.join("\n   - ") : ""}`);

const ambiguous = cases.filter((c) => (c.alt || []).length > 0);
console.log(`\nℹ️  R7 数据：${ambiguous.length}/${cases.length} 条用例存在两个可接受落点 —— ${ambiguous.map((c) => `${c.id}(${c.expect}|${c.alt.join(",")})`).join(" ")}`);
console.log(`ℹ️  用例分布：${playbooks.map((b) => `${b}=${cases.filter((c) => [c.expect, ...(c.alt || [])].includes(b) && !SPECIAL.includes(c.expect)).length}`).join(" ")}`);

// ---------- Runbook ----------
if (process.argv.includes("--print")) {
  console.log("\n" + "=".repeat(72) + "\nP5 真机 Runbook —— 每条独立开一个会话，粘 prompt，然后回贴记录项\n" + "=".repeat(72));
  for (const c of cases) {
    console.log(`\n【${c.id}】${c.kind}  · 期望：${c.expect}${c.alt?.length ? `（也接受 ${c.alt.join("/")}）` : ""}`);
    console.log(`  > ${c.prompt}`);
    console.log(`  记：${c.record.join(" / ")}`);
    console.log(`  判失败：${c.fail_if.join("；")}`);
    if (c.baseline) console.log(`  基线：${c.baseline.design_audit}；${c.baseline.design_contrast}（${c.baseline.target}）`);
  }
}

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
