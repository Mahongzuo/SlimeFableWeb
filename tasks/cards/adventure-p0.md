---
agent: codex
files: tasks/cards/adventure-p0.md, src/journey/**, src/game/game.ts, src/game/save-codec.ts, src/game/save.ts, src/ui/guide-catalog.ts, src/i18n/phrase-*.ts, tests/adventure*.test.ts, scripts/qa-adventure*.py, scripts/qa-first-steps.py, scripts/qa-journey.py, qa/evidence/adventure/**, tasks/reports/adventure.md, src/life/state.ts, src/life/companion-care.ts, src/life/ranch.ts, src/life/shell-wallet.ts, src/home/ranch-runtime.ts, src/ui/companion-panel.*, tests/home-companions.test.ts
checks: check,test,build,i18n:check,catalog:check
---
# P0 · 伙伴启程
玩家确认的凝露岛引导重构。十选一、侧跟和成长、休养、旧档跨页、预览与手机可见性。 game.ts 仅授权开局、操作信号和界面协调。保护史实、流体和战斗规则。延续水彩手帐、中英双语 F1 和触控。独立无头禁用指针锁，使用隔离存档，逐阶段留证并记录未覆盖场景，视觉由玩家验收。
