---
agent: codex
files: tasks/cards/air-combat-height.md, tasks/reports/air-combat-height.md, src/slime/character.ts, src/slime/element-combat.ts, src/slime/skill-vfx.ts, src/magic/runtime.ts, src/magic/original-effects.js, src/magic/environment.ts, src/magic/small-magic/stroke.js, src/magic/small-magic/wall.js, src/star/orbit-combat.ts, tests/air-combat-height.test.ts, scripts/qa-air-combat-height.py, qa/evidence/air-combat-height/*, docs/session/active.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 部分空中连段和技能错误贴地

## 可改文件

仅限上列文件。允许修改角色模块中普攻布点、技能采样和特效高度，重点为火系普攻第三、第四段和风 Q 的起手、引导、持续伤害。兼顾复用相同布点逻辑的招式。保留地面与水面、掩体、正常投射物和主动锁定、下砸及收招规则。无新玩法和文字。

补充范围说明：检查调用点时发现星球战斗单独调用 attackPoint 与 triggerSkill，未经过家园角色的施法入口。需在 src/star/orbit-combat.ts 向相同招式传入局部空间出手高度，保持原星球相机、重力与专用技能映射。

## 验收

用隔离无头 Chrome 预先禁用指针锁，比较空中技能特效、命中中心及本体高度并保留证据。单测覆盖地面、空中、遮挡、锁定及引导，跑项目检查并记录构建和限制。
