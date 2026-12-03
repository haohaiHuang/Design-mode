/**
 * checks/entry.test.mjs — 入口层的两条可机械判定规则 + 合法/非法样例
 *
 * EN-1 入口表 ≡ playbook 目录：SKILL.md 里出现的每个 playbooks/<x>.md 都必须存在，
 *      playbooks/ 下每个 .md 都必须在入口表里有一行（漏登记 = 永远不会被路由到）。
 * EN-2 入口预算：SKILL.md ≤ 1000 字符（手动入口的全部常驻成本）。
 * EN-3 不写生产代码（铁律 12）：改既有产物的两份 playbook 落点必须是 designs/ 原型，
 *      且任何 playbook 都不得再出现「落点：就地 / 就地改原文件」这类改源码指令。
 *      起因：P2 拆分时把「就地改原文件」写进了 fix-existing / component-tweak，与
 *      workflow.md「不写生产代码」冲突，机器没拦住、靠用户发现。
 *
 * 这两条是「入口表靠人肉维护会漂」的解药：改 playbook 目录或入口表任一侧，另一侧没跟上就红。
 *
 * 运行: node checks/entry.test.mjs
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = join(here, "../../../skills/design-mode");
const LIMIT = 1000;

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

// ---------- 纯判据 ----------
/** EN-1：入口引用的 playbook 必须存在；目录里的 playbook 必须被入口引用 */
const entry = (skill, dirFiles, exists = () => true) => {
  const out = [];
  const referenced = [...skill.matchAll(/playbooks\/([A-Za-z0-9_-]+)\.md/g)].map((m) => m[1] + ".md");
  const uniq = [...new Set(referenced)];
  for (const f of uniq) {
    if (!exists(f)) out.push(`入口引用了不存在的 playbook：${f}（EN-1）`);
  }
  for (const f of dirFiles) {
    if (f.endsWith(".md") && !uniq.includes(f)) out.push(`playbook 未在入口登记，不会被路由到：${f}（EN-1）`);
  }
  if (uniq.length === 0) out.push("入口没有引用任何 playbook（EN-1）");
  return out;
};
/** EN-3：不得出现改项目源码的落点指令；指定的 playbook 必须把落点写进 designs/ */
const noSourceEdit = (files, requiredDesigns = []) => {
  const out = [];
  // 容忍 markdown 加粗：playbook 实际写的是 `**落点**：就地`，早期正则漏了星号形同死码。
  // audit-only 豁免：它的正确落点就是「就地仅报告」，另用下方断言证明它不改文件。
  const banned = [/落点\*{0,2}\s*[：:]\s*\*{0,2}\s*就地/, /就地改原文件/];
  for (const [name, body] of Object.entries(files)) {
    if (name === "audit-only.md") continue;
    for (const re of banned) {
      if (re.test(body)) out.push(`${name} 出现改源码落点指令：${re}（EN-3）`);
    }
  }
  // audit-only 必须明说就地但不改文件，否则「就地」就成了改源码的许可
  if (files["audit-only.md"] && !/不改任何文件|仅报告/.test(files["audit-only.md"])) {
    out.push("audit-only.md 落点写就地但未声明不改文件（EN-3）");
  }
  for (const name of requiredDesigns) {
    if (!/designs\//.test(files[name] || "")) out.push(`${name} 落点未写 designs/ 原型（EN-3）`);
  }
  return out;
};
/** EN-2：字符数（按 Unicode 码位算，中文一字符计一） */
const budget = (skill, limit = LIMIT) =>
  [...skill].length > limit ? [`SKILL.md ${[...skill].length} 字符 > ${limit}（EN-2）`] : [];

// ---------- 反例 / 合法样例（判据本身的回归）----------
check(
  entry("| a | `playbooks/x.md` |", ["x.md", "y.md"]).length === 1,
  "反例：目录里有未登记的 playbook 被 EN-1 拦住",
);
check(
  entry("| a | `playbooks/x.md` |", ["x.md"], () => false).length === 1,
  "反例：入口指向不存在的 playbook 被 EN-1 拦住",
);
check(entry("没有任何引用", ["x.md"]).length === 2, "反例：入口零引用被 EN-1 拦住");
check(entry("`playbooks/x.md`", ["x.md"]).length === 0, "合法写法：一一对应不报（EN-1）");
check(
  noSourceEdit({ "x.md": "**落点**：就地改原文件" }, ["x.md"]).length === 3,
  "反例：『**落点**：就地改原文件』（加粗写法）两条正则同时命中 + 缺 designs/",
);
check(
  noSourceEdit({ "x.md": "**落点**：就地（项目源码）" }, ["x.md"]).length === 2,
  "反例：只有加粗『**落点**：就地』也被拦住（早期正则在此处形同死码）",
);
check(
  noSourceEdit({ "audit-only.md": "**落点**：就地（仅报告，不改任何文件）" }, []).length === 0,
  "合法写法：audit-only 就地但声明不改文件，不报（EN-3）",
);
check(
  noSourceEdit({ "audit-only.md": "**落点**：就地" }, []).length === 1,
  "反例：audit-only 只写就地、没声明不改文件 → 报（EN-3）",
);
check(
  noSourceEdit({ "x.md": "**落点**：`designs/p/` 里的原型，源码只读不写" }, ["x.md"]).length === 0,
  "合法写法：落点在 designs/ 且源码只读不报（EN-3）",
);
check(budget("字".repeat(1001)).length === 1, "反例：1001 字符被 EN-2 拦住");
check(budget("字".repeat(1000)).length === 0, "合法写法：正好 1000 字符不报（EN-2）");

// ---------- 真实数据 ----------
const skillPath = join(SKILL_DIR, "SKILL.md");
if (!existsSync(skillPath)) {
  console.log(`❌ 找不到 ${skillPath}`);
  process.exit(1);
}
const skill = readFileSync(skillPath, "utf8");
const playbooksDir = join(SKILL_DIR, "playbooks");
const dirFiles = existsSync(playbooksDir) ? readdirSync(playbooksDir) : [];
const exists = (f) => existsSync(join(playbooksDir, f));

const bookText = (f) => (exists(f) ? readFileSync(join(playbooksDir, f), "utf8") : "");
const books = Object.fromEntries(dirFiles.filter((f) => f.endsWith(".md")).map((f) => [f, bookText(f)]));
const violations = [
  ...entry(skill, dirFiles, exists),
  ...budget(skill),
  ...noSourceEdit(books, ["fix-existing.md", "component-tweak.md"]),
];
check(violations.length === 0, `真实数据：${dirFiles.length} 份 playbook 与入口一一对应（EN-1）`);
check(budget(skill).length === 0, `真实数据：SKILL.md ${[...skill].length} 字符 ≤ ${LIMIT}（EN-2）`);
check(
  noSourceEdit(books, ["fix-existing.md", "component-tweak.md"]).length === 0,
  "真实数据：改既有产物的落点是 designs/ 原型，无改源码指令（EN-3）",
);
for (const v of violations) console.log(`   · ${v}`);

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
