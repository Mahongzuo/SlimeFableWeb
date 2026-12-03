---
agent: codex
files: tasks/cards/island-tiers.md,src/home/forms/**,public/forms/element-studies/**,public/forms/slime-party.webp,src/slime/character.ts,src/slime/combat.ts,tests/island-forms-combat.test.ts,scripts/qa-island-tiers.py,scripts/qa-island-tiers-explore.py,qa/evidence/island-tiers*,tasks/reports/island-tiers.md,docs/progress.md,docs/session/active.md,docs/level-catalog.json
checks: check,test,build
---
# 凝露岛分档挑战与六系接力

保留普通邀战。移植 VFX 三人各十招及动作、预警、模型和命中，中等三招，困难加强追击并穿插原招，噩梦七招。逐档提高血量。允许在 character.ts 给统一属性切换入口加本场阵亡拦截。六系独立计血，阵亡接力，重试恢复。更新帮助，验证轮换、时停、结算、旧档和触屏，保留画面供玩家确认。按追加要求用内置生图生成六系头像图集，左侧头像配短血条，底部仅保留当前生命。

追加六系分工。允许在 src/slime/combat.ts 和 character.ts 传递命中来源，按邀战对手配置调整本体普攻、E、R、Q。各系生命上限、回复、接力、短血条与帮助同步。保留其他模式和幻形招式原伤害。测同一对手、换系延迟命中、反应与重试。

追加凝露岛自由探索头像切换，移除重复属性栏，检查键鼠、触屏和邀战往返。
