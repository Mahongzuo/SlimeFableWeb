---
agent: codex
files: tasks/cards/meadow-start.md, tasks/reports/meadow-start.md, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/game/game.ts, src/life/farming.ts, src/zones/farm-registry.ts, src/meadow/garden.ts, src/meadow/sample.ts, src/home/forms/*.ts, src/star/stations.ts, src/ui/guide-catalog.ts, src/ui/build-ui.ts, tests/island-forms-*.test.ts, tests/meadow-start.test.ts, scripts/qa-meadow-start.py, qa/evidence/meadow-start/*
checks: check,test,build,catalog:check
---
# 开局种子、巨型作物与幻形
允许在 game.ts 进入游戏时一次发放所有田间种子，新旧档都保留库存。成熟及催熟保留原株位。三人和原招开局可用，按对手最高已胜难度提升对应幻形生命和伤害，保留技能、接力和首胜。核查存档、帮助与无头实机，禁用指针锁，保留在途修改。画面与手感由玩家验收。
