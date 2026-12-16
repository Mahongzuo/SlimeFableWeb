---
agent: codex
files: tasks/cards/water-tide.md, tasks/reports/water-tide.md, src/slime/character.ts, src/slime/skills.ts, src/slime/combat.ts, src/slime/tide.ts, src/slime/tide-vfx.ts, src/slime/combat-impact.ts, src/magic/runtime.ts, src/star/orbit-combat.ts, src/audio/element-audio.ts, src/ui/slime-hud.ts, src/ui/slime-hud.css, src/ui/guide-catalog.ts, src/i18n/phrase-long.ts, content/gate-help.ts, src/home/people/duel-opponent.ts, src/home/people/duel.ts, src/home/forms/combat.ts, src/home/forms/island.ts, src/home/forms/controls.ts, src/invasion/director.ts, src/invasion/battle.ts, src/level/battle-preview.ts, src/level/battle-enemies.ts, tests/water-tide.test.ts, scripts/qa-water-tide.py, qa/evidence/water-tide/*, docs/level-catalog.json, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 凝时回澜

## 可改文件

仅限上列文件。明确授权其中的角色、技能状态、特效和反馈接口。保留其他并行改动和环境回溯。原生水 Q 在战斗中对命中的敌人各自计时、累积水滴，跨元素持续，支持二次点按和自动引爆。同步星球、家园、切磋、邀战、野外和战斗 RPG，保留借用技能优先级。

## 验收

核对 36 + 18 + 每滴 10，4 滴封顶，0.2 秒间隔，2.5 秒期限，空中、掩体、格挡、破盾、离场与回溯。更新中英帮助，禁用指针锁后用独立无头浏览器检查横竖屏并录制战斗，执行项目检查，记录限制。
