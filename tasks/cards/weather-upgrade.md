---
agent: codex
files: tasks/cards/weather-upgrade.md, tasks/reports/weather-upgrade.md, src/world/weather/**, src/home/garden-stage.ts, src/home/render/atmosphere.ts, src/home/render/clouds.ts, src/home/render/postprocess.ts, src/home/render/pipeline.ts, src/home/rain-contact.ts, src/home/foliage/atmosphere-motes.ts, src/game/graphics.ts, src/game/game.ts, src/world-atlas/climate/sky.ts, src/world-atlas/rendering/stage.ts, scripts/atlas-climate.mjs, scripts/qa-weather-upgrade.py, tests/weather-upgrade.test.ts, qa/evidence/weather-upgrade/**, qa/shots/weather-upgrade/**, docs/progress.md, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 六种天气 · GPU 雨雪与天空
按玩家确认方案先以凝露港、屋顶、北京、挪威对照中到大雪，再做六种天气、六岛与五卷。高档优先画面，四档 P95 相对基线目标 +5/8/12/18%，每组 3×300 帧，新增绘制 3/3/6/6。保留压雪、落雨接触、季节、昼夜和存档。game.ts 仅授权现有室内与水面遮蔽回调。禁止改角色与上游。后台独立无头禁指针锁，核对切换、四十区、双语横竖 F1、动态影片、对照页及性能报告。真机与视觉由用户验收。
