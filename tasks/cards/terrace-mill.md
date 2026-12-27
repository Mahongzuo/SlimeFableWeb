---
agent: codex
files: tasks/cards/terrace-mill.md, src/home/{garden-regions,terrace-mill,mill-landscape,builder}.ts, src/home/terrace-mill.css, src/life/{state,artisan,terrace-mill}.ts, src/game/game.ts, src/magic/environment.ts, src/audio/effects.ts, src/ui/guide-catalog.ts, src/i18n/phrase-long.ts, scripts/qa-{hanlu-surfaces,terrace-mill}.py, tests/{hanlu-surfaces,terrace-mill}.test.ts, qa/evidence/terrace-mill/*, docs/{progress,session/active,level-catalog.json}
checks: check,test,build,i18n:check,catalog:check
---
# 梯田溪涧水磨坊
在已有磨坊和水轮上接入山泉、蓄水池、木槽、闸门、溪桥、入海瀑布和生态声光。只对这台水轮以水力驱动，雨、水、霜、火和关闸改变水流与转速。F 或点按操作，复用三份农产品配方和现有背包，支持进度保存和领取。保留树木、旧档和自建房。授权 game.ts 仅接入场景、碰撞、操作锁及磨坊更新，保留角色与其他并行改动。
双语提示、面板和 F1。独立无头禁指针锁，实测轮叶受水位置、桥面通行、启停、元素、进度、横竖屏帮助、近地与远景和存读档。更新旧的旱地回归。
