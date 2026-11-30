---
agent: codex
files: src/audio/score.ts, src/audio/instruments.ts, src/audio/mix.ts, src/audio/exploration.ts, src/audio/effects.ts, src/game/game.ts, src/ui/game-ui.ts, src/ui/ui.css, src/home/angling.ts, src/home/sports-match.ts, src/home/orchard.ts, src/home/people/visitors.ts, src/zones/farm-registry.ts, src/level/combat-audio.ts, src/level/match-effects.ts, src/level/battle-feedback.ts, src/level/ability.ts, src/level/atlas.ts, src/level/chronicle.ts, src/level/yearend-chapters.ts, src/level/midwinter-chapters.ts, src/level/monthend-chapters.ts, src/level/december-chapters.ts, tests/island-audio.test.ts, scripts/qa-island-audio.py, docs/session/active.md, tasks/reports/island-audio.md, qa/evidence/island-audio*
checks: check,test,build
---
# 四岛探索配乐与游戏音效
四岛各三首独立纯音乐、实际事件反馈、全局混音和旧关兼容。授权 Game 在真实角色、世界、读书与航行状态上采样，保持操作规则与 F1 说明一致。生产构建用独立无头 Chrome 禁用指针锁，录制同一曲谱和音色的分段试听、设置截图和技术回归。
