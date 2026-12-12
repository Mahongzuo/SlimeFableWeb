---
agent: codex
files: tasks/cards/classic-games.md, tasks/reports/classic-games.md, docs/session/active.md, docs/progress.md, docs/level-catalog.json, src/world-atlas/core/catalog.ts, src/world-atlas/core/classic.ts, src/world-atlas/gameplay/classic-game.ts, src/world-atlas/gameplay/classic-toys.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/ui/book.ts, src/world-atlas/ui/atlas.css, src/world-atlas/collision/terrain.ts, src/world-atlas/persistence/state.ts, src/game/game.ts, tests/atlas-classic.test.ts, scripts/qa-atlas-classic.py, qa/evidence/classic-games/**
checks: check,test,build,i18n:check,catalog:check
---
# 经典八国现场小游戏

按已确认方案，在八处真实地景接入实体玩具、步行触发、双语攻略、计时和个人最佳。game.ts 仅授权加入试玩链接启动分支。原景和史莱姆模块只读。

从地图与试玩入口走入现场，以桌面和触屏检查开局、实际动作、补救、退出、读档及帮助，保留现场截图和验收范围。

触屏回归发现陆地与游泳切换时摇杆失去当前触点。授权 atlas.css 对经典卷使用同一摇杆和跳跃键。
