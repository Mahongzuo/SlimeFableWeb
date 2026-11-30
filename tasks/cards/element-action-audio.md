---
agent: codex
files: scripts/generate-element-audio.py, public/audio/elements/*.ogg, src/audio/element-audio.ts, src/audio/element-clips.json, src/audio/recordings.ts, src/audio/effects.ts, src/level/combat-audio.ts, src/level/battle-preview.ts, src/slime/combat-impact.ts, tests/element-combat-feedback.test.ts, tests/element-audio.test.ts, scripts/qa-island-audio.py, scripts/qa-element-audio.py, qa/evidence/element-action-audio*, qa/evidence/island-audio-browser.json, qa/evidence/island-audio-settings.jpg, docs/session/active.md, tasks/reports/element-action-audio.md
checks: check,test,build
---
# 五属性四段普攻与六属性专属技能声

按角色实际段数及 E、R、Q 招式合成，保留物理普攻。授权 combat-impact 单独传递成功起手的声音，维持同帧命中优先级与镜头规则。低通、平滑包络和较轻的接触音控制连打听感。交付可复现的合成器、实装录音库、试听、生产构建的浏览器回归和全量检查。
