---
agent: codex
files: tasks/cards/snow.md, tasks/reports/snow.md, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/world/snow/**, src/world/bake.ts, src/world-atlas/collision/terrain.ts, src/slime/world.ts, src/slime/character.ts, src/slime/sim.worker.ts, src/slime/wet-film.ts, src/slime/contact.ts, src/game/game.ts, src/home/climate.ts, src/home/climate-material.ts, src/home/architecture-surfaces.ts, src/home/model-pack.ts, src/home/studio/models.ts, src/home/garden-planting.ts, src/home/generated-assets.ts, src/home/voxel-engine.ts, src/home/poi-visuals.ts, src/world/island-coast.ts, src/world-atlas/travel/**, src/home/garden-stage.ts, src/home/foliage/grass-ism.ts, src/home/voyage-islands.ts, src/home/ocean-adventure.ts, src/home/islands/outer/materials.ts, src/home/islands/cangque/graphics.ts, src/home/islands/glass/**, src/home/islands/cangque/island.ts, src/home/islands/outer/island.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/climate/**, src/world-atlas/rendering/stage.ts, scripts/atlas-climate.mjs, scripts/atlas-build.mjs, scripts/qa-snow.py, tests/snow.test.ts, qa/evidence/snow/**, qa/shots/snow/**
checks: check,test,build,i18n:check,catalog:check
---
# 群岛和五卷地图 · 积雪
按用户方案接通雪层几何、真实碰撞与 Worker 增量、史莱姆接触轮廓、雪痕雪粉、遮挡、消融与反馈。仅授权上述角色和 game.ts 文件必要接线。不改控制参数、存档、上游原景与任务。中文英文 F1 路线保持兼容，独立无头禁用指针锁，检查六岛、程序岛、五卷四十区、四档、返港与触屏。保留实机对照、视频、性能与已知缺口。

用户追加纠偏要求只让地面和建筑承雪。道具、植被和模型碰撞代理不产生可变形雪片。坡屋顶按真实表面方向着色。广州复测发现并行变更中的原景车辆计数覆盖运行时控制器，阻断全部地图加载。构建适配仅授权隔离这个同名计数，不改车辆算法、上游源码或其他任务。固定复查港口传送门、凉亭两个角度、锅台、蘑菇和风筝摊，检查附近地面仍可压雪。
