#!/usr/bin/env bash
set -euo pipefail
DEST="$HOME/.local/opt/lumina"
BIN="$HOME/.local/bin/lumina"
DESKTOP="$HOME/.local/share/applications/lumina.desktop"
ICON512="$HOME/.local/share/icons/hicolor/512x512/apps/lumina.png"
ICON256="$HOME/.local/share/icons/hicolor/256x256/apps/lumina.png"

if pgrep -f "$DEST/lumina" >/dev/null 2>&1; then
  echo "Lumina 正在运行，请先退出。" >&2
  exit 1
fi
rm -rf "$DEST" "$BIN" "$DESKTOP" "$ICON512" "$ICON256"
echo "已卸载 Lumina（用户配置仍保留在 ~/.config/lumina，可手动删除）。"
