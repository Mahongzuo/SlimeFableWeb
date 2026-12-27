---
agent: codex
files: tasks/cards/atlas-cue-start.md, tasks/reports/atlas-snow-sound.md, docs/session/active.md, docs/progress.md, src/audio/element-audio.ts, src/audio/recordings.ts, tests/atlas-snow-sound.test.ts, scripts/qa-atlas-snow-sound.py, qa/evidence/atlas-snow-sound/**
checks: check,test,build,i18n:check,catalog:check
---
# 地图册战斗和地表音频补卡

用户追加排查新地图普攻、技能等音效。五卷入口已恢复动作分发，但北京水 Q 的声音回调在渲染后等待 398.7 毫秒，超过 350 毫秒而被丢弃。原任务卡只涵盖地图入口和音轨混合，无法修复样本播放器内的延迟。补充授权上列两个播放器使用现有同步缓存，保留未加载的过时保护、静音和声道限制。以实际鼠标、按键与 Web Audio 采样复测，并复查五卷。