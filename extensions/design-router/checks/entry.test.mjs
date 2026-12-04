/**
 * checks/entry.test.mjs — 入口层的两条可机械判定规则 + 合法/非法样例
 *
 * EN-1 入口表 ≡ playbook 目录：SKILL.md 里出现的每个 playbooks/<x>.md 都必须存在，
 *      playbooks/ 下每个 .md 都必须在入口表里有一行（漏登记 = 永远不会被路由到）。
 * EN-2 入口预算：SKILL.md ≤ 1000 字符（手动入口的全部常驻成本）。
 * EN-3 二元分流边界（铁律 12 对齐）：
 *      - 原型类 playbook（fix-existing / component-tweak）落点必须是 designs/ 原型且源码只读，
 *        指向直接做/改产品走 vibe-product.md；fix-existing 允许单块局部重排，跨页重做才转 greenfield-page.md。
 *      - 直接做/改产品类 playbook（vibe-product.md）落点在 src/，同时支持新建与既有页面改版，
 *        包含「产品结构快速对齐」与 ≤40 行的 `.design/SPEC.md` 模板，且仅在明确不动源码时切回原型流。
 *      - 任何 playbook 都不得再出现「落点：就地 / 就地改原文件」这类旧指令。
 * EN-4 3.1 口径一致性：invariants 铁律 12/13 边界不冲突、ui-quickfix 含口语审美→工程参数映射表、无宿主专属路径。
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

/** EN-3 扩展：二元分流、局部重排与 vibe-product 0→1 结构契约守卫 */
const binaryBoundary = (files) => {
  const out = [];
  for (const name of ["fix-existing.md", "component-tweak.md"]) {
    const body = files[name];
    if (!body) continue;
    if (!/designs\//.test(body) || !/(只读不写|不直接改写|不改项目源码)/.test(body)) {
      out.push(`${name} 未同时声明落点 designs/ 与源码只读（EN-3）`);
    }
    if (!/vibe-product\.md/.test(body)) {
      out.push(`${name} 未指明直接做/改产品应转 vibe-product.md（EN-3）`);
    }
    if (/落点\*{0,2}\s*[：:]\s*[^\n]*(?:直接[^\n]*src\/|`src\/`[^\n]*修改)/.test(body)) {
      out.push(`${name} 出现了直接落盘 src/ 的指令（EN-3）`);
    }
  }
  const fix = files["fix-existing.md"];
  if (fix) {
    if (!/单块局部重排/.test(fix)) out.push("fix-existing.md 未允许单块局部重排（EN-3）");
    if (!/(跨页面|跨页)[^\n]{0,30}greenfield-page\.md/.test(fix)) {
      out.push("fix-existing.md 未限定仅跨页面彻底重做才转 greenfield-page.md（EN-3）");
    }
  }
  const vibe = files["vibe-product.md"];
  if (vibe) {
    if (!/落点\*{0,2}\s*[：:][^\n]*src\//.test(vibe)) out.push("vibe-product.md 落点未指向 src/（EN-3）");
    if (/项目源码只读不写|落点\*{0,2}\s*[：:]\s*`?designs\//.test(vibe)) {
      out.push("vibe-product.md 误设了原型只读或 designs/ 落点（EN-3）");
    }
    if (!/新建/.test(vibe) || !/(改版|调整)/.test(vibe)) {
      out.push("vibe-product.md 必须同时覆盖新建与既有页面视觉/组件改版（EN-3）");
    }
    if (!/fix-existing\.md/.test(vibe)) out.push("vibe-product.md 未给出「不动源码、只出评审原型」分流出口（EN-3）");
    if (!/产品结构快速对齐/.test(vibe) || !/(Primary Action|主动作)/.test(vibe) || !/状态/.test(vibe)) {
      out.push("vibe-product.md 缺少「产品结构快速对齐」三要素（视图流/主动作/状态面）（EN-3）");
    }
    const specMatch = vibe.match(/```markdown\n(# \.design\/SPEC\.md[\s\S]*?)```/);
    if (!specMatch) {
      out.push("vibe-product.md 缺少 `.design/SPEC.md` 标准模板代码块（EN-3）");
    } else {
      const tpl = specMatch[1].trimEnd();
      const lines = tpl.split("\n").length;
      if (lines > 40) out.push(`.design/SPEC.md 模板 ${lines} 行 > 40 行（EN-3）`);
      for (const field of ["产品核心流与视图清单", "选用套件与桶皮肤", "Token", "五态覆盖位置"]) {
        if (!tpl.includes(field)) out.push(`.design/SPEC.md 模板缺少「${field}」（EN-3）`);
      }
    }
  }
  return out;
};

/** EN-4：invariants 铁律 12/13 口径、ui-quickfix 映射表与无宿主机路径 */
const HOST_PATH = /~\/\.pi\b|~\/\.dsh\b|~\/my-pi-skills\b/;
const invariantsBoundary = (text) => {
  const out = [];
  if (HOST_PATH.test(text)) out.push("invariants.md 出现宿主专属路径（EN-4）");
  if (!/vibe-product\.md/.test(text) || !/src\//.test(text)) {
    out.push("invariants.md 铁律 12 未对齐 vibe-product.md 落 src/ 的口径（EN-4）");
  }
  if (!/designs\/<slug>\//.test(text) || !/只读不写/.test(text)) {
    out.push("invariants.md 铁律 12 丢失了原型流只读不写边界（EN-4）");
  }
  if (/\*\*推论\*\*：改既有产品 ≠ 改既有代码/.test(text)) {
    out.push("invariants.md 仍残留旧「改既有产品 ≠ 改既有代码」一刀切推论（EN-4）");
  }
  if (!/(自主修复|自修)[^\n]{0,80}(2\s*轮|≤\s*2)/.test(text) || !/用户主动发起的多轮[^\n]{0,40}不受[^\n]{0,12}2\s*轮限制/.test(text)) {
    out.push("invariants.md 铁律 13 未区分「单轮自修死循环 ≤2 轮」与「用户主动多轮微调不受限」（EN-4）");
  }
  return out;
};

const quickfixMapping = (text) => {
  const out = [];
  if (HOST_PATH.test(text)) out.push("ui-quickfix.md 出现宿主专属路径（EN-4）");
  if (!/口语审美\s*→\s*工程参数/.test(text)) out.push("ui-quickfix.md 缺少「口语审美 → 工程参数」映射表（EN-4）");
  for (const param of ["--section-gap", "--accent", "--radius-", "44px"]) {
    if (!text.includes(param)) out.push(`ui-quickfix.md 映射表缺少确定性参数「${param}」（EN-4）`);
  }
  return out;
};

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

// ---------- 3.1 二元分流、产品结构对齐与迭代口径正/反例 ----------
const LEGAL_VIBE = [
  "# vibe-product",
  "**落点**：直接写入或修改项目源码（`src/`）。仅当明确不动源码时切 `fix-existing.md`。",
  "1. 新建与视觉/组件改版均走本流。",
  "2. **产品结构快速对齐**：视图清单 + Primary Action + 业务状态面（五态）。",
  "```markdown",
  "# .design/SPEC.md — 示例",
  "## 1. 产品核心流与视图清单",
  "## 2. 选用套件与桶皮肤",
  "## 3. 样式 / Token 落盘路径",
  "## 4. 关键交互与五态覆盖位置",
  "```",
].join("\n");
const LEGAL_FIX = [
  "# fix-existing",
  "**何时**：仅当不动源码或无前端工程时用；有前端工程直接改产品转 `vibe-product.md`。",
  "**落点**：`designs/<slug>/` 原型，项目源码只读不写。",
  "允许单块局部重排，仅跨页面彻底重做转 `greenfield-page.md`。",
].join("\n");
const LEGAL_TWEAK = [
  "# component-tweak",
  "**何时**：不动源码单点微调；直接改产品组件转 `vibe-product.md`。",
  "**落点**：`designs/<slug>/` 原型，源码只读不写。",
].join("\n");

check(
  binaryBoundary({ "vibe-product.md": LEGAL_VIBE, "fix-existing.md": LEGAL_FIX, "component-tweak.md": LEGAL_TWEAK }).length === 0,
  "合法写法：二元分流（vibe 写 src/ 支持改版+SPEC模板；fix/tweak 落 designs/ 只读）不报（EN-3）",
);
check(
  binaryBoundary({
    "vibe-product.md": "# vibe-product\n**落点**：`designs/demo/`，项目源码只读不写，仅支持新建。",
  }).length >= 4,
  "反例：vibe-product 退回只写 designs/、禁改源码且缺改版/对齐/SPEC 模板被 EN-3 拦住",
);
check(
  binaryBoundary({
    "fix-existing.md": "# fix-existing\n**落点**：直接修改 `src/` 原文件，禁止任何局部重排。",
    "component-tweak.md": "# component-tweak\n**落点**：直接修改 `src/`。",
  }).length >= 5,
  "反例：fix-existing / component-tweak 越界改 src/ 或禁单块局部重排被 EN-3 拦住",
);

const LEGAL_INV = [
  "铁律 12：直接做/改产品走 `vibe-product.md`（落 `src/`）；仅出评审原型落 `designs/<slug>/`，源码只读不写。",
  "铁律 13：单轮自主修复死循环 ≤ 2 轮；用户主动发起的多轮微调不受 2 轮限制。",
].join("\n");
check(invariantsBoundary(LEGAL_INV).length === 0, "合法写法：invariants 铁律 12/13 二元边界与自修止损口径不报（EN-4）");
check(
  invariantsBoundary("**推论**：改既有产品 ≠ 改既有代码，源码只读。\n铁律 13：所有修改最多 2 轮。").length >= 3,
  "反例：invariants 退回一刀切禁改代码与误限用户多轮微调被 EN-4 拦住",
);

const LEGAL_QF = "## 口语审美 → 工程参数速查表\n| 太挤 | `--section-gap` | `--accent` | `--radius-md` | 44px |";
check(quickfixMapping(LEGAL_QF).length === 0, "合法写法：ui-quickfix 含口语映射表与确定性参数不报（EN-4）");
check(
  quickfixMapping("# 视觉迭代\n仅写主观感受，无映射表，路径 ~/.pi/x").length >= 5,
  "反例：ui-quickfix 缺口语映射表或含宿主路径被 EN-4 拦住",
);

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
const invText = readFileSync(join(SKILL_DIR, "references/invariants.md"), "utf8");
const qfText = readFileSync(join(SKILL_DIR, "references/ui-quickfix.md"), "utf8");
const boundaryIssues = binaryBoundary(books);
const invIssues = invariantsBoundary(invText);
const qfIssues = quickfixMapping(qfText);
const hostLeaks = [
  ["SKILL.md", skill],
  ...Object.entries(books),
].filter(([, body]) => HOST_PATH.test(body)).map(([name]) => name);

const violations = [
  ...entry(skill, dirFiles, exists),
  ...budget(skill),
  ...noSourceEdit(books, ["fix-existing.md", "component-tweak.md"]),
  ...boundaryIssues,
  ...invIssues,
  ...qfIssues,
  ...hostLeaks.map((n) => `${n} 含宿主专属路径（EN-4）`),
];
check(violations.length === 0, `真实数据：${dirFiles.length} 份 playbook 与入口一一对应（EN-1）`);
check(budget(skill).length === 0, `真实数据：SKILL.md ${[...skill].length} 字符 ≤ ${LIMIT}（EN-2）`);
check(
  noSourceEdit(books, ["fix-existing.md", "component-tweak.md"]).length === 0,
  "真实数据：改既有产物的落点是 designs/ 原型，无改源码指令（EN-3）",
);
check(boundaryIssues.length === 0, "真实数据：二元分流、局部重排与 vibe-product 0→1 契约通过（EN-3）");
check(invIssues.length === 0, "真实数据：invariants 铁律 12/13 口径对齐（EN-4）");
check(qfIssues.length === 0, "真实数据：ui-quickfix 口语审美→工程参数映射表完整（EN-4）");
check(hostLeaks.length === 0, "真实数据：SKILL.md 与 playbooks 无宿主专属路径（EN-4）");
for (const v of violations) console.log(`   · ${v}`);

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
