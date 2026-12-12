---
agent: codex
files: tasks/cards/ninth-track.md, tasks/reports/ninth-track.md, docs/world-atlas/us-cities.md, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/world-atlas/ninth/**, src/world-atlas/rendering/stage.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/gameplay/us-activity.ts, src/world-atlas/gameplay/city-scenery.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/ui/book.ts, src/world-atlas/ui/chart.ts, src/world-atlas/ui/atlas.css, src/world-atlas/persistence/state.ts, src/world-atlas/collision/terrain.ts, src/ui/life-ui.ts, src/home/souvenir-display.ts, src/home/homestead.ts, scripts/atlas-build.mjs, scripts/qa-ninth*.py, tests/ninth*.test.ts, qa/evidence/ninth/**
checks: check,test,build,i18n:check,catalog:check
---
# 美国八城 · 第九轨

渲染补卡（12 月 12 日）。原卡范围内的生产验证出现 glDrawArrays feedback loop，纽约有 6108 个顶点却看不到角色。暂停并定位到共享角色合成，实测解除深度纹理绑定能恢复。按计划的地图册渲染权限，补列 stage.ts，仅允许在离屏角色绘制后、写回主目标前解绑 atlasSceneDepth。保留现有湿膜、反射、阴影和角色代码，检查 WebGL 控制台与同机位对照。
按用户批准的八城计划，以本地 vol05 原景为背景，所有新增故事、人物与演出均为虚构。保留两项原玩法进度、首奖与现有访客、风物、建造。每城抵达、核心、隐藏街区，主故事、三项街头游戏、两项发现。八轨合奏、手账和小院播放。不得改原景快照、角色或 game.ts。
生产版独立无头禁指针锁，双语横竖屏帮助和触屏、存档重放、几何与多机位、画质性能对照。交付注明未实测项目，视觉及手感由玩家验收。
