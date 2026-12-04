#!/usr/bin/env node
/**
 * build-registry.mjs — registry.md → registry.json 生成器
 *
 * 数据真源：~/.pi/agent/skills/design-mode/references/registry.md（软链 → ~/.agents 活树；人可读 markdown 表格）
 * 生成物：tools/data/registry.json + tools/data/manifest.json（工具层运行时数据）
 * 维护规则：改 registry.md 后重跑本脚本；禁止手改 registry.json。
 *
 * 用法：node scripts/build-registry.mjs [path/to/registry.md]
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { skillTreeHash } from "./skill-hash.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_SRC = join(
  HERE,
  "../../../skills/design-mode/references/registry.md",
);
const OUT = join(HERE, "../../../tools/data/registry.json"); // 工具层数据随 tools/ 走

// ---------- 名称 → slug 映射（registry 首列为中文+括号描述，需人工映射） ----------
const SLUG_BY_KEYWORD = [
  // R 调研源
  ["refero-design", "refero Styles 网站"],
  ["zine-style-library", "Zine 风格库"],
  // 「落地页子集」必须排在前面：两条 registry.md 行的名字都含「海报构图词典」，
  // 匹配是首个生效（break），不特化就会与下面那条撞成同一 slug。
  ["poster-compositions-landing", "海报构图词典 · 落地页子集"],
  ["poster-compositions", "海报构图词典"],
  ["voltagent", "VoltAgent"],
  ["beautiful-ui", "Beautiful UI"],
  ["aceternity", "Aceternity UI"],
  ["21st-dev", "21st.dev"],
  ["minimal-gallery", "minimal.gallery"],
  ["uiverse", "Uiverse Galaxy"],
  ["orange-line-illustration", "orange-line-illustration"],
  // T11：海报/品牌三个弱桶各补 1 条可渲染来源（真实品牌工作室 / 复古档案站 / 海报画廊）
  ["poster-house", "Poster House"],
  ["flashbak", "Flashbak"],
  ["studio-dumbar", "Studio Dumbar"],
  ["lucide", "Lucide"],
  ["heroicons", "Heroicons"],
  ["reicon", "Reicon"],
  ["google-fonts", "Google Fonts"],
  // 2026-09-29 新增（来自个人书签盘点：图片/插画/图标聚合/中文字体/组件对照）
  ["iconify", "Iconify"],
  ["iconpark", "IconPark"],
  ["source-han", "思源黑体"],
  ["lxgw-wenkai", "霞鹜文楷"],
  ["undraw", "unDraw"],
  ["component-gallery", "The Component Gallery"],
  ["unsplash", "Unsplash"],
  ["pexels", "Pexels"],
  ["svgrepo", "SVG Repo"],
  ["coolors", "Coolors"],
  ["codrops", "Codrops"],
  ["hero-patterns", "Hero Patterns"],
  ["css-gradient-tools", "CSS 渐变工具"],
  ["design-md-spec", "DESIGN.md 格式规范"],
  ["liquid-gooey", "Liquid Gooey"],
  ["transitions-dev", "transitions.dev"],
  ["vibeprompts", "vibeprompts.dev"],
  // R 调研源 · 2026-09 合并 DSH fork 入库（灵感画廊/组件/logo 类）
  ["recent-design", "Recent Design"],
  ["awwwards", "Awwwards"],
  ["siteinspire", "SiteInspire"],
  ["landbook", "Landbook"],
  ["one-page-love", "One Page Love"],
  ["lapa-ninja", "Lapa Ninja"],
  ["muzli", "Muzli"],
  ["inspora", "Inspora"],
  ["logggos", "Logggos"],
  ["logo-archive", "LogoArchive"],
  ["logoinspo", "Logoinspo"],
  ["logosystem", "Logosystem"],
  ["logobook", "Logobook"],
  ["footer-gallery", "Footer（页脚设计画廊）"],
  ["cta-gallery", "CTA.gallery"],
  ["navbar-gallery", "Navbar Gallery"],
  ["supahero", "Supahero"],
  ["threeui", "ThreeUI"],
  ["design-spells", "Design Spells"],
  ["mobbin", "Mobbin"],
  ["loadmore", "loadmo.re"],
  ["uipedia", "UiPedia"],
  ["dribbble", "Dribbble 案例"],
  ["kill-ai-slop", "kill-ai-slop 反 AI slop"],
  ["dembrandt-extract", "dembrandt 萃取产物"],
  ["dembrandt", "dembrandt（URL→设计 token"],
  ["openpencil", "OpenPencil"],
  // R 调研源 · 2026-09 新增（组件/仪表盘/动效库）
  ["watermelon-ui", "Watermelon UI"],
  ["beui", "beUI"],
  ["boardui", "BoardUI"],
  // R 调研源 · 2026-09 新增（暗色高端/终端 + dashboard 模式库）
  ["saasui-dashboard", "SaasUI Dashboard"],
  ["dash-ui", "Dash UI"],
  ["linear-dark", "Linear（高端极简"],
  ["ghostty", "Ghostty"],
  // T12：暖纸/液态两个空桶各补 1 条可渲染来源
  ["tw93-blog", "Tw93 博客"],
  ["blobmaker", "Blobmaker"],
  // C 约束模板
  ["kami-skeleton", "Kami 约束骨架"],
  ["kami-spec", "Kami 完整设计规范"],
  ["zine-family-recipes", "Zine 风格族配方"],
  ["design-md", "DESIGN.md（选定参考的设计系统文件）"],
  ["design-md-skill", "design-md-skill"],
  ["huashu-philosophy", "huashu-design 设计哲学"],
  ["brand-guidelines", "brand-guidelines / theme-factory"],
  ["logo-design-patterns", "logo-generator 设计模式库"],
  ["logo-background-styles", "logo-generator 背景风格库"],
  ["logo-webgl-backgrounds", "logo-generator WebGL"],
  ["hallmark-anti-patterns", "hallmark anti-patterns 约束集"],
  ["hallmark-genre-bans", "hallmark genre 允许/禁止清单"],
  ["interfaces-cheat-sheet", "interfaces cheat-sheet 约束集"],
  // 动效工程技能集：EM-* 机器 gate 的真源行（Phase 10 补；名字含 "/"，按整名匹配）
  ["emilkowalski-skills", "emilkowalski/skills"],
  ["fluid-functionalism", "Fluid Functionalism"],
  // E 执行工具
  ["kami-skill", "kami 技能"],
  ["doc-export", "文档导出"],
  ["huashu-design", "huashu-design（HTML 高保真原型"],
  ["baoyu-design", "baoyu-design"],
  ["frontend-design", "frontend-design"],
  ["gpt-image-2", "gpt-image-2"],
  ["imagegen", "imagegen（openai/skills"],
  ["figma-family", "Figma 家族"],
  ["guizang-ppt-skill", "guizang-ppt-skill"],
  ["motion-lib", "motion（Motion.dev"],
  ["motion-dev-animations", "motion-dev-animations"],
  ["animejs", "Anime.js"],
  ["hyperframes", "hyperframes"],
  ["diagram-design", "diagram-design"],
  ["anthropics-tools", "theme-factory / brand-guidelines / canvas-design"],
  ["openai-imagegen", "OpenAI imagegen"],
  ["openmotion", "OpenMotion"],
  // V 校验标准
  ["kami-sancha", "Kami 三查"],
  ["huashu-5dim", "huashu 5 维评审"],
  ["zine-consistency", "Zine 风格一致性自检"],
  ["design-qa-checklist", "design-qa-checklist"],
  ["design-research-methods", "设计研究 UX 方法"],
  ["logo-quality-floor", "logo-generator 图形质量底线"],
  ["hallmark-slop-test", "hallmark slop-test 58 gates"],
];

// ---------- 风格桶：资源名称关键词 → 桶（反同质化索引，只给"可作风格候选"的资源打桶；工具/素材类资源无桶） ----------
// 桶定义见 BUCKETS；需求路由见 ROUTING；空桶查询指引见 BUCKET_NOTES。
const BUCKET_BY_KEYWORD = [
  // minimal 极简现代
  ["minimal", "refero Styles 网站"],
  ["minimal", "VoltAgent"],
  ["minimal", "Beautiful UI"],
  ["minimal", "Aceternity UI"],
  ["minimal", "21st.dev"],
  ["minimal", "minimal.gallery"],
  ["minimal", "vibeprompts.dev"],
  ["minimal", "Watermelon UI"],
  // editorial 编辑杂志
  ["editorial", "orange-line-illustration"],
  ["editorial", "Poster House"],
  ["editorial", "Studio Dumbar"],
  // warmpaper 暖纸人文
  ["warmpaper", "Kami 约束骨架"],
  ["warmpaper", "Kami 完整设计规范"],
  ["warmpaper", "Tw93 博客"],
  // darktech 暗色科技
  ["darktech", "Linear"],
  ["darktech", "Ghostty"],
];

// 5 份桶契约里只有 4 个是可路由的风格桶（dataviz 降为附加配色层，见 ADR-0002）
const BUCKETS = {
  minimal: "极简现代：干净留白/几何/现代无衬线（refero 同品类主池）",  editorial: "编辑杂志：网格/衬线/印刷感/克制（kami/zine 编辑向/纽约客插画）",
  darktech: "暗色科技：深底/霓虹/终端/仪表盘（cobalt/terminal 系）",
  warmpaper: "暖纸人文：暖底/书卷气/克制排版（kami 暖纸/lumen/atmospheric 系）",
};

// 附加配色层：不算桶、不进 ≥2 桶计数、不参与 design_diversity 跨桶判定（有桶契约，可单独 design_tokens）
// 名称关键词匹配的例外（slug → 桶 / null）：关键词只是启发式，撞错时在这里钉住
const BUCKET_OVERRIDE = {
  "saasui-dashboard": null,
};

const PALETTE_LAYERS = {
  dataviz: {
    desc: "数据可视化配色层：图表/规格表/信息密度（stat-led/spec-sheet 系）",
    slugs: ["saasui-dashboard", "boardui", "dash-ui"],
  },
};

// 需求特征关键词（| 分隔）→ 主桶（必查）+ 次桶（按需）+ extra（专项资源，如 logo）
const ROUTING = {
  "logo|app icon|图标|icon|商标|brandmark|logo 设计|logo设计": {
    primary: ["minimal"],
    secondary: ["editorial", "darktech"],
    extra: "logo",
  },
  "saas|落地页|landing|工具|product|startup": {
    primary: ["minimal"],
    secondary: ["darktech", "editorial"],
  },
  "ai|agent|chat|对话|智能|copilot": {
    primary: ["minimal"],
    secondary: ["darktech", "editorial"],
  },
  "数据|dashboard|仪表盘|analytics|监控|报表": {
    primary: ["minimal"],
    secondary: ["darktech"],
    palette: "dataviz",
  },
  "文档|docs|内容|article|博客|blog|阅读": {
    primary: ["editorial"],
    secondary: ["warmpaper", "minimal"],
  },
  "海报|poster|品牌|brand|营销|campaign|视觉": {
    primary: ["editorial"],
    secondary: ["minimal", "darktech"],
  },
  "电商|ecommerce|商城|shop|零售": {
    primary: ["minimal"],
    secondary: ["warmpaper", "editorial"],
  },
  "演示|ppt|slides|deck|提案": {
    primary: ["editorial"],
    secondary: ["minimal", "warmpaper"],
  },
  "移动|mobile|app|ios|android": {
    primary: ["minimal"],
    secondary: ["darktech", "editorial"],
  },
};

// 空桶/弱桶查询指引（桶内无 registry 资源时怎么找候选）
const BUCKET_NOTES = {
  darktech:
    "Linear 高端极简暗色（shadcn DESIGN.md）；Ghostty 终端暗色；桶契约 assets/tokens/darktech.css；refero 搜暗色工具类产品（Vercel/Raycast 暗色系）",
  warmpaper:
    "kami 暖纸底（本地 ~/Desktop/Design/kami-design-principles/）；桶契约 assets/tokens/warmpaper.css",
};

// 质量档位（客观信号定档，非审美）
const QUALITY_LEVELS = {
  优: "验证成功且多次一次通过",
  良: "验证成功",
  中: "提取部分失败/未验证",
  差: "多次回炉或不可达",
};

// ---------- 分支 × 环节 → 资源 slug 路由表（来自 SKILL.md 分支表 + workflow.md 环节调用表） ----------
// stage: 0 意图 / 1 调研 / 2 约束 / 3 产出 / 4 校验
// 本仓库 ROUTES 是自有策划短名单（只收「主」+ 需求命中），不追求与 DSH 侧一致：
// 两仓库共享的是资源行与 slug（资源目录必须一致），路由各自主张。
// 跨仓回流只回流资源行与通用规则；路由改动请只在各自仓库进行。
const ROUTES = {
  A1: {
    1: ["refero-design", "beautiful-ui", "minimal-gallery", "dembrandt", "mobbin", "openpencil", "design-research-methods"],
    2: ["kami-skeleton", "refero-design", "design-md-skill", "design-md"],
    3: ["kami-skill", "huashu-design", "figma-family", "motion-lib"],
    4: ["kami-sancha", "design-qa-checklist", "huashu-5dim"],
  },
  A2: {
    1: [
      "refero-design",
      "aceternity",
      "21st-dev",
      "boardui",
      "watermelon-ui",
      "linear-dark",
      "saasui-dashboard",
      "dash-ui",
      "dembrandt",
      "openpencil",
          "undraw",
      "component-gallery",
          "unsplash",
      "pexels",
      "design-research-methods",
    ],
    2: [
      "kami-skeleton",
      "refero-design",
      "design-md-skill",
      "poster-compositions-landing",
      "design-md",
    ],
    3: ["huashu-design", "kami-skill", "frontend-design"],
    4: ["kami-sancha", "huashu-5dim"],
  },
  A3: {
    1: ["refero-design", "voltagent", "dembrandt", "openpencil"],
    2: ["kami-skeleton", "refero-design", "design-md"],
    3: ["frontend-design"],
    4: ["kami-sancha", "huashu-5dim"],
  },
  B1: {
    1: [
      "zine-style-library",
      "poster-compositions",
      "orange-line-illustration",
      "poster-house",
      "flashbak",
      "studio-dumbar",
          "unsplash",
      "pexels",
    ],
    2: ["zine-family-recipes", "poster-compositions", "logo-background-styles"],
    3: ["gpt-image-2", "kami-skill", "doc-export"],
    4: ["zine-consistency", "poster-compositions", "kami-sancha"],
  },
  B2: {
    1: ["zine-style-library", "orange-line-illustration", "poster-house", "flashbak", "undraw", "lxgw-wenkai" , "unsplash", "pexels", "tw93-blog" ],
    2: ["zine-family-recipes", "kami-spec", "poster-compositions"],
    3: ["gpt-image-2", "kami-skill"],
    4: ["zine-consistency", "kami-sancha"],
  },
  B3: {
    1: [],
    2: ["kami-skeleton"],
    3: ["guizang-ppt-skill", "doc-export"],
    4: [],
  },
  C1: {
    1: [
      "lucide",
      "google-fonts",
      "hero-patterns",
      "21st-dev",
      "uiverse",
      "reicon",
      "beui",
      "boardui",
      "watermelon-ui",
      "saasui-dashboard",
      "dash-ui",
          "undraw",
      "iconify",
      "iconpark",
      "source-han",
      "lxgw-wenkai",
      "component-gallery",
          "unsplash",
      "pexels",
      "svgrepo",
      "coolors",
      "codrops",
    ],
    2: ["kami-skeleton"],
    3: ["21st-dev", "uiverse"],
    4: ["kami-sancha"],
  },
  C2: {
    1: ["transitions-dev", "liquid-gooey", "beui", "codrops", "blobmaker" ],
    2: ["fluid-functionalism", "interfaces-cheat-sheet", "emilkowalski-skills"],
    3: ["motion-lib", "motion-dev-animations", "animejs"],
    4: [],
  },
  C3: {
    1: [],
    2: ["kami-skeleton"],
    3: ["kami-skill", "doc-export"],
    4: ["kami-sancha"],
  },
};

// logo 场景跨分支附加 —— 任务相关池，只由 design_route 的 logo 专项段消费（design_lookup 不合并它）。
// 键 = 该资源服务的环节（与 registry.md「环节」列一致）：1 调研源 / 2 转译原则 / 4 验收底线。
// 专项段读**全部键**（不取子集）——取子集会让其它键的成员登记后无人调用；键与内容不符则会复现
// 「环节 1 取不到调研源」的假象 —— 两件都发生过，见 Phase 6 切片 §1 D1 + 回执 C1。
const LOGO_EXTRA = {
  1: ["logggos", "logo-archive", "logoinspo", "logosystem", "logobook"],
  2: ["logo-design-patterns"],
  4: ["logo-quality-floor"],
};
// 排除登记（有意不挂，非漏挂）：logo-background-styles（registry.md 转译·次，场景含"logo showcase 背景"）
// 是海报/展示图背景模板，属 B1 海报环节 2；塞进 logo 池会把海报模板当 logo 约束。改挂载前先读这句。

// 去 AI 味跨分支附加（环节 2 前置约束 / 环节 4 验收）；slug 指向 skill 内已抄入的本地文件
const HALLMARK_EXTRA = {
  2: ["hallmark-anti-patterns", "hallmark-genre-bans"],
  // kill-ai-slop（V·次）与 hallmark-slop-test（V·次）同段同级同场景，前者曾零挂载 → 补齐（Phase 6 D2）
  4: ["hallmark-slop-test", "kill-ai-slop"],
};

// interfaces cheat-sheet 细节 craft 跨分支附加（环节 2 转译）
const CHEAT_EXTRA = { 2: ["interfaces-cheat-sheet"] };

// ---------- 主流程 ----------
function main() {
  const src = process.argv[2] || DEFAULT_SRC;
  const text = readFileSync(src, "utf8");
  const lines = text.split("\n");

  // 角色段落定位
  let currentRole = null;
  const resources = [];
  const skipped = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const roleMatch = line.match(/^## ([RCEV]) /);
    if (roleMatch) {
      currentRole = roleMatch[1];
      continue;
    }
    // 登记空白区/安装裁定段落停止收录
    if (/^## /.test(line) && !/^## [RCEV] /.test(line)) {
      currentRole = null;
      continue;
    }
    if (
      currentRole &&
      /^\|/.test(line) &&
      !/^\|\s*---/.test(line) &&
      !/^\| 资源 /.test(line) &&
      !/^\| 格子 /.test(line) &&
      !/^\| ---/.test(line)
    ) {
      const cells = line
        .trim()
        .replace(/^\||\|$/g, "")
        .split("|")
        .map((c) => c.trim());
      if (cells.length >= 6 && cells[0] !== "---") {
        const [name, form, level, scenarios, fallback, source] = cells;
        // 找 slug
        let slug = null;
        for (const [s, kw] of SLUG_BY_KEYWORD) {
          if (name.includes(kw)) {
            slug = s;
            break;
          }
        }
        // 找风格桶（R 调研源 + 可作风格候选的 C 模板资源打桶；工具/素材类资源无桶字段）
        let bucket = null;
        if (currentRole === "R" || currentRole === "C") {
          for (const [b, kw] of BUCKET_BY_KEYWORD) {
            if (name.includes(kw)) {
              bucket = b;
              break;
            }
          }
        }
        // SaasUI 的名字里举的例子含「Linear」，会误撞 darktech 关键词；它现在是配色层资源，显式不打桶
        if (slug && BUCKET_OVERRIDE[slug] !== undefined) bucket = BUCKET_OVERRIDE[slug];
        const res = {
          name,
          role: currentRole,
          form,
          level,
          scenarios,
          fallback,
          source,
        };
        if (slug) res.slug = slug;
        else skipped.push(name);
        if (bucket) res.bucket = bucket;
        res.quality = "未评估";
        resources.push(res);
      }
    }
  }

  // 内容指纹（sha1 前 12 位，非日期）：内容不变则恒定——避免 registry.json/manifest.json 每次纯重跑都因日期产生无意义 diff
  // 键序固定；output 由 payload 展开 → 指纹覆盖内容 ≡ 输出内容，以后新增字段自动纳入（不再漏字段）
  const fingerprintPayload = {
    source: "skills/design-mode/references/registry.md",
    resources,
    routes: ROUTES,
    logoExtra: LOGO_EXTRA,
    hallmarkExtra: HALLMARK_EXTRA,
    cheatExtra: CHEAT_EXTRA,
    buckets: BUCKETS,
    paletteLayers: PALETTE_LAYERS,
    routing: ROUTING,
    bucketNotes: BUCKET_NOTES,
    qualityLevels: QUALITY_LEVELS,
  };
  const resourceFingerprint = createHash("sha1")
    .update(JSON.stringify(fingerprintPayload))
    .digest("hex")
    .slice(0, 12);

  // 组装输出（键序：generated 在前，其余与 fingerprintPayload 完全一致）
  const output = { generated: resourceFingerprint, ...fingerprintPayload };

  // design-mode 源指纹：技能树内容 sha256（取代原先嵌 git HEAD 的自指字段）
  const manifest = {
    extensionVersion: "3.1.0",
    // 转译自的上游版本基线（tools/lib/ 的 gate 号语义跟随此版本；上游更新需复核检查器，见 skill 的 MIRROR.md）
    hallmarkRuleVersion: "1.1.0",
    registryGenerated: output.generated,
    // 技能树指纹（sha256:前 16 位）：内容派生，无自指、纯重跑零 diff；
    // 跨仓要求一致（上游 / DSH 仓库 / ~/.agents 三处副本可用同一值机械比对）。
    designReferencesHash: skillTreeHash(join(HERE, "../../../skills/design-mode")),
    registryResourceCount: resources.length,
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(output, null, 2) + "\n");
  writeFileSync(
    join(HERE, "../../../tools/data/manifest.json"), // 数据随 tools/ 走
    JSON.stringify(manifest, null, 2) + "\n",
  );

  console.log(
    `✅ registry.json + manifest.json 生成：${resources.length} 条资源，${Object.keys(ROUTES).length} 个分支路由`,
  );
  if (skipped.length) {
    console.log(`⚠️ 未匹配 slug 的资源（${skipped.length}）：`);
    for (const s of skipped) console.log(`   - ${s}`);
  }
}

main();
