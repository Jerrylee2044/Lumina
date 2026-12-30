#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/release/linux-unpacked"
DEST="$HOME/.local/opt/lumina"
BIN="$HOME/.local/bin/lumina"
DESKTOP_DIR="$HOME/.local/share/applications"
ICON_DIR="$HOME/.local/share/icons/hicolor"

if [ ! -x "$SRC/lumina" ]; then
  echo "未找到打包产物：$SRC/lumina" >&2
  echo "请先在项目目录运行：npm run dist:dir" >&2
  exit 1
fi

if pgrep -f "$DEST/lumina" >/dev/null 2>&1; then
  echo "Lumina 正在运行，请先退出后再安装/更新。" >&2
  exit 1
fi

echo "安装 Lumina 到 $DEST …"
mkdir -p "$(dirname "$DEST")"
rm -rf "$DEST.new" "$DEST.old"
cp -a "$SRC" "$DEST.new"
if [ -d "$DEST" ]; then
  mv "$DEST" "$DEST.old"
fi
mv "$DEST.new" "$DEST"
rm -rf "$DEST.old"

mkdir -p "$HOME/.local/bin" "$DESKTOP_DIR" "$ICON_DIR/512x512/apps" "$ICON_DIR/256x256/apps"
cp "$ROOT/build/icon.png" "$ICON_DIR/512x512/apps/lumina.png"
cp "$ROOT/electron/assets/icon-256.png" "$ICON_DIR/256x256/apps/lumina.png"

cat > "$BIN" <<WRAPPER
#!/usr/bin/env bash
exec "$DEST/lumina" "\$@"
WRAPPER
chmod +x "$BIN"

cat > "$DESKTOP_DIR/lumina.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Version=1.0
Name=Lumina
Name[zh_CN]=Lumina 远程连接与终端
GenericName=Remote Connection & Terminal
GenericName[zh_CN]=远程连接与终端工具
Comment=一体化远程连接与终端工具（VNC / RDP / SSH）
Comment[zh_CN]=一体化远程连接与终端工具（VNC / RDP / SSH）
Exec=$DEST/lumina %u
Icon=lumina
Terminal=false
Categories=Network;RemoteAccess;
Keywords=VNC;RDP;SSH;SFTP;remote;desktop;terminal;远程;桌面;终端;
MimeType=x-scheme-handler/vnc;
StartupNotify=true
StartupWMClass=lumina
DESKTOP

# Remove launchers created by older Lumina VNC installs.
rm -f "$DESKTOP_DIR/lumina-vnc.desktop" "$HOME/.local/bin/lumina-vnc" \
  "$ICON_DIR/512x512/apps/lumina-vnc.png" "$ICON_DIR/256x256/apps/lumina-vnc.png"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$DESKTOP_DIR" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "$ICON_DIR" >/dev/null 2>&1 || true
fi

echo "安装完成。"
echo "  • 命令行启动：lumina"
echo "  • 应用菜单：搜索 “Lumina”"
echo "  • 快速连接示例：lumina 192.168.1.20:5900"
