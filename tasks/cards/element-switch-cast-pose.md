---
agent: codex
files: tasks/cards/element-switch-cast-pose.md, tasks/reports/element-switch-cast-pose.md, docs/session/active.md, src/slime/combat.ts, src/slime/character.ts, src/slime/cast-pose.ts, src/slime/types.ts, src/slime/solver.ts, src/magic/runtime.ts, src/ui/guide-catalog.ts, src/home/people/duel.ts, content/gate-help.ts, docs/level-catalog.json, tests/element-combat-feedback.test.ts, scripts/qa-combat-feedback.py, qa/evidence/combat-feedback.json, qa/evidence/combat-cast-pose.jpg
checks: check,test,build,catalog:check
---
# 切属性连击与施法动作

切换成功后清除上一元素预输入的普攻。切换后按下的普攻以新元素第一段接出，已经出手的攻击按原元素结算。

为火、水、暗成功施放 E／R／Q 和凝露港长按施法增加软体动作。保持角色控制和施法落点，能量不足、冷却和取消沿用原流程。游戏里用正式输入验证切火转雷和三系动作，检查工作线程收到的姿态和实际生成的网格。在 F1 普攻说明中补上切换后的起手规则，沿用原通关流程。独立无头浏览器禁用指针锁，交付同机位动作截图。
