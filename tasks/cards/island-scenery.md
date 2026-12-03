---
agent: codex
files: tasks/cards/island-scenery.md,src/slime/character.ts,src/slime/scenery-contact.ts,src/slime/combat-impact.ts,src/slime/skill-vfx.ts,src/slime/skill-forms.ts,src/magic/runtime.ts,src/home/forms/combat.ts,src/home/forms/repertoire.ts,tests/island-forms-combat.test.ts,tests/scenery-contact.test.ts,scripts/qa-island-scenery.py,qa/evidence/island-scenery*,tasks/reports/island-scenery.md,docs/session/active.md,docs/progress.md,docs/level-catalog.json
checks: check,test,build,catalog:check
---
# 场景碰撞受击反馈
授权修改上列本体战斗接入和效果文件。覆盖三人、借招和六系本体。用世界碰撞定位反馈，按出手节拍触发，避免空挥、穿墙误报和每帧重复。保留角色碰撞、敌人伤害、资源奖励和已有互动。独立无头禁指针锁，检查真实场景和回归。
补充授权技能分段和划屏入口，喷火、岩刺和划屏的实际接触时机由这两个文件管理。
