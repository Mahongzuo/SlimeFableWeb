---
agent: codex
files: tasks/cards/steam-launch.md, tasks/reports/steam-launch.md, docs/session/active.md, docs/progress.md, docs/steam/**, scripts/steam/**, src/steam/**, src-tauri/**, src/game/save.ts, src/game/save-codec.ts, src/ui/game-ui.ts, src/main.ts, src/level/main.ts, src/audio/exploration.ts, tests/steam*.ts, vite.config.ts, package.json, qa/evidence/steam/**, release/steam/**, .cache/steam/**
checks: check,test,build,i18n:check,catalog:check
---
# Steam 免费 Windows 完整版
按用户批准的首发计划执行。可改文件见 files。仅扩展 Steam 目标，不动旧存档、旧构建或无关功能。保护并行改动，不提交生成目录、凭据和包。沿用仓库规则，不改史料、玩法或角色。
1. 记录基线，清点许可与 AI 内容，明确阻断项。准备中英商店材料、实机媒体及成就图标。
2. 独立标识、初始化、备份与账号隔离。Steam 不开放旧版存档迁移，失败时保护主档，模拟账号只限独立验证构建。
3. 接入 Steamworks 客户端、云文件及中英成就。区分正式完成与练习。Windows 直接启动，离线 WebView2 部署及 SteamPipe 模板。
4. 检查脚本、单测、Web 与 Windows 构建、独立后台试玩、双语及旧版隔离。留证 qa/evidence/steam/。无实际 AppID 时不假冒正式后台、上传或发行。图像手感和发行决定由用户确认。
