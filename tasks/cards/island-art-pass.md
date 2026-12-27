---
agent: codex
files: src/home/island-art.ts,src/home/island-craft.ts,src/home/island-secrets.ts,src/home/secret-art.ts,src/home/props.ts,src/home/jiangnan.ts,src/home/mill-landscape.ts,src/home/poi-visuals.ts,src/home/biome-preserves.ts,src/home/garden-planting.ts,src/home/ranch-runtime.ts,src/home/foliage/orchard-trees.ts,src/home/houses/visual.ts,src/home/frontier.ts,src/home/studio/terrain-render.ts,src/world/terrain-mesh.ts,src/world/linqi/prop-structures.ts,src/zones/park.ts,src/zones/forest.ts,src/zones/farm-registry.ts,src/zones/farm.ts,src/zones/harbor.ts,src/zones/lake.ts,tests/island-art-pass.test.ts,scripts/qa-island-art.py,qa/evidence/island-art/*,tasks/reports/island-art-pass.md,docs/progress.md,docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛全岛场景美术排查和替换

排查常驻主岛五区、外围生态区和可建造景物，重做低精度采集/种植物、反复出现的草木石景、灯具、机关和建筑细节。保持碰撞、奖励、存档和玩法，复用或合批，避免共面。保留已有精细资产与功能性特效。禁指针锁独立无头实景对比，检查多角度、交接、几何与动画，记录覆盖范围及未验证部分。玩家确认最终视觉。
