---
agent: codex
files: tasks/cards/atlas-walk-prompts.md, tasks/reports/atlas-walk-prompts.md, docs/session/active.md, docs/progress.md, src/world-atlas/gameplay/home.ts, src/world-atlas/gameplay/residents.ts, src/world-atlas/gameplay/city-activity.ts, src/world-atlas/ninth/field.ts, src/world-atlas/goods/field.ts, src/workshops/field.ts, src/home/people/model.ts, src/home/people/visitors.ts, src/home/people/walk.ts, src/ui/game-ui.ts, src/ui/ui.css, src/ui/prompt-placement.ts, src/world-atlas/collision/pedestrians.ts, src/world-atlas/collision/traffic.ts, scripts/atlas-build.mjs, tests/atlas-avoidance.test.ts, tests/walk-prompts.test.ts, scripts/qa-atlas-walk-prompts.py, qa/evidence/atlas-walk-prompts/**
checks: check,test,build,i18n:check,catalog:check
---
# 地图册与凝露岛的 F 提示和行人避障

按玩家截图复核北京雷金玉、豆汁摊与故宫侧阶。地图册五卷共用实际渲染镜头定位，兼顾触屏和屏幕边缘。核对凝露岛访客、工坊和伙伴的独立实现。保留交互距离、进度、玩家操作、双语文案与存档。

按真实踏面和障碍验证行人前进、让行、折返与步态稳定，避免挤回墙边。原景快照、玩家求解器与游戏主循环只读。无头浏览器预禁指针锁，五卷四十区抽查路径，留北京与岛上证据，复核横竖屏 F1 与点击帮助。画面手感由玩家确认。
