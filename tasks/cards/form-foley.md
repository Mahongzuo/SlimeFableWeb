---
agent: codex
files: tasks/cards/form-foley.md, tasks/reports/form-foley.md, docs/session/active.md, scripts/form-foley/**, qa/evidence/form-foley/**, .cache/form-foley/**, public/audio/elements/performers.ogg, src/audio/performers.ts, src/audio/performers.json, src/audio/element-audio.ts, src/audio/exploration.ts, src/game/game.ts, src/home/forms/locomotion.ts, src/home/forms/visual.ts, src/home/forms/island.ts, src/home/forms/vendor/bellfall-shot.js, src/world-atlas/travel/atlas.ts, src/world-atlas/rendering/stage.ts, src/world/snow/runtime.ts, src/star/orbit-combat.ts, tests/form-foley.test.ts
checks: check,test,build,i18n:check,catalog:check
---
# 幻形足音、糯糯乐句及菲比钟裂终式
限定 game.ts 仅修改幻形动作声音和脚下雪反馈接入。保留史莱姆、物理普攻、旧声库、动作与战斗数值。ComfyUI 本机生成，三人区别鞋履与起落，雪地触发踩雪声和压痕。区分糯糯普攻、重击、E/R/Q 及演奏事件。复现并修复菲比地图册 Q 期间渲染丢失，独立无头浏览器禁用指针锁，按键回归、记录音频及多帧截图。
