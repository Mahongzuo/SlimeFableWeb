---
agent: codex
files: tasks/cards/duck-hop-help.md, src/home/voyage-controls.ts, src/home/ocean-adventure.ts, src/home/duck-hop/**, src/ui/island-library.ts, src/game/game.ts, scripts/qa-duck-hop.py, qa/evidence/duck-hop/**, tasks/reports/duck-hop.md
checks: check,test,build,i18n:check,catalog:check
---
# 柳岸码头帮助补充
托鸭验收在码头停下，实测键盘 F1 被专用航海手册优先接管。按项目帮助同步规则让航海手册共用海岛生活的托鸭说明，并暴露只读帮助状态给 game.ts 暂停此段互动。保留航海操作与既有手册，不改航海规则。验收键盘、触屏、关闭继续和中英显示。
