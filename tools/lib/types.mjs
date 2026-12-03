/**
 * tools/lib/types.mjs — 共享类型 + 判定策略（无外部依赖，兼容 node strip-types）
 */
                            
                               
                                             
                                                                
                                  
                                                                   
 

                          
                                                                               
                                            
                                      
                  
                                        
 

export function loc(file        , line         )         {
  return line ? `${file}:${line}` : file;
}

/** 按行扫内容，返回匹配行号（1-based） */
export function grepLines(content        , re        )           {
  const out           = [];
  const lines = content.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) out.push(i + 1);
  }
  return out;
}

/**
 * 环节 4 三档分流（见 skill 的 references/verdict-tiers.md）。
 * 放在这里而不是 index.ts：index.ts 依赖 typebox / pi 运行时，测试 import 不进来。
 * 不变式：文案必须带**动作**（回环节 2 / waived / 只记），不只是档位标签——
 * 只给标签等于让模型自己猜该干什么，这正是加这行的原因。
 */
export function verdictOf(bySeverity                                                                      )         {
  if (bySeverity.error > 0)
    return "BLOCK — 🔴 error 必须回环节 2 改约束（不可 bypass）；🟡 可 waived";
  if (bySeverity.warn > 0) return "PASS-WITH-WAIVER — 仅 🟡 warn，逐条 waived:<理由> 或回炉；🔵 只记不拦";
  if (bySeverity.info > 0) return "PASS — 仅 🔵 info，只记不拦";
  return "PASS — 未检出";
}

/**
 * 页面级检查用的文本 = 本文件 + 它外链的样式表内容。
 *
 * 为什么需要：页面级"缺失类"检查（gate 26 :focus-visible、gate 34 overflow-x: clip、
 * gate 51 overflow-wrap、CS-3 font-smoothing、CS-7 text-wrap）都是"在页面里找不到就报"，
 * 而现代项目把这些规则写在外链 CSS 里 —— 只看单个 HTML 会系统性误报。
 */
export function pageText(f           )         {
  return f.linkedCss ? `${f.content}\n${f.linkedCss}` : f.content;
}

/**
 * 收集 CSS 自定义属性表（--name → 值），用于解析 var(--name)。
 *
 * 为什么需要：约束集通常要求"一律通过 var(--radius-*) 引用、禁止裸值"，
 * 而检查器原先把 var(--radius-md) 本身当"档位异常" —— 照约束集写反而必然命中。
 * 这里解析一层（足够覆盖 token 直接引用；链式 var 按未解析处理，不报）。
 */
export function collectCssVars(files             )                      {
  const vars = new Map                ();
  for (const f of files) {
    const text = pageText(f);
    for (const m of text.matchAll(/--([a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
      const name = m[1].toLowerCase();
      if (!vars.has(name)) vars.set(name, m[2].trim());
    }
  }
  return vars;
}

/** 把值里的 var(--x[, fallback]) 解析一层；解析不出返回 null（= 不判定，不误报） */
export function resolveVar(value        , vars                     )                {
  const m = String(value).match(/var\(\s*--([a-z0-9-]+)\s*(?:,\s*([^)]+))?\)/i);
  if (!m) return String(value).trim();
  const name = m[1].toLowerCase();
  if (vars.has(name)) return vars.get(name)          ;
  return m[2] ? m[2].trim() : null;
}

/**
 * 取某条声明的"值片段"（到 ; 或 } 或行尾为止），只对这条属性的值做刻度判定。
 * 原实现按整行抓所有 Npx，于是 `padding:0 16px;border:1px solid` 里 border 的 1px
 * 会被算成"间距不在 4pt 刻度"。
 */
export function propValueSpan(line        , prop        )                {
  const m = line.match(new RegExp(`(?:^|[;{\\s])${prop}\\s*:\\s*([^;}]+)`, "i"));
  return m ? m[1].trim() : null;
}

/** 视觉隐藏（sr-only）惯用法：width:1px + height:1px（+ clip/overflow/absolute）——1px 是技术必需 */
export function isSrOnlyIdiom(line        )          {
  const hasW = /(?:^|[;{\s])width\s*:\s*1px/i.test(line);
  const hasH = /(?:^|[;{\s])height\s*:\s*1px/i.test(line);
  const hasHide = /clip(-path)?\s*:|overflow\s*:\s*hidden|position\s*:\s*absolute/i.test(line);
  return hasW && hasH && hasHide;
}
