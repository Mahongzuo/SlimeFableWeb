---
agent: codex
files: tasks/cards/sports-contact.md, tasks/reports/sports-contact.md, src/home/sports-park.ts, src/home/sports-contact.ts, src/home/sports-mural.ts, public/models/sports/fast-break.svg, tests/sports-contact.test.ts, scripts/qa-sports-contact.py, qa/evidence/sports-contact/*, docs/session/active.md, src/slime/types.ts, src/slime/world.ts, src/slime/character.ts
checks: check,test,build,i18n:check,catalog:check
---
# 东岸运动公园设施与球场画墙

对照玩家三张截图及五处场地的 GLB 核查自由探索碰撞。补伞面、屋脊、看台等缺口，保留棚下空间、座面、球网净空和移址存档。篮球场正面清除旧装饰和被替换的面，使用单层原创无字海岛篮球插画。独立无头禁指针锁，核对实际网格、角色落点、下穿、入口、斜视和远景。比赛、每日关卡、地面和存档格式不变。

## 棚下起跳的专项修复

首轮 home-dZUjA-my.js 从长椅起跳，普通二段跳穿顶，网球伞下横移 1.026 米，羽毛球棚下横移 0.977 米。停查原因是普通形态上升时没有顶面检测，下一帧胶囊按墙侧推出。仅靠场景盒无法解决。明确授权 src/slime/types.ts 在 Box 增加可选顶碰标记、src/slime/world.ts 对标记盒按胶囊半径返回向上余量、src/slime/character.ts 仅在返回余量时截停上升速度。只给球场架空设施启用。保持其他场景、求解器、跳跃参数和 game.ts 不变。补普通二段跳、风系升空及无标记原行为回归。
