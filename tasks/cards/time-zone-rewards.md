---
agent: codex
files: tasks/cards/time-zone-rewards.md,src/life/clock.ts,src/game/save.ts,src/game/save-codec.ts,src/game/game.ts,src/life/daily-routine.ts,src/life/requests.ts,src/world-atlas/goods/collect.ts,src/star/journal.ts,src/journey/adventure.ts,src/ui/game-ui.ts,src/ui/life-ui.ts,src/ui/guide-catalog.ts,src/i18n/phrases.ts,src/i18n/locale.ts,src/i18n/phrase-more.ts,src/i18n/phrase-long.ts,src/i18n/phrase-forms.ts,src/home/forms/controls-guide.ts,src/meadow/boost.ts,src/meadow/panel.ts,src/harvest/journal.ts,tests/time-zone-rewards.test.ts,scripts/qa-player-time-zone.py,qa/evidence/player-time-zone-zh.png,qa/evidence/player-time-zone-en.png,docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 时区往返不重复发奖

保留自由换区、即时昼夜和史书日期。当前奖励日和到期时刻随存档保存，切换不提前发奖，不退回已结束的奖励日。兼容旧档，统一首胜、碎片、活跃度、委托与采集。明确授权 src/game/game.ts 仅拆分奖励日、展示日期与刷新判断。不改角色、史料、关卡或奖励数量。同步中英文提示。

验证跨日往返、重载、旧档、正常刷新和夏令时，在独立无头会话禁用指针锁检查桌面及触屏。保留双语证据。
