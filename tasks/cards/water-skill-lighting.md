---
agent: codex
files: tasks/cards/water-skill-lighting.md, tasks/reports/water-skill-lighting.md, docs/session/active.md, src/slime/vfx-kit.ts, src/slime/attack-forms.ts, src/slime/slash-vfx.ts, src/slime/skill-forms.ts, src/slime/skill-vfx.ts, src/magic/original-effects.js, tests/element-vfx-distinct.test.ts, scripts/qa-water-skill-lighting.py, qa/evidence/water-skill-lighting.jpg
checks: check,test,build,catalog:check
---
# 水系技能光照

减轻水系技能高光发白。保留原有造型与动作，用场景光照控制水体的明暗和反光。核对水泡、回澜、凝时及共用水材质的普攻。

从凝露港同机位拍摄白天修改前后的实景，并检查低光下的辨识度。用禁用指针锁的独立无头浏览器核对画面、WebGL 编译和施放入口。角色数值、判定与时序沿用项目现有实现。
