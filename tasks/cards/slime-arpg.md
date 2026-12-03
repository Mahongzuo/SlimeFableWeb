---
agent: codex
files: tasks/cards/slime-arpg.md, tasks/reports/slime-arpg.md, docs/session/active.md, docs/progress.md, docs/level-catalog.json, src/slime/character.ts, src/slime/combat.ts, src/slime/element-combat.ts, src/slime/combat-impact.ts, src/slime/pursuit.ts, src/slime/slash-vfx.ts, src/slime/attack-forms.ts, src/slime/skills.ts, src/slime/skill-vfx.ts, src/slime/skill-forms.ts, src/magic/runtime.ts, src/magic/contracts.ts, src/home/forms/combat.ts, src/home/forms/visual.ts, src/home/people/duel.ts, src/home/people/duel-opponent.ts, src/themes/battle-rig.ts, src/level/battle-preview.ts, src/audio/element-audio.ts, src/audio/effects.ts, src/level/combat-audio.ts, src/ui/guide-catalog.ts, src/home/forms/controls-guide.ts, content/gate-help.ts, tests/element-combat-feedback.test.ts, tests/island-forms-combat.test.ts, tests/slime-pursuit.test.ts, scripts/qa-slime-arpg.py, qa/evidence/slime-arpg*
checks: check,test,build,catalog:check
---
# 史莱姆本体索敌、追击与逐击受击

近战从约三米扑近移动对手，分风、雷、物理步法；远程保留射程与固定落点。逐击结算身体、钟盾、破盾与闪避，再驱动数字、元素、音画和顿帧。保留原角色与输入、AI、法术及存档。角色并行任务维护普攻索敌、移动、贴壁和收步；场景结算与呈现由 Codex 集成。

覆盖三人邀战、木靶、人物切磋及关原。检查各元素连击和技能、连段输入、两种手机方向、F1、减少动态效果。后台无头浏览器禁用指针锁，交付带声前后对照、命中截图、回归数据及检查点，画面和手感由用户试玩。
