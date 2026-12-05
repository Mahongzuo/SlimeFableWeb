---
agent: codex
files: tasks/cards/star-life.md, src/star/*, src/game/game.ts, src/game/save-codec.ts, src/game/save.ts, src/home/forms/*, src/home/people/map.ts, src/home/builder.ts, src/home/poi-visuals.ts, src/home/studio/model-catalog.ts, src/home/build-catalog.ts, src/home/angling.ts, src/life/*, src/ui/*, src/zones/*, src/slime/character.ts, tests/star-life*.test.ts, tests/codex-and-snapshots.test.ts, scripts/qa-star-building.py, scripts/qa-star-life.py, scripts/qa-star-travel.py, qa/evidence/star-*, docs/level-catalog.json, docs/progress.md, docs/session/active.md, tasks/reports/star-building.md, tasks/reports/star-life.md
checks: check,test,build,catalog:check
---
# 星旅 2.0
本轮追加修复交互提示重复显示，星球接入主岛建造面板、田垄和种植交互，按建筑占地整平球面。允许修复共用程序化田垄和设施模型的释放，避免每次返航遗留网格。验证旧档、搬迁拆除、镜头及碰撞。
按确认方案接入群岛地图、纸质旅行界面、球面角色与对练、独立家园、每日采集和生物图鉴。授权主循环和角色适配。保留旧档、主岛和原旅行演出。独立无头验收，禁用指针锁，记录覆盖和限制，视觉手感交玩家确认。
