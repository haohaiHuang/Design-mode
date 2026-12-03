/**
 * tools/lib/trigger.mjs — 设计任务检测（无依赖，index.ts 与 tests/self-test.ts 共用同一份判定）
 *
 * 三级判定（命中任一即触发）：
 *   ① 强信号词：本身即设计任务，无需搭配
 *   ② 设计动词 + 设计名词同现：裸「设计」「design」「ui」不单独触发
 *   ③ 弱信号 ≥2 且至少一个是「设计承载词」（audit+study、参考+升级 这类纯技术组合不触发）
 */

// ① 强信号：内容/产物形态、明确设计动作、视觉审计信号、设计偏置强的短词
const STRONG_HINTS = [
  // 内容/产物形态
  "落地页", "landing", "海报", "封面", "banner", "hallmark", "redesign", "官网",
  "登录页", "设计系统", "design system", "幻灯片", "ppt", "slides", "mockup", "wireframe",
  "组件库", "改版", "做个小程序", "做个app", "做个 app",
  // 参考库具名入口（SKILL description 的触发词）
  "设计参考", "风格库", "design reference", "refero", "uiverse", "beautifului",
  // 明确的设计动作
  "设计稿", "视觉设计", "ui 设计", "界面设计", "品牌设计", "设计规范", "设计方案",
  // 产物已存在的视觉审计/迭代信号（→ 环节 4 快速通道）
  "很丑", "好丑", "太丑", "丑死", "不好看", "不协调", "很怪", "突兀", "不和谐", "难看",
  "帮我看看这页面", "帮我看看这个页面", "截图迭代", "页面丑", "UI 丑", "改下这个界面",
  // 设计偏置强的短词（多数语境即设计）
  "配色", "排版", "界面", "原型图", "做个原型",
];

// ②「设计动词 + 设计名词」同现才触发
const DESIGN_VERBS = /\b(design|ui|redesign|mockup|wireframe)\b|设计|改下|改一下|改改|改版|重做|美化|优化视觉|调整视觉/i;
const DESIGN_NOUNS = /\b(page|pages|app|apps|web|site|website|homepage|landing|system|dashboard|interface|component|components|poster|button|icon|logo|card|modal|screen|navigation|nav|navbar|hero|header|layout|theme|form|login|signup|auth|banner)\b|页面|界面|网页|网站|首页|登录页|落地页|海报|封面|卡片|按钮|图标|导航|表单|组件|仪表盘|仪表板|大屏|主题|字体|配色|排版|视觉|小程序|设计稿|横幅|原型图/i;

// ③ 弱信号：设计承载词 + 泛技术词
const WEAK_DESIGN = ["页面", "风格", "美化", "ui", "界面", "排版", "配色", "字体", "视觉"];
const WEAK_GENERIC = ["audit", "study", "参考", "升级"];
const WEAK_HINTS = [...WEAK_DESIGN, ...WEAK_GENERIC];

export function isDesignTask(prompt        )          {
  const p = prompt.toLowerCase();
  if (STRONG_HINTS.some((h) => p.includes(h.toLowerCase()))) return true;
  // 裸 design/ui/设计 必须与设计名词同现："设计个登录页" → 是；"设计个数据库表" → 否
  if (DESIGN_VERBS.test(p) && DESIGN_NOUNS.test(p)) return true;
  const weakHits = WEAK_HINTS.filter((h) => p.includes(h.toLowerCase()));
  return weakHits.length >= 2 && weakHits.some((h) => WEAK_DESIGN.includes(h));
}

export { STRONG_HINTS, WEAK_HINTS, WEAK_DESIGN, WEAK_GENERIC, DESIGN_VERBS, DESIGN_NOUNS };
