---
agent: codex
files: tasks/cards/atlas-final-volumes.md, tasks/reports/atlas-final-volumes.md, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/world-atlas/core/classic.ts, src/world-atlas/core/scenic-courses.ts, src/world-atlas/gameplay/classic-game.ts, src/world-atlas/gameplay/classic-toys.ts, src/world-atlas/gameplay/scenic-play.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/persistence/state.ts, src/game/game.ts, scripts/qa-atlas-classic.py, scripts/qa-atlas-scenic-sites.py, tests/atlas-scenic.test.ts, qa/evidence/atlas-final-volumes/**
checks: check,test,build,i18n:check,catalog:check
---
# 八国地标与世界八景

给地图册最后两卷的十六个地区各做一项现场活动。每项活动都支持地图追踪、直达圈外、步行入场、键鼠触屏、双语 F1、离场重玩及独立成绩。沿用现有角色与地图适配，game.ts 仅接入试玩参数。用只读原景核对活动场地，独立禁指针锁的无头浏览器验收并留存证据。
