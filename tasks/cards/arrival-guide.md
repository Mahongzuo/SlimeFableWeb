---
agent: codex
files: tasks/cards/arrival-guide.md, tasks/reports/arrival-guide.md, src/journey/coach.ts, src/journey/coach.css, src/journey/onboarding.ts, src/journey/lessons.ts, src/journey/journal.ts, src/journey/adventure.ts, src/journey/director.ts, src/journey/arrival.ts, src/game/game.ts, src/ui/build-ui.ts, src/ui/build-studio.ts, src/ui/build-studio.css, src/ui/game-ui.ts, src/i18n/phrase-*.ts, tests/adventure*.test.ts, scripts/qa-adventure*.py, qa/evidence/arrival-guide/**, docs/session/active.md, docs/progress.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛初到引导与建造内嵌教学
按玩家确认方案将探索引导移至上方居中。新档开场实操 Alt、移动、转向、跳跃、切换、技能，再选读信、种田、建造。复用真实动作与进度，保留原路线与旧档。建造卡和收起入口嵌入面板，扩地按报价提示。game.ts 仅授权引导接口、首块碎片及界面协调。保留角色输入、经济、存档兼容、其他玩法与史料。
双语手账及 F1 同步，验证新旧存档、屏幕尺寸、三条分支、隐藏恢复与点击可达性。独立无头禁指针锁留存前后截图，玩家验收视觉与手感。本地验收后按玩家追加要求同步 GitHub 源码，截图和报告保留在本机。
