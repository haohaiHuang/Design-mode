/**
 * checks/run-tests.mjs — 一键跑 checks/ 下全部 *.test.mjs（零依赖）
 *
 * 运行: bun checks/run-tests.mjs
 *
 * 各测试文件自己 process.exit(0/1)，这里只负责汇总 + 决定整体退出码。
 * 用 process.execPath 而不是写死 "bun"，这样 node ≥ v23.6 也能跑。
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = import.meta.dirname ?? fileURLToPath(new URL(".", import.meta.url)); // Node ≥20.11 有 dirname；Bun 也有 dir
const files = readdirSync(dir)
  .filter((f) => f.endsWith(".test.mjs"))
  .sort();

let failed = 0;
let asserts = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [join(dir, f)], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  const out = r.stdout ?? "";
  asserts += (out.match(/^✅/gm) ?? []).length;
  const bad = (out.match(/^❌.*/gm) ?? []).length;
  const ok = r.status === 0 && bad === 0;
  if (!ok) failed++;
  console.log(`  ${ok ? "✅" : "❌"} ${f.padEnd(22)} ${ok ? `${(out.match(/^✅/gm) ?? []).length} 断言` : out.trim().split("\n").join("\n     ")}`);
}
console.log(`\n${files.length - failed}/${files.length} 个文件通过，共 ${asserts} 断言`);
process.exit(failed ? 1 : 0);
