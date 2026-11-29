---
agent: codex
files: tasks/cards/island-surface-relief.md, src/home/islands/cangque/surfaces.ts, src/home/islands/cangque/island.ts, src/home/islands/cangque/README.md, src/home/islands/cangque/source/south-harbor.js, src/home/islands/cangque/source/architecture.js, src/home/islands/cangque/source/palace.js, src/home/islands/cangque/source/city.js, src/home/islands/cangque/source/housing.js, public/ocean/cangque/**, src/home/jiangnan.ts, src/world/terrain-mesh.ts, src/home/ranch-runtime.ts, src/home/builder.ts, src/home/sports-park.ts, src/zones/kit.ts, src/zones/park.ts, src/zones/forest.ts, src/zones/lake.ts, src/zones/farm.ts, src/zones/harbor.ts, src/home/render/terrain-splat.ts, src/home/render/surface-relief.ts, src/home/render/marine-horizon.ts, src/home/render/atmosphere.ts, src/home/render/fft-ocean.ts, src/home/render/postprocess.ts, public/textures/stone-grain.png, scripts/generate-stone-grain.py, scripts/qa-island-surfaces.py, scripts/qa-cangque-support.mjs, qa/evidence/island-surface-*, tasks/reports/island-surface-relief.md, docs/session/active.md
checks: check,test,build
---
# 两岛地材、南港落点与家园路牌

核对望潮渡的固定灰影与实时阴影，处理石板、屋瓦、木材的光照响应。核查建筑底座和港口座椅在地形、月台、码头及水面上的接触，修复异常，保留航道、草和原有道路。用相同机位、时间截取改前改后画面，在错位处另查侧视与地面支撑。运行地图检查、类型检查、全量测试和构建。

检查港口、农场、镜湖、森林和运动公园的路牌，在正反牌面核对箭头与字号。核实遭遇动物动画网格能够投影。使用同一机位验证海天线和近岸建筑，多时间验证实时阴影，并实测往返与分档帧耗时。
