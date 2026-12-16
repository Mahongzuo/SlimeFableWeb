---
agent: codex
files: tasks/cards/mobile-performance.md, src/game/mobile.ts, src/game/graphics.ts, src/game/game.ts, src/slime/*.ts, src/magic/*.ts, src/star/body.ts, src/star/art.ts, src/star/travel.ts, src/star/optics.ts, src/level/*.ts, src/themes/*defense.ts, src/home/garden-stage.ts, src/world/island-coast.ts, src/home/garden-planting.ts, src/zones/park.ts, src/home/builder.ts, src/home/model-pack.ts, src/home/simpond-assets.ts, src/home/ecology/*.ts, src/world/weather/precipitation.ts, src/workshops/field.ts, src/home/render/*.ts, src/home/people/*.ts, src/home/foliage/*.ts, src/home/weather/*.ts, src/home/*weather*.ts, src/home/*rain*.ts, src/home/*animal*.ts, src/home/*stream*.ts, src/home/islands/*/*.ts, src/world-atlas/rendering/*.ts, src/world-atlas/travel/atlas.ts, scripts/atlas-build.mjs, scripts/qa-mobile-performance.py, tests/mobile-performance.test.ts, qa/evidence/mobile-performance/*, tasks/reports/mobile-performance.md, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 手机端固定模型与每秒 30 帧优化
按用户确认的移动端方案，授权修改上述角色、求解器、游戏循环和渲染管线。手机和平板统一沿用 SlimeCharacter 控制与分身判定，原版流体验收仅对电脑端适用。星球同步切换。实测草、海岸小石与香蒲、花丛和公园装饰绘制量高，允许仅精简手机装饰细分。星球光源由 art.ts 独立创建，授权手机阴影规格调整。保留玩法、双语、存档及并行改动。
1. 测当前生产包。关闭流体并验证动作、分身和触地。2. 降低手机湿痕、反射、阴影、描边、远景与粒子成本。3. 按实时间隔调节画质和流式加载，比较同路线数据。
独立无头浏览器禁用指针锁，记录横竖屏、帮助、移动转向、场景切换及战斗画面到 qa/evidence/mobile-performance。关注目标 28–30 FPS、P95 ≤40 ms，15 分钟稳定性与发热由实体手机复核，电脑模拟结果单列。执行上述检查，报告记录未覆盖项与试玩入口。
