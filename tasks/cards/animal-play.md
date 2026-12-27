---
agent: codex
files: tasks/cards/animal-play.md, tasks/reports/animal-play.md, src/home/animal-play/**, src/game/game.ts, src/home/builder.ts, src/home/ranch-runtime.ts, src/slime/types.ts, src/slime/character.ts, src/slime/body-motion.ts, src/magic/environment.ts, src/ui/island-library.ts, src/i18n/phrase-island-library.ts, tests/animal-play.test.ts, scripts/qa-animal-play.py, qa/evidence/animal-play/**, docs/session/active.md, docs/progress.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛动物奇遇 A、C、D、G
用户选定猫偷分身、萤火光绘、水獭冰道、温泉来客。常规操作触发，不新增弹窗及循环邀请，静止保留构图，F3 可拍照。授权 game.ts 接入与热泉原提示收尾，角色三文件仅传递已落地分身与猫爪的牵引、冰道状态，保留普通回收及原物理；魔法环境仅在活动期间保留实际走过的镜湖冰，不阻止主动融化。建造仅接已有温泉。帮助中英同步。独立禁指针锁无头验证输入、换景、合影、主动退出、重复操作和帮助。
