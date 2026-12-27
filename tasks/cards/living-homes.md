---
agent: codex
files: tasks/cards/living-homes.md, tasks/reports/living-homes.md, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/home/houses/*, src/home/studio/*, src/home/builder.ts, src/home/ranch-runtime.ts, src/home/ecology/obstacles.ts, src/home/frontier.ts, src/home/build-catalog.ts, src/home/build-history.ts, src/home/homestead.ts, src/life/state.ts, src/life/home-snapshots.ts, src/game/save-codec.ts, src/game/game.ts, src/ui/build-studio.ts, src/ui/build-studio.css, src/ui/build-ui.ts, src/ui/life-ui.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/persistence/districts.ts, src/star/builder.ts, src/star/settlement.ts, tests/living-homes*.test.ts, scripts/qa-living-homes*, qa/evidence/living-homes/*
checks: check,test,build,i18n:check,catalog:check
---
# 建造模式升级
按[定稿](https://chatgpt.com/space/page_440e62cda9488191b9f53d1faee8891c)及[细则](https://chatgpt.com/space/page_31f8acde87f881919fe21bef06926b9f)实施。先验证真实进屋路径、阻挡和重试，再交付分层建房与房间蓝图、地形院门栈台、四类互动三条心愿、示例和回归。原房与旧存档兼容，按实付计价。仅授权 game.ts 为自建家园接入碰撞世界、时段、场景和交互状态，不动角色。保留其他进行中改动。
中英文、帮助与横竖屏触控。独立无头禁用指针锁，保留改建、通行、接缝与性能证据。报告注明未通过项，视觉手感待用户确认。
