/**
 * checks/links.test.mjs — LN-1 本 skill 内所有相对 .md 链接必须可达
 *
 * 起因：P2 拆结构时我从上游抄入 4 份规则文件，它们内部的相对链接（typography.md /
 * component-cookbook.md / macrostructures.md …）指向没抄的目标，审计查出 15 个断链目标
 * （39 处引用）——失效不报错，模型会白读一次、然后多半凭印象继续。
 *
 * 判据：SKILL.md + playbooks/*.md + references/**\/*.md 里每个 `](x.md)` 解析出的目标必须存在。
 * 覆盖不到：URL 链接（http…）、锚点（#…）、非 .md 资源（css/png）——那些另有 DR-A2 管。
 *
 * 运行: node checks/links.test.mjs
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = join(here, "../../../skills/design-mode");

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? "✅" : "❌"} ${label}`);
  if (!ok) failed++;
};

const markdownFiles = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) markdownFiles(p, out);
    else if (name.endsWith(".md")) out.push(p);
  }
  return out;
};

/** 纯判据：返回 [{file, target}]，file 已相对 SKILL_DIR；target 原样 */
export const deadLinks = (files, exists = () => true) => {
  const bad = [];
  for (const { path, body } of files) {
    for (const m of body.matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)) {
      const target = m[1];
      if (/^[a-z]+:/i.test(target)) continue;
      const abs = resolve(dirname(path), target);
      if (!exists(abs)) bad.push({ file: relative(SKILL_DIR, path), target });
    }
  }
  return bad;
};

const existsAt = (p) => existsSync(p);
const sample = (body, path = join(SKILL_DIR, "references/x.md")) => [{ path, body }];

// ---------- 纯判据样例 ----------
check(deadLinks(sample("见 [a](b.md)"), () => true).length === 0, "合法写法：链接目标存在不报（LN-1）");
check(deadLinks(sample("见 [a](b.md)"), () => false).length === 1, "反例：目标不存在被 LN-1 拦住");
check(deadLinks(sample("见 [a](https://x.com/a.md)"), () => false).length === 0, "合法写法：URL 链接不参与 LN-1");
check(deadLinks(sample("见 [a](b.md#sec)"), () => false).length === 1, "合法写法：带锚点仍按文件存在性判");

// ---------- 真实数据 ----------
const files = [join(SKILL_DIR, "SKILL.md"), ...markdownFiles(join(SKILL_DIR, "playbooks")), ...markdownFiles(join(SKILL_DIR, "references"))]
  .filter((p) => existsSync(p))
  .map((path) => ({ path, body: readFileSync(path, "utf8") }));

const real = deadLinks(files, existsAt);
check(files.length > 50, `真实数据：扫了 ${files.length} 份 markdown（LN-1）`);
check(real.length === 0, `真实数据：${real.length} 个断链${real.length ? " → " + real.slice(0, 5).map((d) => `${d.file}→${d.target}`).join(" / ") : ""}（LN-1）`);

console.log(failed ? `\n❌ ${failed} 条失败` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
