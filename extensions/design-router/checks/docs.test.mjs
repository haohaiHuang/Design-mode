/**
 * checks/docs.test.mjs — DOC-1..7：文档改线断言（零依赖）
 *
 * 为什么给文档写测试：改线靠"下次记得改"必然回退。2026-11-04 T2a 的教训是
 * 「规则写在文档里但没人执行」——这里把七条改线钉成可复算的判据，改回旧措辞即红。
 *
 * DOC-1 环节 2 不再「Kami 打底（所有场景常驻）」，改从 design_tokens <桶> 取契约
 * DOC-2 环节 4 三查按桶生效（Kami 三查只对 warmpaper，其余桶查自己的可测特征）
 * DOC-3 SKILL 数据源含 assets（桶契约与签名，只经 design_tokens 取用）
 * DOC-4 registry 的 C 段有桶契约条目，但不新增 resources 条目（不扩 registry）
 * DOC-5 workflow 的 1c 首行改用 design-render，只指向 SPEC §6.3，不复制规则表
 * DOC-6 ui-quickfix 用同一条命令、同一字样，不退回「人工逐条看截图」
 * DOC-7 README 有「CLI: design-render」段：用法 / 退出码 0·1·2 / 证据目录
 *
 * 每条规则都配"合法写法不报"的反例（改写后的同义措辞必须通过），防止断言把人
 * 逼成只认一种字面写法。
 *
 * 运行: node checks/docs.test.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = join(here, "../../../skills/design-mode");

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

/** 取 markdown 里以 startRe 开头、到 endRe 之前的一段（找不到就返回空串） */
const between = (text, startRe, endRe) => {
  const start = text.search(startRe);
  if (start < 0) return "";
  const rest = text.slice(start + 1);
  const end = rest.search(endRe);
  return end < 0 ? rest : rest.slice(0, end);
};
const section = (text, label) =>
  between(text, new RegExp(`^## ${label}`, "m"), /^## /m);

// ---------- 纯判据：输入文本 → 违例列表（便于跑合法/非法样例）----------
const doc1 = (workflow) => {
  const s = section(workflow, "环节 2");
  const out = [];
  if (!s) return ["找不到「## 环节 2」段落"];
  if (/Kami 打底|所有场景常驻/.test(s)) out.push("环节 2 仍把 Kami 当所有场景常驻打底（DOC-1）");
  if (!/design_tokens/.test(s)) out.push("环节 2 没有指向 design_tokens 取桶契约（DOC-1）");
  return out;
};

const doc2 = (workflow) => {
  const s = section(workflow, "环节 4");
  const out = [];
  if (!s) return ["找不到「## 环节 4」段落"];
  if (!/三查/.test(s)) out.push("环节 4 丢了三查（DOC-2）");
  if (!/(warmpaper[^\n]{0,120}三查|三查[^\n]{0,120}warmpaper)/.test(s))
    out.push("环节 4 的三查没有按桶限定（应写明只对 warmpaper 生效）（DOC-2）");
  if (/Kami 三查：取色/.test(s)) out.push("环节 4 仍把 Kami 三查当无分支的通用验收尺（DOC-2）");
  return out;
};

const doc3 = (skill) => {
  const out = [];
  if (!/assets\//.test(skill)) out.push("SKILL 没有把 assets 列为数据源（DOC-3）");
  // 2026-12-03 去平台化：技能正文不再绑能力名，只要求「说明走桶契约 + 指向能力清单」。
  if (!/桶契约|null/i.test(skill) && !/tools\.md/.test(skill))
    out.push("SKILL 没有说明 assets 怎么取用、也没指向能力清单（DOC-3）");
  return out;
};

const doc4 = (registryMd, resources = []) => {
  const s = section(registryMd, "C 约束模板");
  const out = [];
  if (!/桶契约/.test(s)) out.push("registry 的 C 段没有桶契约条目（DOC-4）");
  if (!/design_tokens/.test(s)) out.push("registry 的 C 段没有指向 design_tokens（DOC-4）");
  const leaked = resources.filter((r) => /桶契约/.test(r.name || ""));
  if (leaked.length) out.push(`桶契约被登记成 registry 资源条目（会扩资源计数）：${leaked.map((r) => r.name).join(", ")}`);
  return out;
};

// 2026-12-03 去平台化：原先 DOC-5/6 要求三处逐字出现同一条宿主专属命令
// （node ~/.pi/.../design-render.mjs）。那条规则把技能和某一个宿主绑死了，与「技能通用」冲突，
// 改为反向断言：正文里**不得**出现宿主绝对路径，且渲染核对必须写清退化（拿不到渲染证据时怎么标）。
const HOST_PATH = /~\/\.pi\b|~\/\.dsh\b|~\/my-pi-skills\b/;
// DOC-7 例外：README 是**本实现自己的文档**，写清自家的 CLI 与路径正是它该做的事；
// 去平台化约束的是**技能正文**（跨宿主共享），不是实现文档。
const DOC_CMD =
  "node ~/.pi/agent/extensions/design-router/scripts/design-render.mjs <产物> --size desktop,mobile --json";
const OLD_MANUAL = /人工逐条看截图|逐条看截图/;

/** 取环节 4 的 1c 段：从 `1c.` 到下一个 `2.` 步骤之前 */
const oneCBlock = (workflow) => {
  const start = workflow.search(/^1c\./m);
  if (start < 0) return "";
  const rest = workflow.slice(start);
  const end = rest.search(/\n2\.\s/);
  return end < 0 ? rest : rest.slice(0, end);
};

const doc5 = (workflow) => {
  const s = oneCBlock(workflow);
  const out = [];
  if (!s) return ["找不到「1c 渲染核对」段"];
  if (HOST_PATH.test(s)) out.push("1c 里出现了宿主专属绝对路径（技能必须与平台无关）（DOC-5）");
  if (!/(未核对|声明|标注|任一能)/.test(s)) out.push("1c 没写拿不到渲染证据时怎么降级（DOC-5）");
  if (!/§6\.3/.test(s)) out.push("1c 没有指向 SPEC §6.3（DOC-5）");
  if (OLD_MANUAL.test(s)) out.push("1c 仍有「人工逐条看截图」的旧措辞（DOC-5）");
  if ((s.match(/RND-[1-8]/g) ?? []).length > 1) out.push("1c 复制了 RND 规则表（只允许「RND-1..8」一处指引）（DOC-5）");
  return out;
};

const doc6 = (ui) => {
  const out = [];
  if (HOST_PATH.test(ui)) out.push("ui-quickfix 里出现了宿主专属绝对路径（技能必须与平台无关）（DOC-6）");
  if (!/§6\.3/.test(ui)) out.push("ui-quickfix 没有指向 SPEC §6.3（DOC-6）");
  if (OLD_MANUAL.test(ui)) out.push("ui-quickfix 仍有「人工逐条看截图」的旧措辞（DOC-6）");
  return out;
};

const doc7 = (readme) => {
  const out = [];
  if (!/^## CLI: design-render$/m.test(readme)) out.push("README 没有「## CLI: design-render」段（DOC-7）");
  if (!readme.includes(DOC_CMD)) out.push("README 的 CLI 段没有同一条命令（DOC-7）");
  if (!/用法/.test(readme)) out.push("README 的 CLI 段没有用法（DOC-7）");
  if (!/退出码[\s\S]{0,100}0[\s\S]{0,120}1[\s\S]{0,120}2/.test(readme))
    out.push("README 的 CLI 段没有写清退出码 0/1/2（DOC-7）");
  if (!/~\/\.pi\/design-evidence\/<slug>/.test(readme)) out.push("README 的 CLI 段没有证据目录（DOC-7）");
  if (OLD_MANUAL.test(readme)) out.push("README 仍有「人工逐条看截图」的旧措辞（DOC-7）");
  return out;
};

const report = (issues, label) => check(issues.length === 0, `${label}${issues.length ? `：${issues.join("；")}` : ""}`);

// ---------- ① 当前仓库的相关文档必须全绿 ----------
const workflow = readFileSync(join(SKILL_DIR, "references/workflow.md"), "utf8");
const skill = readFileSync(join(SKILL_DIR, "SKILL.md"), "utf8");
const registryMd = readFileSync(join(SKILL_DIR, "references/registry.md"), "utf8");
const uiQuickfix = readFileSync(join(SKILL_DIR, "references/ui-quickfix.md"), "utf8");
const readme = readFileSync(join(here, "../README.md"), "utf8");
const registry = JSON.parse(readFileSync(join(here, "../../../tools/data/registry.json"), "utf8"));

report(doc1(workflow), "DOC-1 当前 workflow 环节 2 从桶契约起手");
report(doc2(workflow), "DOC-2 当前 workflow 环节 4 三查按桶");
report(doc3(skill), "DOC-3 当前 SKILL 数据源含 assets");
report(doc4(registryMd, registry.resources), "DOC-4 当前 registry 有 C 段桶契约条目且未扩资源");
report(doc5(workflow), "DOC-5 当前 workflow 的 1c 指向 design-render");
report(doc6(uiQuickfix), "DOC-6 当前 ui-quickfix 用同一条 design-render 命令");
report(doc7(readme), "DOC-7 当前 README 有 design-render CLI 段");

// ---------- ② 反例：旧措辞必须红（证明断言不是恒真）----------
const OLD_ENV2 = `## 环节 2 · 定义约束

1. 取 Kami 十条不变量 + design-tokens.css 打底（所有场景常驻）
2. 从选定候选提取色板
`;
check(doc1(OLD_ENV2).length > 0, "反例：旧措辞「Kami 打底（所有场景常驻）」被 DOC-1 拦住");

const OLD_ENV4 = `## 环节 4 · 校验

2. Kami 三查：取色 R≥G>B / 品牌色面积 ≤5% / 页面密度 60-80%
`;
check(doc2(OLD_ENV4).length > 0, "反例：无桶限定的「Kami 三查：取色」被 DOC-2 拦住");

check(doc3("# Design References\n\n资源见 references/registry.md。\n").length > 0, "反例：SKILL 不提 assets 被 DOC-3 拦住");
check(
  doc4("## C 约束模板\n\n| 资源 | 形态 |\n| --- | --- |\n", []).length > 0,
  "反例：C 段没有桶契约被 DOC-4 拦住",
);
check(
  doc4("## C 约束模板\n\n桶契约见 assets/tokens/\n", [{ name: "8 桶 token 契约" }]).length > 0,
  "反例：把桶契约登记成 registry 资源条目被 DOC-4 拦住（不扩 registry）",
);

// ---------- ③ 合法写法不报（同义改写必须通过）----------
const LEGAL_ENV2 = `## 环节 2 · 定义约束

1. 先调 design_tokens 取主桶契约（33 变量 + 3 组件），再按候选补三条。
`;
check(doc1(LEGAL_ENV2).length === 0, "合法写法：用 design_tokens 起手不报（DOC-1）");

const LEGAL_ENV4 = `## 环节 4 · 校验

2. 三查按桶：warmpaper 桶照跑 Kami 三查（R≥G>B / 面积 ≤5% / 密度 60-80%），其余桶查自己的可测特征。
`;
check(doc2(LEGAL_ENV4).length === 0, "合法写法：把三查限定给 warmpaper 桶不报（DOC-2）");

check(
  doc3("# Skill\n\n桶契约在 `assets/signature.json`，用 `design_tokens` 取片段。\n").length === 0,
  "合法写法：提到 assets/ 与 design_tokens 即通过（DOC-3）",
);

const LEGAL_REG = `## C 约束模板

> 桶契约：assets/tokens/<bucket>.css + assets/signature.json，用 design_tokens 取。

## E 执行工具
`;
check(doc4(LEGAL_REG, []).length === 0, "合法写法：C 段写清桶契约与工具不报（DOC-4）");
// 假阳性守卫：R 段里出现「桶」不能当成 C 段条目
check(
  doc4("## R 调研源\n\n| 资源 | 桶 |\n| --- | --- |\n", []).length > 0,
  "误报守卫：R 段的「桶」不算 C 段条目（DOC-4）",
);

// ---------- ④ DOC-5..7：反例与合法写法 ----------
check(
  doc5(`## 环节 4 · 校验

1c. 渲染核对：人工逐条看截图，确认没有溢出。
`).length > 0,
  "反例：1c 退回「人工逐条看截图」被 DOC-5 拦住",
);
check(
  doc5(`## 环节 4 · 校验

1c. 渲染核对：跑 ${DOC_CMD}
    RND-1 | 注释自毁 | error
    RND-2 | 逐元素溢出 | error
    RND-3 | 令牌断链 | error
`).length > 0,
  "反例：1c 复制 RND 规则表被 DOC-5 拦住",
);

const LEGAL_1C = `## 环节 4 · 校验

1c. 渲染核对：用任一能渲染的手段出截图与计算样式（实现见 tools.md）

    规则集 RND-1..8 与退出码见 SPEC §6.3；工具判机器可判项，人只看气质。
    拿不到渲染证据时标「未核对」，不得声称通过。
    图表读数逐项对齐仍由人做。

2. 三查按桶生效（warmpaper 桶照跑 Kami 三查）。
`;
check(doc5(LEGAL_1C).length === 0, "合法写法：1c 用同一条命令并指向 §6.3 不报（DOC-5）");

check(
  doc6("- 渲染核对：人工逐条看截图，确认按钮没被裁掉。\n").length > 0,
  "反例：ui-quickfix 退回人工看截图被 DOC-6 拦住",
);
const LEGAL_UI = `# 视觉迭代

- 渲染核对：用任一能渲染的手段出截图与计算样式（实现见 tools.md）
  规则集与退出码见 SPEC §6.3。
`;
check(doc6(LEGAL_UI).length === 0, "合法写法：ui-quickfix 用同一条命令不报（DOC-6）");

check(doc7("## 工具\n\n| 工具 | 作用 |\n| --- | --- |\n").length > 0, "反例：README 没有 design-render CLI 段被 DOC-7 拦住");
const LEGAL_README = `## CLI: design-render

用法：\`${DOC_CMD}\`

- **退出码**：0 = 无 error / 1 = 有 error 或运行失败 / 2 = 跳过（无浏览器）。
- **证据目录**：\`~/.pi/design-evidence/<slug>/\`（截图与 render.json）。
`;
check(doc7(LEGAL_README).length === 0, "合法写法：README 写清用法、退出码与证据目录不报（DOC-7）");

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
