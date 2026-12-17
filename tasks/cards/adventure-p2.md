---
agent: codex
files: tasks/cards/adventure-p2.md, src/journey/**, src/game/game.ts, src/game/save-codec.ts, src/game/save.ts, src/ui/guide-catalog.ts, src/i18n/phrase-*.ts, tests/adventure*.test.ts, scripts/qa-adventure*.py, scripts/qa-first-steps.py, scripts/qa-journey.py, qa/evidence/adventure/**, tasks/reports/adventure.md, src/slime/character.ts, src/slime/skills.ts
checks: check,test,build,i18n:check,catalog:check
---
# P2 · 史莱姆学院
玩家确认的凝露岛引导重构。用真实动作区分普攻、切换、飞行与滑翔，角色只授权动作事件。 game.ts 仅授权开局、操作信号和界面协调。保护史实、流体和战斗规则。延续水彩手帐、中英双语 F1 和触控。独立无头禁用指针锁，使用隔离存档，逐阶段留证并记录未覆盖场景，视觉由玩家验收。
