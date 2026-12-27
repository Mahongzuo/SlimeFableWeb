---
agent: codex
files: tasks/cards/player-time-zone.md,src/life/clock.ts,src/life/time-zones.ts,src/home/climate.ts,src/game/calendar.ts,src/game/game.ts,src/ui/game-ui.ts,src/ui/ui.css,src/ui/life-ui.ts,src/ui/guide-catalog.ts,src/i18n/locale.ts,src/i18n/phrases.ts,src/i18n/phrase-more.ts,src/i18n/phrase-long.ts,src/i18n/phrase-forms.ts,src/world-atlas/ui/book.ts,src/world-atlas/goods/collect.ts,src/star/stations.ts,src/journey/adventure.ts,src/harvest/journal.ts,src/meadow/boost.ts,src/meadow/panel.ts,src/home/forms/controls-guide.ts,tests/player-time-zone.test.ts,scripts/qa-player-time-zone.py,scripts/qa-home-climate.py,scripts/qa-cangque-clock.py,qa/evidence/player-time-zone-zh.png,qa/evidence/player-time-zone-en.png,docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 选择玩家时区

在 8 / F2 天气时间中加入设备自动和带国家、城市及 UTC 偏移的时区，按设备保存，保留固定时刻。统一昼夜、史书今天和每日换日，更新中英文说明。授权 src/game/game.ts 仅处理时间与日期刷新，保留指定展出和测试日期。保留旧存档、关卡、角色、史实和计奖规则。

检查跨年、夏令时、非整点时区、固定时刻、自动同步和刷新记忆。独立无头禁指针锁验证中英文、桌面与触屏并保存两张证据。视觉与手感留给玩家确认。
