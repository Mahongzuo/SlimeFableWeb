---
agent: codex
files: tasks/cards/anchor-shells.md, tasks/reports/anchor-shells.md, src/home/anchor-field.ts, src/home/people/map.ts, src/game/game.ts, src/game/save-codec.ts, src/life/shell-wallet.ts, src/life/state.ts, src/i18n/phrase-tabs.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/ui/book.ts, scripts/qa-anchor-shells.py, tests/anchor-shells.test.ts, qa/evidence/world-atlas/anchor-shells/**, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 首次点亮传送锚奖励

凝露群岛和世界地图册的支锚每个首次点亮时奖励 5 贝壳。沿用现有支锚解锁记录，默认开放的主锚和活动落点不触发奖励。一次发放同时更新余额、贝壳账本、解锁存档和中英文提示。允许在 game.ts 更新岛上锚点的保存回调以同步 HUD。

验证首次点亮、重复进入、重读存档、已点亮旧档、默认开放地点，以及触屏和 F1 中英文说明。
