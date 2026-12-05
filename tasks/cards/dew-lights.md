---
agent: codex
files: tasks/cards/dew-lights.md, tasks/reports/dew-lights.md, docs/session/active.md, src/home/{architecture-surfaces,home-surface-maps,homestead,window-glass,garden-stage,lantern-light,jiangnan,portals,history-book-art,props}.ts, src/home/islands/{horizon,ridge-wash,outer/island,cangque/island}.ts, src/home/render/{pipeline,postprocess}.ts, src/home/foliage/{tree-ism,grass-ism}.ts, src/world/terrain-mesh.ts, src/zones/park.ts, scripts/qa-dew-lights.py, tests/dew-lights.test.ts, qa/evidence/dew-lights/*
checks: check,test,build,i18n:check
---
# 凝露岛第三轮 · 远山与灯火

保留可航行岛屿的位置、海面、可玩地形和碰撞。改善真实远岛山脊和山脚层次、树皮和建筑材质。组织月光、窗光、灯笼与路面的暖光，兼顾黄昏过渡、雨夜和低画质。没有玩法、存档、关卡或文字变动。

以 9b25da7 为对照，禁指针锁的独立无头浏览器检查同机位实景、贴地和远景、默认游玩、昼夜过渡、入口和着色器。检查几何、材质和光照范围，运行四项检查，视觉由玩家确认。

首版实景暴露远山长直边、重复雾化与史书台夜间偏暗，补充远岛画质切换、远山雾量和史书模型的照明接入。
