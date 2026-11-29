---
agent: codex
files: tasks/cards/island-masonry.md, src/home/islands/atlantis/source/**, src/home/islands/four-harbors/source/**, src/home/islands/cangque/source/**, src/home/islands/outer/bake.mjs, src/home/islands/outer/island.ts, src/home/islands/cangque/bake.mjs, src/home/islands/cangque/island.ts, public/ocean/atlantis/**, public/ocean/four-harbors/**, public/ocean/cangque/**, scripts/qa-island-masonry*, qa/evidence/island-masonry*, qa/evidence/outer-islands-*-medium-exercise.json, docs/session/active.md
checks: check,test,build
---
# 三岛桥岸、四津岛柱墙与水侧碰撞

沿三个岛的桥台、梯脚和岸墙检查渲染几何与横向阻挡。修复四津岛水阶到岸的缺口、住宅柱梁的共面重叠、屋墙接缝与檐下漏光。用生产构建核对步行和贴地视角、实际网格与碰撞，保留同一地点的多个机位。
