---
agent: codex
files: tasks/cards/island-life-integration.md, src/ui/build-ui.ts, src/ui/build-studio.ts, src/ui/build*.css, src/ui/companion-panel.ts, src/home/ranch-runtime.ts, tests/home-companions.test.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/persistence/state.ts, src/steam/achievements.ts, src/home/build-catalog.ts, src/game/save-codec.ts, tests/island-*.test.ts, src/steam/bridge.ts, src/game/game.ts, src/ui/guide-catalog.ts, src/home/houses/workshop.ts, src/home/voxel-engine.ts, src/home/builder.ts, src/home/studio/*.ts, src/game/island-*.ts, src/ui/island-*.ts, src/ui/island-*.css, scripts/qa-island-life*.py, tasks/reports/island-life*.md, qa/evidence/island-life/**, .cache/island-life/**
checks: check,test,build,i18n:check,catalog:check
---
# 补充集成卡
追加可改文件：src/i18n/phrase-island-growth.ts 与 src/i18n/phrases.ts（经营执行 Agent 导入手账新词条），src/i18n/phrase-island-library.ts 与 src/i18n/phrases.ts（总卡导入双岛词条）。
交叉检查发现旧测试与离线同行决定冲突，生活执行 Agent 同步修改 tests/home-companions.test.ts、src/ui/companion-panel.ts 的离队文案、src/home/ranch-runtime.ts 的同行行为。建造入口、地图册分岛权限、成就、F1、game.ts 新模块接线由总卡 Codex 负责。遵循总卡验收。
