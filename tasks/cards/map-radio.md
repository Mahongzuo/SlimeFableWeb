---
agent: codex
files: tasks/cards/map-radio.md, tasks/reports/map-radio.md, docs/session/active.md, scripts/map-radio/**, scripts/serve.mjs, scripts/qa-fairy-audio.py, scripts/qa-island-audio.py, qa/evidence/map-radio/**, public/audio/variations/**, src/audio/map-radio.ts, src/audio/journal.ts, src/audio/exploration.ts, src/world-atlas/travel/atlas.ts, src/star/travel.ts, src/game/game.ts, tests/map-radio.test.ts
checks: check,test,build,i18n:check,catalog:check
---
# 地图原曲首播与风格轮换
每张地图保留原曲作首播，完整播完后在分场景曲库乱序轮换，至少三首可听，避免相邻重复。按国家地区风格、岛屿特色、星球环境选曲，控制体积，保留静音、淡入淡出、后台恢复与插曲。game.ts 限场景选曲信息。独立无头禁用指针锁，测音频及真实切换。
旧版两项音频检查强制原曲无限单曲循环，按本轮要求同步更新为关闭单曲循环并注册曲终轮换，保留原曲、播放状态和响度检查。
