/**
 * scripts/cdp.mjs — 零依赖 CDP 通道：launch → evaluate → screenshot → close
 *
 * 为什么不用 puppeteer/playwright：全仓零 npm 依赖（SPEC §4.5）。Node ≥22 自带
 * 全局 WebSocket，够直连 DevTools 协议，剩下的只是 JSON 收发。
 *
 * 本机实测（见 docs/design-assets/CHANNEL.md）：
 *   · `--headless=new --window-size=375` 的 innerWidth 恒为 500 —— macOS 上有最小窗口宽，
 *     拿到的是"500 宽布局"而非 375，截出来的图看着正常但是假图（HANDOFF §9）。
 *   · 唯一可靠的做法是 `Emulation.setDeviceMetricsOverride`，本模块的 setViewport 就是它。
 *
 * 进程卫生是硬要求：
 *   · 子进程以 detached 启动 → 成为进程组组长，退出时按**进程组**杀，连带 Chrome 的帮手进程；
 *   · close() 必须等到 exit 事件（Node 借此回收，不留僵尸），再断言 pid 消失与端口释放；
 *   · 任何一步超过 15s 都杀掉浏览器并 reject，不允许挂住调用方；
 *   · 进程退出前兜底再杀一次，避免 node 崩溃时留下孤儿。
 *
 * 浏览器缺失不是失败而是跳过：抛 BrowserUnavailableError，其 skipLine 就是
 * SPEC §6.3 规定的 `SKIP: no browser (RND-0)`；退出码由调用方按 --allow-skip 决定。
 */
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { analyzePng } from "./png.mjs";

/** 默认单步超时：15s 必杀（SPEC 与 PLAN T3 都钉了这个数） */
export const DEFAULT_TIMEOUT_MS = 15000;

/** 退出码：0 通过 / 1 失败 / 2 跳过（跳过也非零，逼调用方显式处理） */
export const EXIT = { OK: 0, FAIL: 1, SKIP: 2 };

/** 本机没有可用浏览器时抛这个；skipLine 与 SPEC §6.3 逐字一致 */
export class BrowserUnavailableError extends Error {
  constructor(message = "找不到 Chrome / Chromium / Edge") {
    super(message);
    this.name = "BrowserUnavailableError";
    this.code = "RND-0";
    this.skipLine = "SKIP: no browser (RND-0)";
  }
}

const CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
];

const PATH_NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"];

const isExecutable = (p) => {
  try {
    accessSync(p, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

/**
 * 找浏览器：DESIGN_BROWSER 显式指定 > 常见安装位置 > PATH。
 * 找不到返回 null（由调用方决定 SKIP 的措辞），不在这里抛错。
 */
export function findBrowser(env = process.env) {
  const explicit = env.DESIGN_BROWSER?.trim();
  if (explicit) return isExecutable(explicit) ? explicit : null;

  for (const p of CANDIDATES) if (isExecutable(p)) return p;

  const which = spawnSync("sh", ["-c", `command -v ${PATH_NAMES.join(" ")} || true`], { encoding: "utf8" });
  const hit = (which.stdout ?? "").split("\n").map((s) => s.trim()).find(Boolean);
  return hit && isExecutable(hit) ? hit : null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LIVE = new Set();
let exitHookInstalled = false;
function installExitHook() {
  if (exitHookInstalled) return;
  exitHookInstalled = true;
  // node 非正常退场时的兜底：同步 SIGKILL 整个进程组（退出钩子里只能同步做这个）
  process.on("exit", () => {
    for (const s of LIVE) {
      try {
        process.kill(-s.pid, "SIGKILL");
      } catch {
        /* 已经死了 */
      }
    }
  });
}

/** pid 是否真的消失（ESRCH 才算消失；EPERM 表示进程还在） */
export function pidGone(pid) {
  if (!pid) return true;
  try {
    process.kill(pid, 0);
    return false;
  } catch (e) {
    return e.code === "ESRCH";
  }
}

/** 端口是否真的释放：能连上就是没释放 */
export async function portFree(port, { attempts = 20, delayMs = 100 } = {}) {
  for (let i = 0; i < attempts; i++) {
    const open = await new Promise((resolve) => {
      const sock = connect({ port, host: "127.0.0.1" });
      const done = (v) => {
        sock.destroy();
        resolve(v);
      };
      sock.setTimeout(300, () => done(true));
      sock.once("connect", () => done(true));
      sock.once("error", () => done(false));
    });
    if (!open) return true;
    await sleep(delayMs);
  }
  return false;
}

/** 这个 profile 目录还被哪些进程占着（僵尸检查：正常应返回空数组） */
export function processesUsingProfile(profileDir) {
  const r = spawnSync("ps", ["-ax", "-o", "pid=,command="], { encoding: "utf8" });
  return (r.stdout ?? "")
    .split("\n")
    .filter((line) => line.includes(profileDir))
    .map((line) => line.trim())
    .filter(Boolean);
}

class CdpSession {
  constructor({ child, port, profileDir, ws, opTimeout }) {
    this.child = child;
    this.pid = child.pid;
    this.port = port;
    this.profileDir = profileDir;
    this.opTimeout = opTimeout;
    this._ws = ws;
    this._id = 0;
    this._pending = new Map();
    this._closed = false;
    this._killReason = null;
    this._killed = false;
    if (ws) this._bind(ws);
  }

  /** 绑定 ws（launch 里连上之后再挂，避免 ws=null 时 addEventListener 崩） */
  _bind(ws) {
    this._ws = ws;
    ws.addEventListener("message", (ev) => {
      let msg;
      try {
        msg = JSON.parse(typeof ev.data === "string" ? ev.data : Buffer.from(ev.data).toString("utf8"));
      } catch {
        return;
      }
      if (!msg.id) return; // 事件（Page.lifecycleEvent 等）不在这里处理
      const slot = this._pending.get(msg.id);
      if (!slot) return;
      this._pending.delete(msg.id);
      clearTimeout(slot.timer);
      if (msg.error) slot.reject(new Error(`CDP ${slot.method} 失败：${msg.error.message ?? JSON.stringify(msg.error)}`));
      else slot.resolve(msg.result);
    });
    ws.addEventListener("close", () => {
      for (const [, slot] of this._pending) {
        clearTimeout(slot.timer);
        slot.reject(new Error("CDP WebSocket 已断开"));
      }
      this._pending.clear();
    });
  }

  /** 底层命令；自带超时，超时即杀（"15s 必杀"就落在这里） */
  send(method, params = {}, { timeoutMs = this.opTimeout } = {}) {
    if (this._closed) return Promise.reject(new Error("CDP 会话已关闭"));
    const id = ++this._id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(id);
        this.kill(`CDP 超时：${method} 超过 ${timeoutMs}ms`);
        reject(new Error(`CDP 超时：${method} 超过 ${timeoutMs}ms → 已杀掉浏览器（pid ${this.pid}）`));
      }, timeoutMs);
      this._pending.set(id, { resolve, reject, timer, method });
      try {
        this._ws.send(JSON.stringify({ id, method, params }));
      } catch (e) {
        clearTimeout(timer);
        this._pending.delete(id);
        reject(e);
      }
    });
  }

  /** 求值并取回 by value 的结果；页面里抛异常也转成 reject（不吞） */
  async evaluate(expression, { awaitPromise = true, timeoutMs } = {}) {
    const r = await this.send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise, userGesture: true },
      { timeoutMs },
    );
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error(`页面内求值抛错：${d.exception?.description ?? d.text ?? "unknown"}`);
    }
    return r.result?.value;
  }

  /** 视口：**必须**走 Emulation，`--window-size` 在 macOS 上会被抬到 500 */
  async setViewport({ width, height, deviceScaleFactor = 1 }) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: height ?? 800,
      deviceScaleFactor,
      mobile: false, // mobile:true 会改 UA 与滚动条行为，截图核对不需要
    });
    // 回读一次做自检：拿不到目标宽就当场失败，别让假图流到后面
    const got = await this.evaluate("innerWidth");
    if (got !== width) {
      throw new Error(`视口断言失败：期望 innerWidth=${width}，实际 ${got}（通道伪影，见 CHANNEL.md）`);
    }
    return got;
  }

  async goto(url, { timeoutMs = this.opTimeout } = {}) {
    await this.send("Page.navigate", { url }, { timeoutMs });
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const state = await this.evaluate("document.readyState").catch(() => "loading");
      if (state === "complete") return;
      if (Date.now() > deadline) throw new Error(`页面加载超时：${url}`);
      await sleep(50);
    }
  }

  /** 截图（视口大小，PNG），返回 Buffer */
  async screenshot({ fullPage = false } = {}) {
    let clip;
    if (fullPage) {
      const size = await this.evaluate(
        "JSON.stringify({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight})",
      );
      const { w, h } = JSON.parse(size);
      clip = { x: 0, y: 0, width: w, height: h, scale: 1 };
    }
    const r = await this.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: Boolean(fullPage),
      ...(clip ? { clip } : {}),
    });
    return Buffer.from(r.data, "base64");
  }

  /** 杀进程组（幂等） */
  kill(reason = "close") {
    if (!this._killed) {
      this._killed = true;
      this._killReason = reason;
      try {
        process.kill(-this.pid, "SIGKILL"); // 进程组：连带 Chrome 的帮手
      } catch {
        try {
          this.child.kill("SIGKILL");
        } catch {
          /* 已经死了 */
        }
      }
      try {
        this._ws.close();
      } catch {
        /* ignore */
      }
    }
  }

  /**
   * 关通道并**实测**进程卫生：等 exit（回收 → 无僵尸）、断言 pid 消失、端口释放、无残留进程。
   * @returns {Promise<{pid:number,pidGone:boolean,portFree:boolean,leftovers:string[],reason:string|null}>}
   */
  async close() {
    if (this._closed) {
      return { pid: this.pid, pidGone: pidGone(this.pid), portFree: await portFree(this.port), leftovers: [], reason: this._killReason };
    }
    this._closed = true;
    LIVE.delete(this);

    this.kill(this._killReason ?? "close");
    await new Promise((resolve) => {
      if (this.child.exitCode !== null || this.child.signalCode !== null) return resolve();
      const timer = setTimeout(resolve, 3000);
      this.child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });

    const gone = pidGone(this.pid);
    const free = await portFree(this.port);
    const leftovers = processesUsingProfile(this.profileDir);
    try {
      rmSync(this.profileDir, { recursive: true, force: true });
    } catch {
      /* 临时目录清不掉不影响判定 */
    }
    return { pid: this.pid, pidGone: gone, portFree: free, leftovers, reason: this._killReason };
  }
}

/**
 * 启动浏览器并返回会话。
 * @param {object} o
 * @param {number} [o.width] 视口宽（走 Emulation，不用 --window-size 决定布局）
 * @param {number} [o.height]
 * @param {number} [o.deviceScaleFactor]
 * @param {string} [o.url]   启动后导航到它（file:// 或 http(s) 或 data:）
 * @param {number} [o.timeoutMs] 单步超时，默认 15000
 * @param {string} [o.browser] 显式浏览器路径
 * @param {boolean} [o.emulateViewport] 默认 true。false 只用于复现 375 伪影（对照实验），
 *        正常渲染一律 true —— 这是本机拿到真视口的唯一途径
 */
export async function launch({
  width = 1440,
  height = 900,
  deviceScaleFactor = 1,
  url,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  browser,
  emulateViewport = true,
} = {}) {
  const exe = browser ?? findBrowser();
  if (!exe) throw new BrowserUnavailableError();

  // 启动预算与「单步操作超时」分家：`timeoutMs` 是给 evaluate/screenshot 的，
  // 启动（建 profile + Chrome 冷启 + 拿 ws）从来不该被它压到几百毫秒 —— 那会偶发假红（T3 实测踩过）。
  const startupMs = Math.max(DEFAULT_TIMEOUT_MS, timeoutMs);
  const profileDir = mkdtempSync(join(tmpdir(), "design-router-cdp-"));
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-component-update",
    `--user-data-dir=${profileDir}`,
    "--remote-debugging-port=0",
    // 只是给窗口一个初始尺寸；真正的视口由 Emulation 定（否则 375 会被抬成 500）
    `--window-size=${width},${height}`,
    "about:blank",
  ];

  const child = spawn(exe, args, { detached: true, stdio: ["ignore", "ignore", "pipe"] });
  let stderrTail = "";
  let spawnError = null;
  child.on("error", (e) => {
    spawnError = e;
  });
  child.stderr?.on("data", (d) => {
    stderrTail = (stderrTail + d.toString()).slice(-2000);
  });
  const session = new CdpSession({ child, port: 0, profileDir, ws: null, opTimeout: timeoutMs });
  LIVE.add(session);
  installExitHook();

  const fail = async (message) => {
    session.kill("launch-failed");
    await session.close();
    throw new Error(`${message}${stderrTail ? `\n浏览器 stderr 末段：\n${stderrTail.trim()}` : ""}`);
  };

  try {
    // 1) DevToolsActivePort：port=0 让内核分配，避开端口占用竞争
    const portFile = join(profileDir, "DevToolsActivePort");
    const deadline = Date.now() + startupMs;
    let port = 0;
    while (!port) {
      if (spawnError) await fail(`无法启动浏览器（${spawnError.message}）：${exe}`);
      if (child.exitCode !== null) await fail(`浏览器启动后立刻退出（code ${child.exitCode}）`);
      if (existsSync(portFile)) {
        const [first] = readFileSync(portFile, "utf8").split("\n");
        const n = Number(first);
        if (Number.isInteger(n) && n > 0) port = n;
      }
      if (Date.now() > deadline) await fail(`等待 DevToolsActivePort 超时（${startupMs}ms）`);
      if (!port) await sleep(30);
    }
    session.port = port;

    // 2) 拿到 page target 的 ws 地址
    let target;
    while (!target) {
      if (Date.now() > deadline) await fail(`等待 page target 超时（${startupMs}ms）`);
      try {
        const list = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json());
        target = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      } catch {
        /* 还没起来 */
      }
      if (!target) await sleep(30);
    }

    // 3) 连 page 的 ws（直接连页面，省掉 Target.attachToTarget 的 sessionId 搬运）
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`WebSocket 连接超时（${startupMs}ms）`)), startupMs);
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener("error", () => {
        clearTimeout(timer);
        reject(new Error("WebSocket 连接失败（CDP 端点不可用）"));
      });
    });
    session._bind(ws);

    await session.send("Page.enable");
    await session.send("Runtime.enable");
    if (emulateViewport) await session.setViewport({ width, height, deviceScaleFactor });
    if (url) await session.goto(url);
    return session;
  } catch (e) {
    if (e instanceof BrowserUnavailableError) throw e;
    await fail(e.message);
  }
}

// ─────────────────────────── 通道自检 ───────────────────────────
async function selftest({ allowSkip = false } = {}) {
  const browser = findBrowser();
  if (!browser) {
    console.log(new BrowserUnavailableError().skipLine);
    return allowSkip ? EXIT.OK : EXIT.SKIP;
  }

  let failed = false;
  let total = 0;
  const check = (cond, name, detail) => {
    total++;
    console.log(`${cond ? "✅" : "❌"} ${name}${cond || !detail ? "" : `\n     ${detail}`}`);
    if (!cond) failed = true;
  };

  console.log(`· browser: ${browser}`);
  const t0 = Date.now();
  const session = await launch({ width: 375, height: 812, deviceScaleFactor: 2 });
  console.log(`· launch: ${Date.now() - t0}ms, pid ${session.pid}, port ${session.port}`);

  try {
    check(typeof session.pid === "number" && session.pid > 0, "launch 拿到子进程 pid");
    check(session.port > 0, "launch 拿到调试端口");

    check((await session.evaluate("1 + 1")) === 2, "evaluate 往返（1+1===2）");

    // RND-6：视口必须等于目标宽，否则就是 375 伪影
    const iw = await session.evaluate("innerWidth");
    check(iw === 375, `setViewport(375) → innerWidth===375（实际 ${iw}）`);

    // 伪影证据：同一台机器上 --window-size 决定不了布局
    const naked = await launch({ width: 375, height: 812, emulateViewport: false });
    try {
      const nakedIw = await naked.evaluate("innerWidth");
      console.log(`· 对照：不设 Emulation 时 innerWidth=${nakedIw}（${nakedIw === 375 ? "已无伪影" : "伪影存在，必须用 Emulation"}）`);
    } finally {
      await naked.close();
    }

    // 页面与截图
    const html =
      '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">' +
      '<h1 style="font:700 48px/1.2 system-ui;color:#000">渲染通道 375</h1>' +
      '<div style="height:1600px;background:linear-gradient(#fff,#eef)"></div></body>';
    await session.goto(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    check((await session.evaluate("document.querySelector('h1').textContent")) === "渲染通道 375", "evaluate 读 DOM");

    const shot = await session.screenshot();
    const stat = analyzePng(shot);
    check(shot.subarray(1, 4).toString("ascii") === "PNG", "screenshot 返回 PNG");
    check(stat.width === 750 && stat.height === 1624, `截图按 dpr=2 放大（实际 ${stat.width}×${stat.height}）`);
    check(stat.colors >= 8, `截图颜色数 ≥ 8（RND-5 默认阈值，实际 ${stat.colors}）`);

    const tall = analyzePng(await session.screenshot({ fullPage: true }));
    check(tall.height > stat.height, `全页截图比视口高（${tall.height} > ${stat.height}）`);

    // file:// 通道（design-render 要渲染本地文件）
    const tmpHtml = join(tmpdir(), `design-router-selftest-${process.pid}.html`);
    writeFileSync(tmpHtml, html, "utf8");
    try {
      await session.goto(pathToFileURL(tmpHtml).href);
      const fromFile = await session.evaluate("document.querySelector('h1').textContent");
      check(fromFile === "渲染通道 375", `file:// 页面可加载（读到「${fromFile}」）`);
    } finally {
      try {
        unlinkSync(tmpHtml);
      } catch {
        /* ignore */
      }
    }

    const hygiene = await session.close();
    check(hygiene.pidGone, `close 后 pid ${hygiene.pid} 消失（无僵尸）`);
    check(hygiene.portFree, `close 后端口 ${session.port} 释放`);
    check(hygiene.leftovers.length === 0, `close 后无残留进程（${hygiene.leftovers.length} 个）`);
  } catch (e) {
    check(false, `通道自检中途抛错：${e.message}`);
    await session.close().catch(() => {});
  }

  // 超时必杀：故意求值一个永不 resolve 的 Promise，喂 400ms 超时
  let timedOut = null;
  const victim = await launch({ width: 320, height: 480 });
  try {
    await victim.evaluate("new Promise(() => {})", { timeoutMs: 400 });
    check(false, "超时会 reject（没有 reject 说明会挂住调用方）");
  } catch (e) {
    timedOut = e;
    check(/超时/.test(e.message), "超时会 reject 并说明是超时");
  }
  await sleep(200);
  const killed = await victim.close();
  check(timedOut !== null && killed.pidGone, `超时后浏览器被杀（pid ${killed.pid} 消失）`);
  check(killed.portFree, "超时后端口释放");
  check(killed.leftovers.length === 0, "超时后无残留进程");

  check(total >= 14, "自检断言数量不少于 14 条");
  return failed ? EXIT.FAIL : EXIT.OK;
}

// ─────────────────────────── CLI ───────────────────────────
const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const argv = process.argv.slice(2);
  const allowSkip = argv.includes("--allow-skip");
  if (!argv.includes("--selftest")) {
    console.log("用法: node scripts/cdp.mjs --selftest [--allow-skip]");
    console.log("  自检 CDP 通道：launch → evaluate → screenshot → close，并实测 pid/端口/残留进程");
    console.log("  --allow-skip  无浏览器时仍然退出 0（默认 2）");
    process.exit(EXIT.OK);
  }
  selftest({ allowSkip })
    .then((code) => process.exit(code))
    .catch((e) => {
      if (e instanceof BrowserUnavailableError) {
        console.log(e.skipLine);
        process.exit(allowSkip ? EXIT.OK : EXIT.SKIP);
      }
      console.error(`❌ 通道自检崩溃：${e.stack ?? e.message}`);
      process.exit(EXIT.FAIL);
    });
}
