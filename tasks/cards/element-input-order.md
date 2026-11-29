---
agent: codex
files: tasks/cards/element-input-order.md, src/slime/elements.ts, src/slime/character.ts, src/ui/slime-hud.ts, src/ui/game-ui.ts, src/ui/guide-catalog.ts, src/level/ability.ts, src/level/january-skirmish.ts, src/level/mode-world.ts, src/level/newyear-chapters.ts, src/level/landmark.ts, src/level/chronicle.ts, src/level/solstice.ts, src/zones/plaza-life.ts, src/templates/janweek-chapters.ts, src/templates/newyear-chapters.ts, content/chronicle-newyear.ts, content/levels/0815-1920.ts, content/levels/1112-1866.ts, content/levels/1112-1954.ts, docs/level-catalog.json, tests/element-vfx-distinct.test.ts, scripts/qa-battle-lock-live.py, scripts/qa-cangque-interactions.py, scripts/qa-cangque-moat-rescue.py, qa/evidence/cangque-moat-rescue-*, tasks/reports/cangque-moat-rescue.md, docs/session/active.md
checks: check,test,build
---
# 六属性显示与快捷键顺序

风、火、水、雷、物、暗对应键 1 至 6。默认风，保留内部编号及存档和关卡语义。同步游戏 HUD、键盘、触屏与明确出现属性按键的帮助。塔防架塔的数字操作仍对应塔位。

共鸣柱和冬至星环的动态键提示由 `src/level/chronicle.ts`、`src/level/solstice.ts` 生成。验收同步更新 `scripts/qa-battle-lock-live.py` 的火属性按键与 `scripts/qa-newyear-chapters.py` 的逐章属性输入。`docs/progress.md` 和 `tasks/reports/cangque-interactions.md` 中面向玩家的旧按键一并校正。
