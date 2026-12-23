#!/bin/bash
# install-design-router.sh — Design-mode 3.0 一键安装
#
# 用法：
#   ./install-design-router.sh                   默认：装 pi 平台（extension + tools + design-mode skill）
#   ./install-design-router.sh --all-platforms   同步分发 design-mode + 零依赖 tools/ 到全部已登记平台
#   ./install-design-router.sh --with-hallmark   同时安装 hallmark skill（第三方，需显式确认）
set -euo pipefail

SRC="$(cd "$(dirname "$0")" && pwd)"
DEST="$HOME/.pi/agent/extensions/design-router"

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
TOOLS_DEST="$HOME/.pi/agent/tools"
mkdir -p "$TOOLS_DEST"
rsync -a --delete "$SRC/tools/" "$TOOLS_DEST/"
echo "   ✓ tools/ → ${TOOLS_DEST}（$(find "$TOOLS_DEST" -name '*.mjs' | wc -l | tr -d ' ') 个模块）"
mkdir -p "$(dirname "$DEST")"
rsync -a --delete "$SRC/extensions/design-router/" "$DEST/"
echo "   ✓ extension → ${DEST}（$(find "$DEST" -name '*.ts' -o -name '*.mjs' -o -name '*.json' -o -name '*.md' | wc -l | tr -d ' ') 个文件）"

echo "== 2/5 design-mode skill（共享层真身 + pi 软链）"
SHARED_DR="$HOME/.agents/skills/design-mode"
PI_DR="$HOME/.pi/agent/skills/design-mode"
mkdir -p "$HOME/.agents/skills"
rm -rf "$PI_DR"
rsync -a --delete "$SRC/skills/design-mode/" "$SHARED_DR/"
# 3.0：把零依赖 tools/ 也一并带到共享层（tools.md 里 CLI 跨平台直接可用）
mkdir -p "$SHARED_DR/tools"
rsync -a --delete "$SRC/tools/" "$SHARED_DR/tools/"
ln -sfn ../../../.agents/skills/design-mode "$PI_DR"
echo "   ✓ 共享层：${SHARED_DR}（含 kits/ 与零依赖 tools/）"
echo "   ✓ pi 软链：$PI_DR -> ~/.agents/skills/design-mode"

OLD_SHARED="$HOME/.agents/skills/design-references"
OLD_PI="$HOME/.pi/agent/skills/design-references"
for old in "$OLD_SHARED" "$OLD_PI"; do
  if [ -e "$old" ] || [ -L "$old" ]; then
    echo "   ⚠️ 发现旧名残留：${old}（改名前的 design-references），确认无用后请手动清理：rm -rf \"$old\""
  fi
done

if [ "$ALL_PLATFORMS" = "1" ]; then
  # 仅对已存在配置的平台同步（优先软链到共享层，若目标已是实体目录则覆盖同步）
  for pair in \
    "workbuddy:$HOME/.workbuddy/skills" \
    "codex:$HOME/.codex/skills" \
    "claude:$HOME/.claude/skills" \
    "trae-ide:$HOME/.trae-cn/skills" \
    "trae-work:$HOME/.trae/skills" \
    "gemini:$HOME/.gemini/config/skills"; do
    p="${pair%%:*}"
    dst="${pair#*:}"
    if [ -d "$(dirname "$dst")" ]; then
      mkdir -p "$dst"
      if [ -L "$dst/design-mode" ] || [ ! -e "$dst/design-mode" ]; then
        ln -sfn "$SHARED_DR" "$dst/design-mode"
        echo "   ✓ 软链到 $p ($dst/design-mode)"
      else
        rsync -a --delete "$SHARED_DR/" "$dst/design-mode/"
        echo "   ✓ 同步副本到 $p ($dst/design-mode)"
      fi
    fi
  done
fi

echo "== 3/5 hallmark skill（第三方软依赖）"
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
  echo "   ⚠️ 未安装（默认不装，11 个工具不依赖它）。需要时可加 --with-hallmark。"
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
RUNNER=""
if command -v node >/dev/null 2>&1; then
  RUNNER="node"
elif command -v bun >/dev/null 2>&1; then
  RUNNER="bun"
fi
if [ -n "$RUNNER" ]; then
  "$RUNNER" "$DEST/checks/run-tests.mjs" >/dev/null 2>&1 && echo "   ✓ 自检通过（$RUNNER checks/run-tests.mjs）" || echo "   ⚠️ 自检失败：cd $DEST && $RUNNER checks/run-tests.mjs 看详情"
else
  echo "   ⚠️ 未检测到 node / bun，跳过自检"
fi

echo ""
echo "✅ Design-mode 3.0 安装完成。在 pi 内 /reload 或重启生效。"
echo "   快速验证：node \"$SHARED_DR/tools/kit.mjs\" 或 pi 里调用 design_kit / design_route。"
