---
agent: codex
files: tasks/cards/fairy-audio.md, scripts/fairy-audio/**, scripts/qa-fairy-audio.py, public/audio/fairy/**, src/audio/fairy*, src/audio/effects.ts, src/audio/exploration.ts, src/audio/recordings.ts, src/audio/journal.ts, src/game/game.ts, src/home/ranch-runtime.ts, src/ui/companion-panel.ts, src/home/biome-preserves.ts, src/home/ecology/runtime.ts, src/home/angling.ts, src/home/builder.ts, src/home/flight.ts, src/home/ocean-adventure.ts, src/home/anchor-field.ts, src/home/sports-session.ts, src/home/sports-match.ts, src/home/islands/glass/nocturne.ts, src/journey/onboarding.ts, src/journey/director.ts, src/zones/farm-registry.ts, src/meadow/panel.ts, src/meadow/sound.ts, src/star/stations.ts, src/star/travel.ts, src/star/pad.ts, src/workshops/table.ts, src/workshops/field.ts, src/world-atlas/china/city.ts, src/level/match-effects.ts, src/level/combat-audio.ts, src/level/defense.ts, src/level/january-defense.ts, src/level/main.ts, tests/fairy-audio.test.ts, qa/evidence/fairy-audio/**, tasks/reports/fairy-audio.md, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 童话世界音效与外岛音乐
按用户定稿，用本机 ComfyUI 生成素材，临时工作目录 %TEMP%/sf-fairy-audio。三首场景音乐，六组短乐段，伙伴、经营、出行、运动和小游戏反馈。game.ts 只转发声音相关状态。保留四岛原曲、物理普攻、战斗声库、原有存档与玩法，保留并行修改。
独立无头禁用指针锁，核对事件、音量、后台恢复和压缩资源，交付本地试听、对比和技术记录，不发布。
