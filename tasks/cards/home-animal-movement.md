---
agent: codex
files: tasks/cards/home-animal-movement.md,src/home/animal-navigation.ts,src/home/ranch-runtime.ts,src/home/builder.ts,src/game/game.ts,src/home/ocean-adventure.ts,src/home/ecology/runtime.ts,src/home/ecology/models.ts,src/home/ecology/obstacles.ts,tests/animal-navigation.test.ts,scripts/qa-home-animal-movement.py,scripts/qa-home-companions.py,qa/evidence/home-animal-movement.jpg,docs/session/active.md
checks: check,test,build
---
# 修复家园动物在障碍旁抽动

让跟随宠物、栖息地访客和群岛动物在碰到障碍或走不到目标时稳定停步，留出身体间距，再尝试绕行。沿用家园树木、建筑、摊位和可编辑摆件的碰撞数据。`src/game/game.ts` 仅授权向家园动物提供现有碰撞数据的只读入口。

用凝露小厨、朝向受阻、狭角、目标贴近和撤除挡路物验证移动、朝向与动画。保留室内、登船和水边的行为。只改变家园生态表现，无每日关卡起手、按键或通关帮助变更。

验收需通过 `npm run check`、`npm test` 和 `npm run build`，并在独立无头浏览器里记录动作与凝露小厨截图。
