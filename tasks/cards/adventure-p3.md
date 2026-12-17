---
agent: codex
files: tasks/cards/adventure-p3.md, src/journey/**, src/game/game.ts, src/game/save-codec.ts, src/game/save.ts, src/ui/guide-catalog.ts, src/i18n/phrase-*.ts, tests/adventure*.test.ts, scripts/qa-adventure*.py, scripts/qa-first-steps.py, scripts/qa-journey.py, qa/evidence/adventure/**, tasks/reports/adventure.md, src/life/*.ts, src/zones/*.ts, src/home/builder.ts, src/home/people/*.ts, src/home/sports*.ts, src/home/anchor-field.ts, src/ui/build-ui.ts, src/ui/life-ui.ts, src/home/biome-preserves.ts
checks: check,test,build,i18n:check,catalog:check
---
# P3 · 岛上生活
玩家确认的凝露岛引导重构。接入种植建造、接单现场交付、垂钓、运动、人物生态互动。 game.ts 仅授权开局、操作信号和界面协调。保护史实、流体和战斗规则。延续水彩手帐、中英双语 F1 和触控。独立无头禁用指针锁，使用隔离存档，逐阶段留证并记录未覆盖场景，视觉由玩家验收。
