---
agent: codex
files: tasks/cards/first-steps.md, src/journey/**, src/game/game.ts, src/game/save-codec.ts, src/slime/skills.ts, src/slime/character.ts, src/home/forms/controls.ts, src/home/forms/island.ts, src/home/ranch-runtime.ts, src/home/people/map.ts, src/home/build-catalog.ts, src/home/builder.ts, src/ui/build-ui.ts, src/ui/slime-hud.ts, src/invasion/director.ts, src/star/field.ts, src/ui/companion-panel.ts, src/ui/life-ui.ts, src/ui/game-ui.ts, src/ui/guide-catalog.ts, src/life/daily-routine.ts, src/i18n/phrase-journal.ts, src/zones/farm-registry.ts, tests/journey*.test.ts, scripts/qa-first-steps.py, scripts/qa-journey.py, qa/evidence/first-steps/**, docs/level-catalog.json, docs/progress.md, docs/session/active.md, tasks/reports/first-steps.md
checks: check,test,build,i18n:check,catalog:check
---
# 六色初遇
按玩家定稿移走占位物，前置自由施放与属性发现，兴趣教学、成就称号、伙伴及公共建设布局迁移。明确授权 game.ts 接线与启动、互动，skills.ts 和 character.ts 只改试招结算、操作事件与 HUD，不改角色求解器、碰撞与外形。保留旧存档和关卡史实。星球入侵点的可达候选列表在并行接线后阻断构建，仅授权修正该向量类型注解，不改选址逻辑。双语、F1、横竖屏、禁用指针锁的独立无头验收，覆盖 18 技能、5 路线、新旧档、成就和界面干扰，留证说明限制。

按追加需求，授权个人建造创意引导、实物校验、快照及建造 UI 接线。保留自由工具、原有费用和地块。全测发现建房并行接线新增住宅缺少目录结构，授权在 build-catalog.ts 复用其默认住宅几何为未指定设计的建造预览提供碰撞。
