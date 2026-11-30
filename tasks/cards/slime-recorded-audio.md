---
agent: codex
files: src/audio/exploration.ts, src/audio/mix.ts, src/audio/effects.ts, src/audio/slime-samples.ts, src/audio/island-tracks.ts, src/audio/*.m4a, public/audio/slime/*, public/audio/environment/*, src/audio/recordings.ts, src/game/game.ts, src/slime/character.ts, src/home/people/duel.ts, src/level/combat-audio.ts, src/level/battle-preview.ts, scripts/serve.mjs, scripts/qa-island-audio.py, tests/island-audio.test.ts, tasks/reports/slime-recorded-audio.md, qa/evidence/island-audio*, docs/session/active.md
checks: check,test,build
---
# 四岛录音配乐与史莱姆原作动作声

按原项目实际音频映射迁移移动、入水、游泳、跳跃、着地与战斗。仅授权角色在动作成功处通知声音层，保留既有物理与按键。四岛分别循环用户提供的音乐，保留音量、静音、读书避让、后台暂停及远海停乐。核对素材来源、运行全量检查并用独立无头浏览器验证生产构建与实际声音。
环境声采用 UltraDynamicSky 雨、风、积雪、尘沙与积水，近海使用同工程 Fishermans_Cabin 海浪，港河使用 CityPark 流水。核对切换与素材归属。