/**
 * tools/lib/tokens.mjs — 桶级 token 契约解析 + 校验（纯函数，零依赖）
 *
 * 契约文件：skills/design-mode/assets/tokens/<bucket>.css
 * 为什么要有校验器：8 份手写 CSS 迟早会出现"某桶漏了 --accent""组件里混进裸 hex"
 * 这类静默偏差，而它们的后果是产物换桶时不一致 —— 肉眼看不出来，只能靠规则判。
 *
 * 判据编号沿用 design_audit 的 gate 风格（TOK-*），Finding 结构同 types.ts，
 * 便于和 design_audit 共用 verdictOf 的三档结论。
 */
                                          
import { loc } from "./types.mjs";
import { applyDerivation } from "./value-domain.mjs";

/** 必填变量集（33 个）：表面 4 / 文字 4 / 字体 3 / 字阶 6 / 间距 8 / 形状 5 / 动效 3 */
export const REQUIRED_VARS = [
  "--bg",
  "--surface",
  "--surface-2",
  "--border",
  "--fg",
  "--muted",
  "--accent",
  "--accent-fg",
  "--font-display",
  "--font-body",
  "--font-mono",
  "--step-1",
  "--step-2",
  "--step-3",
  "--step-4",
  "--step-5",
  "--step-6",
  "--space-1",
  "--space-2",
  "--space-3",
  "--space-4",
  "--space-5",
  "--space-6",
  "--space-7",
  "--space-8",
  "--radius-sm",
  "--radius-md",
  "--radius-lg",
  "--shadow-1",
  "--shadow-2",
  "--dur-fast",
  "--dur-base",
  "--ease-out",
];

/** 允许承载中文的族名（拉丁族通常不含 CJK 字形，声明了也会静默回退） */
const CJK_FAMILIES = [
  "noto sans sc",
  "noto serif sc",
  "noto sans cjk",
  "noto serif cjk",
  "source han",
  "pingfang",
  "hiragino sans gb",
  "microsoft yahei",
  "simsun",
  "simhei",
  "songti",
  "思源",
  "微软雅黑",
];

                                 
                   
               
               
 

                                
                  
                     
                   
                            
                             
                               
              
 

/** 把注释内容替换成空格但保留换行 —— 行号与原文一致（同 index.ts 的做法） */
export function stripComments(css        )         {
  return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

const lineOf = (text        , index        )         => text.slice(0, index).split("\n").length;

export function parseTokenContract(css        )                {
  const header = css.match(/\/\*([\s\S]*?)\*\//)?.[1] ?? "";
  const clean = stripComments(css);

  const vars = new Map                ();
  const lines = new Map                ();
  for (const m of clean.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
    const name = m[1].toLowerCase();
    if (!vars.has(name)) {
      vars.set(name, m[2].trim());
      lines.set(name, lineOf(clean, m.index ?? 0));
    }
  }
  // 字号/圆角/时长/曲线由 --pick-* 推导（与 tools/lib/design-tokens.mjs 同一函数，不复制规则）
  applyDerivation(vars);

  const components                   = [];
  for (const m of clean.matchAll(/\.(ds-[a-z0-9-]+)(?::[a-z-]+(?:\([^)]*\))?)?\s*\{([^}]*)\}/gi)) {
    components.push({
      selector: `.${m[1]}`,
      body: m[2].trim(),
      line: lineOf(clean, m.index ?? 0),
    });
  }

  const source = (header.match(/source:\s*([^*\n]+)/i)?.[1] ?? "")
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    bucket: header.match(/bucket:\s*([a-z0-9-]+)/i)?.[1],
    // signature 允许自带 `·`（SPEC §6.1 的示例就是），只在下一个字段处结束；
    // 旧写法 [^·*\n]+ 会在第一个 `·` 截断，design_tokens 只输出半句签名。
    signature: header.match(/signature:\s*([\s\S]+?)(?=\s*·\s*(?:bucket|source)\s*:|$)/i)?.[1]?.trim(),
    source,
    vars,
    lines,
    components,
    raw: css,
  };
}

                                  
                                
                
                                               
                                         
 

const HEX_OK = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const isCjkFamily = (value        ) => {
  const v = value.toLowerCase();
  return CJK_FAMILIES.some((f) => v.includes(f));
};
const firstNumber = (value        )                => {
  // clamp()/var()/calc() 没有确定的实际值：clamp(2rem, 4vw, 3rem) 的第一个数字
  // 只是参数、var(--space-4) 的 4 只是变量名，拿来比"递增"会误报。
  if (/\b(?:clamp|var|calc|min|max)\(/i.test(value)) return null;
  const m = value.match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : null;
};

export function validateTokenContract(c               , opts                  = {})            {
  const out            = [];
  const at = (line         ) => (opts.file ? loc(opts.file, line) : opts.file ?? "-");
  const push = (gate        , rule        , severity                     , message        , line         ) =>
    out.push({ gate, rule, severity, message, location: at(line) });

  // TOK-1 变量集完整（一次报全，避免逐条补）
  const missing = REQUIRED_VARS.filter((v) => !c.vars.has(v));
  if (missing.length) {
    push("TOK-1", "token-missing-vars", "error", `契约缺 ${missing.length} 个必填变量：${missing.join(", ")}`);
  }

  // TOK-2 值合法性
  for (const [name, value] of c.vars) {
    if (/^#/.test(value) && !HEX_OK.test(value)) {
      push("TOK-2", "token-bad-hex", "error", `${name} 的色值不合法：${value}`, c.lines.get(name));
    }
  }

  // TOK-2 刻度单调（只对能取到数值的项判；var()/clamp() 不猜）
  for (const prefix of ["--step-", "--space-"]) {
    const series                                                    = [];
    for (let i = 1; i <= 8; i++) {
      const name = `${prefix}${i}`;
      const value = c.vars.get(name);
      if (!value) continue;
      const n = firstNumber(value);
      if (n !== null) series.push({ name, n, line: c.lines.get(name) });
    }
    for (let i = 1; i < series.length; i++) {
      const prev = series[i - 1];
      const cur = series[i];
      if (cur.n < prev.n) {
        push("TOK-2", "token-scale-order", "error", `${cur.name}(${cur.n}) 小于 ${prev.name}(${prev.n})，刻度必须递增`, cur.line);
      } else if (cur.n === prev.n) {
        push("TOK-2", "token-scale-equal", "warn", `${cur.name} 与 ${prev.name} 同值(${cur.n})，刻度上重复`, cur.line);
      }
    }
  }

  // TOK-3 头注释
  if (!c.bucket) {
    push("TOK-3", "token-header", "error", "头注释缺 bucket:（形如 /* design-assets · bucket: minimal · signature: … · source: … */）", 1);
  } else if (opts.file) {
    const stem = opts.file.split("/").pop() .replace(/\.css$/i, "");
    if (stem !== c.bucket) {
      push("TOK-3", "token-bucket-filename", "warn", `头注释 bucket=${c.bucket} 与文件名 ${stem} 不一致`, 1);
    }
  }

  // TOK-4 组件内裸值（字符串内容不算；0 与 1px 是技术常量，豁免）
  for (const comp of c.components) {
    const body = comp.body.replace(/"[^"]*"/g, '""').replace(/'[^']*'/g, "''");
    const hexes = [...body.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0]);
    if (hexes.length) {
      push("TOK-4", "token-bare-hex", "error", `${comp.selector} 内出现裸色值 ${hexes.join(",")}，应改用 var(--…)`, comp.line);
    }
    const pxs = [...body.matchAll(/\b(\d+(?:\.\d+)?)px\b/gi)].map((m) => Number(m[1])).filter((n) => n !== 0 && n !== 1);
    if (pxs.length) {
      push("TOK-4", "token-bare-px", "error", `${comp.selector} 内出现裸尺寸 ${pxs.join(",")}px（0/1px 除外），应改用 var(--space-*)`, comp.line);
    }
  }

  // TOK-5 CJK 回退（只查 display/body；mono 允许纯拉丁）
  for (const name of ["--font-display", "--font-body"]) {
    const value = c.vars.get(name);
    if (value && !isCjkFamily(value)) {
      push("TOK-5", "token-no-cjk", "error", `${name} 未附 CJK 族（中文字形会静默回退到系统字体）：${value}`, c.lines.get(name));
    }
  }

  // TOK-7 溯源可查
  if (opts.registryNames) {
    const known = new Set([...(opts.registryNames                    )].map((s) => s.toLowerCase()));
    if (c.source.length === 0) {
      push("TOK-7", "token-no-source", "warn", "头注释缺 source:，契约数值无法溯源", 1);
    } else {
      const hit = c.source.some((s) => {
        const t = s.toLowerCase();
        return [...known].some((k) => k.includes(t) || t.includes(k));
      });
      if (!hit) {
        push("TOK-7", "token-source-unknown", "warn", `source 在 registry 查不到：${c.source.join(", ")}`, 1);
      }
    }
  }

  return out;
}
