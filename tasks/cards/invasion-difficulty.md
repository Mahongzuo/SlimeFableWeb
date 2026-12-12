---
agent: codex
files: tasks/cards/invasion-difficulty.md, tasks/reports/invasion-difficulty.md, scripts/invasion/**, qa/evidence/invasion/**, src/invasion/**, src/home/forms/**, src/slime/character.ts, src/star/**, src/world-atlas/ui/book.ts, src/level/battle-preview.ts, src/level/battle-feedback.ts, src/templates/battle-dodge.ts, src/i18n/**, tests/invasion*.test.ts, tests/island-forms-*.test.ts, tests/battle*.test.ts, docs/session/active.md, docs/progress.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 万灵入侵难度与完美闪避
按玩家确认的五档安排常驻与访客的生命、伤害和攻击节奏，五星增加阶段。核对地图、图鉴、实战和双语 F1。放宽玩家史莱姆与三种幻形完美闪避，成功时原地留下短暂幻影，空闪不触发。character.ts 仅允许记录闪避起点与时机，不改求解器、位移或冷却。保留敌方判定。验证边界、多段命中、失败重试、星球适配和回收，独立无头且禁用指针锁，保留截图供用户试玩验收。
