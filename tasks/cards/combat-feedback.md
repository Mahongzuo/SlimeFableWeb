---
agent: codex
files: tasks/cards/combat-feedback.md, tasks/reports/combat-feedback.md, docs/session/active.md, docs/progress.md, docs/level-catalog.json, src/slime/character.ts, src/slime/combat.ts, src/slime/skills.ts, src/slime/skill-vfx.ts, src/slime/element-combat.ts, src/slime/attack-forms.ts, src/slime/slash-vfx.ts, src/slime/combat-impact.ts, src/magic/runtime.ts, src/game/game.ts, src/home/garden-stage.ts, src/home/people/duel.ts, src/home/people/duel-opponent.ts, src/home/builder.ts, src/zones/farm-registry.ts, src/audio/effects.ts, src/level/battle-preview.ts, src/level/battle-preview.css, src/themes/battle-rig.ts, src/level/battle-lock.ts, src/ui/guide-catalog.ts, content/gate-help.ts, tests/element-combat-feedback.test.ts, tests/element-vfx-distinct.test.ts, scripts/qa-combat-feedback.py, scripts/qa-element-combat.py, scripts/qa-small-magic-battle.py, qa/evidence/combat-feedback-ranged.jpg, qa/evidence/combat-feedback-break.jpg, qa/evidence/combat-feedback.webm, qa/evidence/combat-feedback.json, qa/evidence/combat-original-forms.jpg, qa/evidence/combat-original-forms.webm, qa/evidence/combat-wind-water.jpg
checks: check,test,build,catalog:check
---
# 三近战、三远程与打击反馈

凝露港、人物切磋和支持六属性的六号门共用同一套新战斗配置。水、火、暗改用四段远程普攻，并将主要技能放到瞄准落点。风、雷、物沿用现有动作和技能。家园水 Q 保留野外凝时与回拨。以实际命中驱动分级镜头、音效和短暂停留，并保持原有存档、历史内容和 J 键专属流程。

记录桌面和竖屏触控结果、减少动态效果、F1、家园元素交互、人物切磋和关原通关。独立无头浏览器禁用指针锁，交付实景截图和同机位录像。画面和手感由用户试玩确认。

## 玩家修正

直接用水、火、暗原有四段三维特效充当飞行体，按接触点收尾。普攻和这三系定点技能默认朝角色前方，有存活且无遮挡的射程内目标才自动转向。移除普通攻击准星，核对原造型、触屏、农田与遮挡。

## 逐段落点修正

水二段在前方原地横扫，水四段在前方砸浪，火三、四段在前方升焰和焰爆，暗系四段在前方中距离原地展开。保留原造型与无准星操作。水一、三段和火一、二段仍使用实际飞行路径。定点段在出招时固定落点，命中按该处范围和遮挡结算。

## 风与水普攻修正

风前三段只保留中间的主刀光。第四段保留横扫和地面环，移除附加龙卷。水三段的涌泉按定点范围结算，水二段首套从右侧横扫、下一套从左侧横扫，之后交替。核对原有风系技能、木靶与关原帮助，交付新版普攻截图。
