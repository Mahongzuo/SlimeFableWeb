---
agent: codex
files: tasks/cards/park-steps.md, tasks/reports/park-steps.md, src/home/garden-regions.ts, src/zones/park.ts, src/zones/types.ts, src/game/game.ts, src/journey/activity.ts, src/ui/guide-catalog.ts, src/i18n/phrase-more.ts, src/home/forms/island.ts, src/home/forms/visual.ts, src/home/forms/standing-turn.ts, tests/park-steps.test.ts, scripts/qa-park-steps.py, qa/evidence/park-steps/*, docs/session/active.md, docs/progress.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛风车步道、地面八环与邀战前转身

移除风车台阶旁预设茶馆及其碰撞。八环保留计时、日常和旧成绩，让普通移动即可完成，蘑菇可自由弹跳。同步旅程和中英 F1。湫比、糯糯、妮儿在场景待机时分步转向，避免脚底滑转和贴身来回抖动。保留挑战、玩家和分身动作。

在独立无头会话禁用指针锁，用临时档验证步行穿环、帮助开关、风车多机位和三副骨架。画面手感交玩家确认。

验收补充。打开攻略时区域更新仍然执行，计时会超时重置。为满足读帮助后返回原进度，明确授权仅在 src/game/game.ts 的 makePlayer 及 src/zones/types.ts 的 PlayerHandle 透传暂停状态，供跑圈计时使用。
