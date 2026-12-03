#!/bin/bash
# install-design-router.sh — design-router extension 一键安装
#
# 用法：
#   ./install-design-router.sh              默认：装 pi 平台（extension + 自动补 design-mode）
#   ./install-design-router.sh --with-hallmark   同时安装 hallmark skill（第三方，需显式确认）
#   ./install-design-router.sh --all-platforms    design-mode 分发到全部已登记平台
#
# 依赖策略（讨论结论）：
#   - extension：必装（10 工具独立工作，不依赖任何 skill；P3 起不再向 agent 注入规则）
#   - design-mode skill：自己的资产，缺则自动补装
#   - hallmark skill：第三方上游（nutlope/hallmark），默认只检测提示，装需 --with-hallmark
set -euo pipefail

SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.pi/agent/extensions/design-router"
PLATFORMS=(pi workbuddy codex claude trae-ide trae-work)

WITH_HALLMARK=0
ALL_PLATFORMS=0
for a in "$@"; do
  case "$a" in
    --with-hallmark) WITH_HALLMARK=1 ;;
    --all-platforms) ALL_PLATFORMS=1 ;;
    *) echo "未知参数: $a"; exit 1 ;;
  esac
done

echo "== 1/5 分发工具层 + extension → $HOME/.pi/agent"
# 工具层在集合根 tools/（ADR-0001）；extension 的 index.ts 是薄壳，import ../../tools/core.mjs，
# 所以 tools/ 必须落到 ~/.pi/agent/tools/ —— 只装 extension 会让它 import 不到。
TOOLS_DEST="$HOME/.pi/agent/tools"
mkdir -p "$TOOLS_DEST"
rsync -a --delete "$SRC/tools/" "$TOOLS_DEST/"
echo "   ✓ tools/ → ${TOOLS_DEST}（$(find "$TOOLS_DEST" -name '*.mjs' | wc -l | tr -d ' ') 个模块）"
mkdir -p "$(dirname "$DEST")"
rsync -a --delete --exclude 'tests/' "$SRC/extensions/design-router/" "$DEST/"
echo "   ✓ extension → ${DEST}（$(find "$DEST" -name '*.ts' -o -name '*.mjs' -o -name '*.json' -o -name '*.md' | wc -l | tr -d ' ') 个文件）"

echo "== 2/5 design-mode skill（自己的资产，自动补装）"
# 统一布局：真身放共享层 ~/.agents/skills（pi 与 DSH 共读），pi 侧软链。
# 禁止往 ~/.pi/agent/skills 复制第二份实体 —— 会与 DSH 在共享层的副本同名冲突（pi 启动报 collision）。
SHARED_DR="$HOME/.agents/skills/design-mode"
PI_DR="$HOME/.pi/agent/skills/design-mode"
mkdir -p "$HOME/.agents/skills"
if [ -d "$SHARED_DR" ] || [ -L "$PI_DR" ] || [ -f "$PI_DR/SKILL.md" ]; then
  echo "   ✓ 已装，收敛到统一布局（真身共享层 + pi 软链）"
  rm -rf "$PI_DR"   # 旧实体/旧软链一并清除（实体只存在于共享层）
else
  echo "   → 未装，安装到共享层（源码 $SRC/skills/design-mode/）"
fi
rsync -a --delete "$SRC/skills/design-mode/" "$SHARED_DR/"
ln -sfn ../../../.agents/skills/design-mode "$PI_DR"
echo "   ✓ 共享层：$SHARED_DR"
echo "   ✓ pi 软链：$PI_DR -> ~/.agents/skills/design-mode"
# 旧名残留：design-references 改名前装的机器，会与 design-mode 并存 → pi 启动 collision。
OLD_SHARED="$HOME/.agents/skills/design-references"
OLD_PI="$HOME/.pi/agent/skills/design-references"
for old in "$OLD_SHARED" "$OLD_PI"; do
  if [ -e "$old" ] || [ -L "$old" ]; then
    echo "   ⚠️ 发现旧名残留：$old（改名前的 design-references）"
    echo "     与 design-mode 并存会让 pi 启动报 collision。确认无用后自行删除："
    echo "     rm -rf \"$old\""
  fi
done
if [ "$ALL_PLATFORMS" = "1" ]; then
  for p in workbuddy codex claude trae-ide trae-work; do
    dst="$HOME/.$([ "$p" = "trae-ide" ] && echo trae-cn || echo $p)/skills"
    [ "$p" = "trae-work" ] && dst="$HOME/.trae/skills"
    if [ -d "$dst" ]; then
      rsync -a --delete "$SRC/skills/design-mode/" "$dst/design-mode/"
      echo "   ✓ 分发到 $p"
    fi
  done
fi

echo "== 3/5 hallmark skill（第三方软依赖）"
# 同样收敛到共享层 + pi 软链，避免与 DSH 共享层副本同名冲突
HALLMARK_SHARED="$HOME/.agents/skills/hallmark"
HALLMARK_PI="$HOME/.pi/agent/skills/hallmark"
HALLMARK_SKILL="$HALLMARK_PI/SKILL.md"
if [ -f "$HALLMARK_SKILL" ]; then
  ver=$(grep -m1 '^version:' "$HALLMARK_SKILL" | awk '{print $2}' || echo "?")
  echo "   ✓ 已安装（v${ver}）——仅作参考素材，不再注入规则"
elif [ "$WITH_HALLMARK" = "1" ]; then
  echo "   → --with-hallmark：从 nutlope/hallmark 安装（共享层 + pi 软链）"
  TMP=$(mktemp -d)
  git clone --depth 1 https://github.com/nutlope/hallmark "$TMP/hallmark" 2>/dev/null
  rm -rf "$HALLMARK_PI"
  mkdir -p "$HOME/.agents/skills"
  cp -R "$TMP/hallmark/skills/hallmark/." "$HALLMARK_SHARED/"
  ln -sfn ../../../.agents/skills/hallmark "$HALLMARK_PI"
  rm -rf "$TMP"
  echo "   ✓ hallmark 已安装（v$(grep -m1 '^version:' "$HALLMARK_SKILL" | awk '{print $2}')）"
else
  echo "   ⚠️ 未安装（第三方上游，不默认装）。"
  echo "     影响：无。10 个工具不依赖 hallmark（P3 起也不再注入任何规则）；仅 reference-study 类流程缺参考文案库。"
  echo "     要装：$0 --with-hallmark，或手动复制 nutlope/hallmark 的 skills/hallmark/ 到共享层 ~/.agents/skills/hallmark/ 并建 pi 软链"
fi

echo "== 4/5 用户级 agents（design-critic 等）"
AGENTS_DEST="$HOME/.pi/agent/agents"
mkdir -p "$AGENTS_DEST"
for agent in "$SRC"/agents/*.md; do
  [ -e "$agent" ] || continue
  name="$(basename "$agent")"
  cp "$agent" "$AGENTS_DEST/$name"
  echo "   ✓ agent → ~/.pi/agent/agents/$name"
done

echo "== 5/5 自检"
if command -v bun >/dev/null 2>&1; then
  bun "$DEST/checks/run-tests.mjs" >/dev/null 2>&1 && echo "   ✓ 自检通过（checks/run-tests.mjs）" || echo "   ⚠️ 自检失败：cd $DEST && bun checks/run-tests.mjs 看详情"
elif [ -f "$DEST/checks/run-tests.mjs" ]; then
  echo "   ⚠️ 装了 bun 才能跑自检（bun checks/run-tests.mjs）；extension 本身不依赖 bun"
fi

echo ""
echo "✅ 安装完成。在 pi 内 /reload 或重启生效。"
echo "   验证：pi 里 /design-router status 看状态与版本配套，或直接调 design_route 试一次。"
