---
agent: codex
files: tasks/cards/atlas-pedestrians.md, tasks/reports/atlas-pedestrians.md, scripts/atlas-build.mjs, scripts/qa-atlas-pedestrians.py, src/world-atlas/collision/pedestrians.ts, src/world-atlas/collision/traffic.ts, src/world-atlas/gameplay/residents.ts, src/home/people/model.ts, qa/evidence/world-atlas/pedestrians/**, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 五卷地图 NPC 接地与待机

复现现有行人和台阶、建筑的交叠。给五卷共用的原景行人接入局部地面、踏面和障碍检查。遇到不可通行段停步或折返。行人画面与已有玩家碰撞使用同一姿态。为站立人物添加错峰的待机、观察和手势，并保留坐姿及其他专门动作。

原景快照只读。在地图适配层和构建注入层实现。玩家角色、玩法操作、存档和帮助文案沿用，复核五卷共用 F1 的入口。

独立无头浏览器覆盖五卷，复查原场景中的台阶、停驻动作和障碍路线，保存截图和数值。运行全量检查。
