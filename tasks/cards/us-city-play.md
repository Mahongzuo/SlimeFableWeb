---
agent: codex
files: tasks/cards/us-city-play.md, tasks/reports/us-city-play.md, docs/world-atlas/us-cities.md, docs/world-atlas/README.md, docs/session/active.md, docs/progress.md, docs/level-catalog.json, src/world-atlas/gameplay/home.ts, src/world-atlas/gameplay/us-activity.ts, src/world-atlas/gameplay/city-scenery.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/collision/traffic.ts, src/world-atlas/persistence/state.ts, scripts/atlas-build.mjs, tests/atlas-us.test.ts, scripts/qa-atlas-us.py, qa/evidence/us-city-play/**
checks: check,test,build,i18n:check,catalog:check
---
# 美国八城自由探索

依据第五卷本地场景和主锚设计八项游戏活动。实作纽约街头投篮和新奥尔良街角合奏，现场 F 或点提示加入。实现看得见的抛物线投篮与合拍乐句、帮助、失败重试、离场续玩及首通奖励。角色和原景快照沿用现有版本。

美国八城接入行人以及第五卷单独渲染的路面车流和轨道车辆。用生产构建和独立禁锁鼠无头浏览器核对现场操作、两种语言、触屏、存档、近身碰撞和截图。其余六城交付设计。
