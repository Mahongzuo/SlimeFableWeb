---
agent: codex
files: tasks/cards/duel-scenes.md,src/home/forms/camera.ts,src/home/forms/duel-scene.ts,src/home/forms/island.ts,src/home/forms/visual.ts,src/home/forms/controls.ts,src/home/forms/controls.css,src/home/forms/controls-guide.ts,src/i18n/phrase-forms.ts,src/star/orbit-combat.ts,src/star/travel.ts,tests/island-forms-camera.test.ts,scripts/qa-duel-scenes.py,qa/evidence/duel-scenes/*,tasks/reports/duel-scenes.md,docs/progress.md,docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 三人切磋的开场与胜利运镜

糯糯、妮儿、湫比使用当前场景、角色和实际站位演出。开场给出分角色的亮相动作，回到操作镜头才开始计时。胜利承接最后一击，落点保留到镜头交回，结算仅发一次，败退沿用原流程。共用入口适配星球局部相机。

保留招式、数值、存档、史料和关卡入口。开场与胜利均能跳过、查看 F1 并恢复，更新中英文操作提示。以单测和预先禁用指针锁的独立无头浏览器检查镜头交接、计时、横竖屏、重试和结算，保留截图，交玩家确认。
