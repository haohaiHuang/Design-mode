/**
 * checks/pi-harness.mjs — 装载真 index.ts 的零依赖桩（供 tool 级端到端测试复用）
 *
 * 测的是 index.ts 的真 default export（用 registerHooks 桩掉 pi 运行时才有的 `typebox`），
 * 不是复刻逻辑。调用方负责零副作用（只调用只读工具）。
 *
 * bun 没有 module.registerHooks、也不能剥 .ts → **委派 node 重跑调用方文件**
 * （不是「跳过」：跳过 = 守卫在 README 广告的跑法下静默失效，比没有更糟）；
 * 只认 bun 才委派 —— 否则旧 node（无 registerHooks）会自重生成无限进程链。
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export async function loadTools(self) {
  // 动态 import：bun 里 node:module 存在但无 registerHooks（静态 import 会直接 SyntaxError 而轮不到这里的守卫）
  const { registerHooks } = await import("node:module").catch(() => ({ registerHooks: undefined }));
  if (typeof registerHooks !== "function") {
    if (!process.versions.bun) {
      console.log("❌ 本项需要 node ≥ 22.15（module.registerHooks + .ts type-stripping），当前 node " + process.version + " 不支持");
      process.exit(1);
    }
    const r = spawnSync("node", [self], { stdio: "inherit" });
    if (r.error) console.error("❌ 委派 node 失败：" + r.error.message);
    process.exit(r.status ?? 1);
  }

  const HERE = fileURLToPath(new URL(".", import.meta.url)); // checks/
  const EXT = join(HERE, "..");
  // 参数 schema 用不到（测试不做校验），只用它把 index.ts 拉起来
  const TYPEBOX_STUB =
    "data:text/javascript," + encodeURIComponent("export const Type = new Proxy({}, { get: () => (...a) => ({}) });");
  registerHooks({
    resolve(spec, context, next) {
      if (spec === "typebox") return { url: TYPEBOX_STUB, shortCircuit: true };
      return next(spec, context);
    },
  });

  const tools = {};
  const pi = new Proxy(
    {},
    {
      get: (_t, k) =>
        k === "registerTool"
          ? (t) => {
              tools[t.name] = t;
            }
          : () => {},
    },
  );
  (await import(join(EXT, "index.ts"))).default(pi);

  /** 调一个已注册工具，返回它的原始结果（content + details） */
  const runRaw = (name, params) =>
    tools[name].execute("test", params, null, null, { ui: { notify() {} } });

  return {
    EXT,
    tools,
    runRaw,
    /** 调一个已注册工具，返回它的 text 输出 */
    run: (name, params) => runRaw(name, params).then((r) => r.content[0].text),
  };
}
