---
agent: codex
files: tasks/cards/ninglu-neighbors.md,src/home/neighbors/*,src/game/game.ts,src/zones/park-outings.ts,src/zones/forest.ts,src/ui/guide-catalog.ts,src/i18n/phrase-signs.ts,tests/ninglu-neighbors.test.ts,scripts/qa-ninglu-neighbors.py,qa/evidence/ninglu-neighbors/*,tasks/reports/ninglu-neighbors.md,docs/progress.md,docs/session/active.md,docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛的居民与日常互动
用户追加要求优先。六扇门、史书台、出生通路及整个凝露港广场清空。新增街坊与游客散布于其他区域，日程、候选点及避让逐步限制。验收覆盖主岛回港和天气切换。
依照已验收的 [方案](https://chatgpt.com/space/page_56deb4a498888191a94ef68b1f6da669) 完成主岛五区 24 位精制街坊、6 组游客、个人造型道具与工作动作、日程天气、往来和聚会、玩家参与及重逢记忆。保留其他系统和原有结算。
允许在 src/game/game.ts 接入独立居民场景的生命周期、游戏交互、时间天气与存档回调。只读复用碰撞体，禁止修改 src/slime/。原放飞、试吃和水车在已有事件处通知居民。F1 家园双语与触屏一起交付。
先看基线和三位样角，再验证五区、重逢、移动、动作、同屏成本和中英横竖屏帮助。独立无头浏览器禁用指针锁，保留截图、短片与技术记录。视觉与手感归用户。
