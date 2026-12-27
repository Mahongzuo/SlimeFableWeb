---
agent: codex
files: tasks/cards/journey-feedback-level.md, src/level/jan01-chapter.ts, src/level/main.ts, src/game/save.ts, src/game/outing.ts, src/level/mode-session.ts, src/level/level-help.ts, src/level/level-feedback.ts, src/level/level-feedback.css, tests/journey-feedback.test.ts, scripts/journey-coverage.ts, qa/evidence/journey-feedback/**
checks: check,test,build,i18n:check,catalog:check
---
# 第三阶段 · 跨页面的当次成绩
共用章节面板的练习胜利不调用正式存档，需要在 jan01-chapter.ts 的独立收尾处提供已获成绩。只读已有成绩，不新增奖励或更改时钟。验证章节与固定模式、正式与练习、首次与复玩、回港丢弃旧记录，F1 看当前目标和补救。沿用主卡全部约束。
