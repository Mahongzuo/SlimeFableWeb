---
agent: codex
files: tasks/cards/island-life-entry.md, tasks/reports/island-life-entry.md, index.html, src/main.ts, src/i18n/*.ts, src/home/garden-stage.ts, src/input/**, src/slime/character.ts, src/journey/onboarding.ts, src/journey/coach.ts, src/journey/*.css, src/ui/action*.ts, src/ui/action*.css, src/ui/desktop-window.ts, src/ui/companion-panel.ts, src/ui/entry-*.ts, src/ui/entry-*.css, src/ui/guide-catalog.ts, vite.config.ts, tests/island-entry*.test.ts, scripts/qa-island-life-entry*.py, qa/evidence/island-life/entry/**, .cache/island-life/entry/**
checks: check,test,build,i18n:check,catalog:check
---
# 进港与输入专项
补充可改文件：src/ui/game-ui.ts（仅史书、门入口的按需加载与旧 T/Alt 提示，不改菜单和存档管理）。
按总卡验收清单完成第一阶段启动、选宠、输入与手柄。仅授权 character.ts 处理输入、焦点和就绪通知，不改求解、物理、外观、日关。中英与 F1，保护原有功能，独立测试，集成和浏览器验收由总卡统一执行。
