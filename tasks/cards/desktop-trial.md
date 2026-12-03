---
agent: codex
files: tasks/cards/desktop-trial.md, src-tauri/**, package.json, package-lock.json, scripts/desktop/**, src/ui/desktop-window.ts, src/ui/game-ui.ts, src/slime/character.ts, src/main.ts, src/level/main.ts, docs/desktop-trial.md, docs/session/active.md, docs/progress.md, tasks/reports/desktop-trial.md, qa/evidence/desktop-trial.jpg, release/desktop/**
checks: check,test,build
---
# 桌面免费试玩包

用 Tauri 2 内嵌同一份港口及关卡构建，Windows 交付带离线 WebView2 安装程序的 x64 NSIS 包，Mac 交付预构建游戏和本机制作通用 DMG 的工具包。保留素材许可、原有存档键和 JSON 迁移。以独立后台会话验收，不操作用户桌面。记录实际跑过的平台、安装和游戏检查，Mac 真机试玩留给用户。

重新打包时使用最新工作区。桌面版默认原生全屏，港口和关卡提供全屏切换；角色桌面输入支持自由光标拖动转向，不触发浏览器指针锁提示。角色文件仅调整相关输入路径。验证新安装包的实际游戏载荷、窗口尺寸往返、菜单与转向、离线读档，再覆盖原文件。

将生成的凝露港史莱姆图标导出为透明 PNG、多尺寸 ICO 和 ICNS；检查 Windows 主程序、NSIS 安装器和 Mac 构建包实际使用的新图标。

修正桌面默认视角：自由漫游中隐藏光标并响应无按键的鼠标移动，允许连续转向；Alt、菜单、失焦、载具与专用关卡交还光标。保持浏览器行为及桌面全屏、图标；自动验收禁止移动桌面系统指针，可改 src/ui/desktop-window.css。
