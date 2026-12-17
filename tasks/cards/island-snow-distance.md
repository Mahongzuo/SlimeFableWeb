---
agent: codex
files: tasks/cards/island-snow-distance.md, tasks/reports/island-snow-distance.md, src/world/snow/coverage.ts, src/world/snow/surface.ts, src/world/snow/runtime.ts, src/world/snow/finish.ts, src/home/foliage/grass-ism.ts, src/home/voyage-islands.ts, src/home/islands/horizon.ts, src/home/islands/ridge-wash.ts, src/home/islands/outer/materials.ts, src/home/islands/cangque/island.ts, src/home/islands/glass/build.ts, src/home/islands/glass/coast.ts, src/home/islands/glass/baths.ts, src/home/islands/glass/headland.ts, src/home/islands/glass/surfaces.ts, tests/island-snow-distance.test.ts, scripts/qa-island-snow-distance.py, qa/evidence/island-snow-distance/**, docs/progress.md, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 群岛积雪远近分界

检查沧阙、亚特兰蒂斯、四津、水晶宫、悬崖城堡和程序生成海岛，在同一机位移开角色，比较融雪时地面、草甸、码头的变化。修复确认存在的随距离变化的雪色分界。保留室内遮挡、海水、原有脚印和画质预算。不改五卷地图、角色、关卡操作、历史与存档。禁用指针锁，独立无头生产构建截图，留对照与回归。
