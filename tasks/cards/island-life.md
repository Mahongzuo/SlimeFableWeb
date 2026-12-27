---
agent: codex
files: tasks/cards/island-life.md, tasks/reports/island-life*.md, src/game/island-*.ts, src/game/game.ts, src/game/save*.ts, src/game/outing.ts, src/steam/bridge.ts, src/steam/boot.ts, src/world-atlas/persistence/districts.ts, src/home/builder.ts, src/home/voxel-engine.ts, src/home/studio/*.ts, src/home/houses/*.ts, src/home/voxel-catalog.ts, src/star/builder.ts, src/journey/design.ts, src/ui/game-ui.ts, src/ui/guide-catalog.ts, src/ui/island-*.ts, src/ui/island-*.css, src/island-life/**, tests/island-*.test.ts, scripts/qa-island-life*.py, qa/evidence/island-life/**, docs/progress.md, docs/session/active.md, docs/i18n.md, .cache/island-life/**
checks: check,test,build,i18n:check,catalog:check
---
# 海岛生活全面升级 · 双岛、集成和验收

执行[已批准方案](https://chatgpt.com/space/page_4286df23bfd88191a1f7b83dd9a1eea5)与[验收清单](https://chatgpt.com/space/page_77701fd5e3288191ad718ecaa2f33d7e)。Codex 统筹，配套任务卡由执行 Agent 各自负责。不得覆盖工作区原改动。保留日关和三位幻形。仅授权 game.ts 的 UI、启动、输入、岛屿切换、存档、生活反馈与新模块集成。

1. 养成和创造两个存档，免费试摆和按岛计价，旧档备份，地图册深拷贝，跨页、切换、失败恢复，Steam 单账号区分成就。2. 接入手账、存档管理和建造入口。3. 单作品住宅、方块蓝图离线交换和预览、独立校验、按岛计费，成就墙。4. F1、中英、全量检查和禁用指针锁的独立无头回归，记录证据与尚未实测项。
