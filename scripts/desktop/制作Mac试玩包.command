#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
trap 'echo "构建未完成。请查看上方提示，按回车关闭。"; read -r _ || true' ERR
fail() { echo "$1"; return 1; }
[[ "$(uname -s)" == Darwin ]] || fail "请在 Mac 上运行此脚本。"
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
command -v npm >/dev/null && command -v node >/dev/null || fail "请先从 nodejs.org 安装 Node.js LTS（20 或更新），再双击本文件。"
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' || fail "请安装 Node.js 20 或更新版本。"
xcrun --find clang >/dev/null 2>&1 || fail "请先在终端运行 xcode-select --install，并等待命令行工具安装完成。"
command -v rustup >/dev/null || fail "请先从 rustup.rs 安装 Rust，再重新打开本文件。"
echo "正在准备 Apple 芯片及 Intel 构建工具，首次构建需要联网。"
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm ci --include=dev --include=optional --no-audit --no-fund
npm run desktop:mac:bundle
bundle="src-tauri/target/universal-apple-darwin/release/bundle"
app="$bundle/macos/史莱姆寓言.app"
exe=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
lipo -verify_arch x86_64 arm64 "$app/Contents/MacOS/$exe"
codesign --verify --deep --strict "$app"
images=("$bundle/dmg/"*.dmg)
hdiutil verify "${images[0]}"
echo "试玩包已生成，正在显示 DMG。"
open -R "${images[0]}"
