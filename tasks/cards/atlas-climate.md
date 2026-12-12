---
agent: codex
files: tasks/cards/atlas-climate.md, tasks/reports/atlas-climate.md, docs/session/active.md, docs/progress.md, docs/world-atlas/features.md, docs/level-catalog.json, src/home/garden-stage.ts, src/home/climate.ts, src/game/game.ts, src/ui/game-ui.ts, src/world-atlas/climate/**, src/world-atlas/travel/atlas.ts, src/world-atlas/china/life.ts, src/world-atlas/china/city.ts, src/world-atlas/ninth/field.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/rendering/stage.ts, src/world-atlas/collision/landscape.ts, src/world-atlas/ui/book.ts, src/world-atlas/ui/atlas.css, src/magic/contracts.ts, src/magic/runtime.ts, src/magic/environment.ts, src/magic/original-effects.js, scripts/atlas-build.mjs, scripts/atlas-climate.mjs, scripts/qa-atlas-climate.py, tests/atlas-climate.test.ts, qa/evidence/atlas-climate/**
checks: check,test,build,i18n:check,catalog:check
---
# 五卷气候和原景植被
补卡说明：原地图册样式明确隐藏共享天气入口，为恢复 F2 入口纳入 atlas.css。

按用户确认的 P0–P6 方案接入凝露港时间和气候、六种天气、物种季相、火水风长按和水 Q。仅授权 game.ts 接线和结束探索清理。保持上游、角色、存档格式不变。独立禁用指针锁的无头生产构建，五卷基线、40 区逐区测试、跨区释放、双语 F1，记录观感待验和性能差距。

继续核查日本 P95，通过分项测量优化原景渲染适配，在相同画质与路线复验。
