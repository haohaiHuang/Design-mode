# CHANNEL — 渲染通道与本机坑位

> **结论**：本机 CDP 通道可用，零依赖（Node 内置 `WebSocket` 直连 DevTools）。
> **375 视口只能靠 `Emulation.setDeviceMetricsOverride`** —— `--window-size=375` 在本机恒被抬到 500，
> 拿到的是"500 宽布局"的假图。iframe + `--dump-dom` 降级通道**不启用**（理由见 §2.3）。
>
> 最后实测：2026-11-05 · Chrome 157.0.8103.39 · Node v24.15.0 · macOS 26.7.2 (arm64)

---

## 1. 实测环境

| 项 | 值 | 怎么确认 |
| --- | --- | --- |
| 浏览器 | `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` | `findBrowser()`（`DESIGN_BROWSER` 可覆盖） |
| Chrome 版本 | 157.0.8103.39 | `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --version` |
| Node | v24.15.0（内置 `WebSocket` = function） | `node -e 'console.log(typeof WebSocket)'` |
| 平台 | macOS 26.7.2 / arm64 | `sw_vers` |
| 启动方式 | `--headless=new` + `--remote-debugging-port=0` | 见 `scripts/cdp.mjs` |

选浏览器顺序：`DESIGN_BROWSER`（显式，指到不存在的路径**不会**回退，会直接判 SKIP）→ 五个常见安装位置 → `PATH` 里的 `google-chrome` / `chromium` / `msedge`。

---

## 2. 三条结论

### 2.1 CDP 通道可用

`launch → evaluate → screenshot → close` 全通，单次自检 2.4–4.5s（冷启动 ~1.8s 在 launch）。
`Page.captureScreenshot` 直接给 PNG，`scripts/png.mjs` 能解（color type 2）。

### 2.2 375 视口：必须 Emulation，这是本单元的核心结论

同一台机器、同一份 HTML、同样传 `375`，两种方式的结果：

| 方式 | `innerWidth` | 截图尺寸 | 判定 |
| --- | --- | --- | --- |
| 只给 `--window-size=375,812` | **500** | 500×725 | ❌ 假图：宽布局裁进手机框，看着"正常" |
| 加 `Emulation.setDeviceMetricsOverride({width:375,…})` | **375** | 375×812（dpr=2 时 750×1624） | ✅ 真视口 |

所以 `scripts/cdp.mjs` 的 `setViewport()` 会**回读 `innerWidth` 并当场断言**，不等就等于当场失败
—— 假图不能流到截图环节（SPEC RND-6 就钉这条）。

复现命令：

```bash
node ~/my-pi-skills/extensions/design-router/scripts/cdp.mjs --selftest
# · 对照：不设 Emulation 时 innerWidth=500（伪影存在，必须用 Emulation）
# ✅ setViewport(375) → innerWidth===375（实际 375）
```

### 2.3 不启用 iframe + `--dump-dom` 降级通道

PLAN T3 留的后路是"CDP 不通就用 iframe + `--dump-dom`"。本机 CDP 通了，所以不启用，理由不是省事：

- `--dump-dom` 只给序列化后的 DOM，**没有布局盒**。RND-2（逐元素溢出）、RND-6（视口断言）、
  RND-7（首屏透明态）全都要 `getBoundingClientRect()` / `getComputedStyle()`，这条通道一条都判不了。
- iframe 方案还得先起一个本地服务器 —— 与本单元"不启动替换 Web GUI 的服务器"直接冲突。

真遇到 CDP 不了（比如某平台禁了调试端口），正确处理是**明说降级**：只跑静态层（RND-1/RND-3），
把 verdict 标成"未做渲染核对"，而不是换个判据假装判过。

---

## 3. 通道 API（`scripts/cdp.mjs`）

```js
import { launch, findBrowser, EXIT, BrowserUnavailableError } from "./cdp.mjs";

const s = await launch({ width: 375, height: 812, deviceScaleFactor: 2, url: "file:///…/page.html" });
await s.setViewport({ width: 1440, height: 900 });      // 会回读 innerWidth 断言
const n = await s.evaluate("document.querySelectorAll('.card').length");
const png = await s.screenshot();                        // Buffer(PNG)，视口大小
const tall = await s.screenshot({ fullPage: true });
const hygiene = await s.close();                         // { pid, pidGone, portFree, leftovers, reason }
```

| 契约 | 值 |
| --- | --- |
| 单步超时 | 15000ms（`DEFAULT_TIMEOUT_MS`），超时即杀浏览器并 reject |
| 退出码 | `0` 通过 / `1` 失败 / `2` 跳过（跳过也非零） |
| 跳过行 | `SKIP: no browser (RND-0)`，来自 `BrowserUnavailableError#skipLine`，**措辞只在这里定义一份** |
| `--allow-skip` | 仅影响 CLI：无浏览器时退 0 而不是 2 |

T4 写 `design-render.mjs` 时不要自己拼 `SKIP:` 字符串 —— import 上面那个类，保证与 SPEC §6.3 逐字一致。

---

## 4. 进程卫生（怎么保证 + 实测）

| 要求 | 手段 | 实测 |
| --- | --- | --- |
| 无僵尸 | `detached: true` 起子进程 → 它是进程组组长；退出时 `kill(-pid, SIGKILL)` 整组连 Chrome 帮手一起收；随后等子进程的 `exit` 事件（Node 借此回收，不留僵尸） | ✅ `pidGone: true` |
| pid 真的消失 | `process.kill(pid, 0)`，只有 `ESRCH` 才算消失（`EPERM` 说明还活着） | ✅ |
| 端口释放 | 主动 TCP `connect` 该端口，连得上就算没释放（最多轮询 2s） | ✅ 端口回 `ECONNREFUSED` |
| 无残留进程 | `ps -ax` 里不含本会话的 `--user-data-dir` 路径 | ✅ `leftovers.length === 0` |
| 超时必杀 | 15s 定时器一响就杀组 + reject（不会挂住调用方） | ✅ 用 `new Promise(()=>{})` 喂 400ms 超时验证 |
| node 崩了也别留孤儿 | `process.on('exit')` 里同步 `SIGKILL` 进程组 | 兜底，未单独造用例 |
| 临时 profile 不堆 | `close()` 里 `rmSync` 整个 profile 目录 | ✅ `/var/folders/**/design-router-cdp-*` 计数 0 |

自检覆盖 18 条断言，其中进程卫生 6 条。**换机器 / 升级 Chrome / 改 `cdp.mjs` 后必须重跑。**

---

## 5. 坑位清单（本次踩到的）

| 坑 | 事实 |
| --- | --- |
| 先设 `_ws` 再连 | WebSocket 连上**之后**才能挂 `message` 监听。顺序反了不会有任何报错，只在 15s 后表现为 `Page.enable` 超时 —— 看着像"Chrome 不响应"，其实是自己没听回包 |
| 自己找空闲端口 | `--remote-debugging-port=0` 让内核分配，然后读 `<profile>/DevToolsActivePort` 第一行。自己扫端口有竞态（扫到 ≠ 抢到） |
| `--window-size=375` | macOS 上 innerWidth 恒 500（详见 §2.2）。它只决定初始窗口，**不决定布局宽** |
| dpr=2 的截图尺寸 | 375 视口截出来是 **750** 宽。断言写 `width===375` 会误判成失败 |
| 写文档注释带定界符 | 在 JSDoc 里写 `/*` 与 `*/` 会把注释提前闭合 —— 本次写 `render-static.mjs` 时真踩了一次，与 RND-1 要抓的是同一种病 |
| `grep 'design-router-cdp-'` 查残留 | 会匹配到 grep 自己所在的命令行，报出 3 个假进程。用 `grep '[d]esign-router-cdp-'` |
| 用 `timeout` 命令 | macOS 没有。限时用 Node 定时器（已内建，别在外面包一层） |
| 冷启动时长 | 首次 launch ~1.8s（建 profile + Chrome 冷启）。超时设成 1–2s 会假红，默认 15s 有足够余量 |
| 把 `timeoutMs` 当启动预算 | `launch({timeoutMs:400})` 会把建 profile / Chrome 冷启 / 拿 ws 也压到 400ms，于是偶发"等待 DevToolsActivePort 超时"（6 连跑里红了一次）。现在启动预算固定 `max(15s, timeoutMs)`，与单步操作超时分家 |
| `mobile: true` | `setDeviceMetricsOverride` 的 `mobile:true` 会改 UA 与滚动条行为。截图核对要的是**视口宽**，不是"伪装成手机"，所以固定 `mobile:false` |

---

## 6. 与 SPEC §5 的路径差异

SPEC §5 的目录图里写的是 `checks/png.mjs`。本轮按单元指令落在 **`scripts/png.mjs`**：

- 它是**生产依赖**（`design-render` 的 RND-5 要调 `analyzePng`），不是测试夹具；放 `scripts/` 与 `cdp.mjs` 同目录，import 关系更短。
- 纯函数性质不变（无 I/O、无全局状态），`checks/png.test.mjs` 照样能直接 import 测。
- 若后续要归位：移动文件 + 改一处 import（`cdp.mjs` 与 `checks/png.test.mjs`），无其他耦合。

`scripts/cdp.mjs` 是 SPEC §5 里没有的新文件（原图只列了 `design-render.mjs` 一个 CLI）。把它单独拆出来是因为
通道会被 T4/T5 反复用，混进 CLI 会变成"为了测通道得先跑一遍完整核对"。

---

## 7. 什么时候跑什么

```bash
# 1) 日常回归（不碰浏览器，无浏览器机器也能绿）—— 16 个文件 / 583 断言
node ~/my-pi-skills/extensions/design-router/checks/run-tests.mjs

# 2) 通道自检（要浏览器；4s 左右；不进 run-tests 是刻意的）
node ~/my-pi-skills/extensions/design-router/scripts/cdp.mjs --selftest
#    期望：18 条 ✅，exit 0
#    无浏览器：打印 "SKIP: no browser (RND-0)"，exit 2；加 --allow-skip 才 exit 0

# 3) 单张 PNG 体检
node ~/my-pi-skills/extensions/design-router/scripts/png.mjs shot.png
#    → {"file":"shot.png","width":750,"height":1624,"colorType":2,"colors":173}
#    坏文件 → stderr "PNG-ERR: …"，exit 1（绝不返回 colors:0）
```

**为什么通道自检不进 `run-tests.mjs`**：那 16 个文件是所有平台（pi / DSH / 其他副本）通用的回归，
不能因为某台机器没装 Chrome 就红，也不能为它引入 2–4s 的浏览器启动开销。通道自检是**环境验证**，
不是逻辑回归 —— 它验证的是"这台机器能不能渲染"，所以按机器跑、结论记在本文件里。

---

## 8. 留给 T4 的

- RND-2（逐元素溢出）/ RND-4（CJK 字形）/ RND-6（视口断言，通道层已实现）/ RND-7（首屏透明态）的运行时判定；
- `scripts/design-render.mjs` 的 CLI 组装与 `verdictOf` 接线（词表只有 `PASS / PASS-WITH-WAIVER / BLOCK`）；
- 静态层已就绪：`checks/render-static.mjs` 的 `renderStaticFindings(text, {file})` 返回与 `design_audit` 同形的 Finding。
