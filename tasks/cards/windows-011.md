---
agent: codex
files: tasks/cards/windows-011.md, tasks/reports/windows-011.md, tasks/reports/desktop-trial.md, docs/session/active.md, docs/progress.md, package.json, package-lock.json, src-tauri/**, scripts/desktop/**, release/desktop/**, dist/**
checks: check,test,build
---
# Windows 0.1.1 覆盖更新
使用当前工作区，保留应用标识与存档，更新 Windows x64 离线包、校验表及原安装位置。原包备份到发布目录外，Mac 文件不变。独立后台验证，禁止操作用户桌面和系统指针。沿用上一轮同源游戏回归，并核对打包内容。
