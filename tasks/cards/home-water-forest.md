---
agent: codex
files: tasks/cards/home-water-forest.md, src/world/map.ts, src/slime/world.ts, src/slime/character.ts, src/slime/types.ts, src/slime/cling.ts, src/game/game.ts, src/zones/lake.ts, src/zones/lake-pavilion.ts, src/zones/forest.ts, src/zones/park.ts, src/home/sports-park.ts, src/ui/guide-catalog.ts, src/i18n/phrase-long.ts, src/invasion/director.ts, src/home/forms/combat.ts, src/home/forms/island.ts, tests/home-water-forest.test.ts, scripts/qa-home-water-forest.py, qa/evidence/home-water-forest/**, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛岸边入侵、镜湖亭基和松果林分界

追加用户的家园梯子需求。授权 src/slime/types.ts、world.ts、cling.ts、character.ts 与 src/game/game.ts 复用贴壁输入和攀爬状态，为树屋、滑梯和泳池木梯/扶梯登记连续梯面，验收上梯、停留、下梯、跳离、登台和中英文帮助。保留船梯原登船逻辑。

按用户截图修复游泳切换让入侵队伍消失或重置、镜湖北岸悬空亭基和台阶、红亭西侧林缘穿地。授权 src/slime/world.ts 仅为原生地面网格匹配三角形采样，src/slime/character.ts 与 src/game/game.ts 仅为家园实地防穿地和本地坠落恢复。保留深潜、魔法地坑、关卡、邀战和存档规则。

独立无头临时档禁用指针锁，往返水岸、确认同一阵容和血量，沿分界线扫测跑跳与斜穿，检查实地支撑。多角度检查亭基和坡面，以射线或顶点核对接缝与台阶碰撞。只读核对用户授权的暂停画面。
