---
agent: codex
files: tasks/cards/home-sports-verge.md, src/home/sports-trails.ts, src/home/sports-landscape.ts, src/home/sports-park.ts, src/home/preserve-trails.ts, src/home/foliage/grass-ism.ts, src/world/expansion.ts, src/world/island-coast.ts, src/home/render/fft-ocean.ts, src/home/render/water-surface.ts, src/home/garden-stage.ts, src/home/sea-fx.ts, src/slime/wet-film.ts, tests/home-sports.test.ts, scripts/qa-home-sports-verge.py, scripts/qa-home-pool-trail.py, qa/evidence/home-sports-verge-*, tasks/reports/home-sports.md, docs/session/active.md
checks: check,test,build
---
# 东岸运动公园交界处

对照玩家的沿岸与面向球场两张实景，连起风车公园、跨水堤和场馆入口。步道画入草地同一个材质，铺设草花、树丛和有通行缺口的木栏。覆盖紧邻老岛与因旧用地而东移的两种园址。检查接缝高度、栅栏碰撞、球场净空，以及远近和斜视机位。

玩家补充泳池白砖的行走拖痕问题，验收包括真实接触、贴花纹理及最终画面的对照；允许增补 scripts/qa-home-pool-trail.py 和 qa/evidence/home-sports-verge-pool-*。若问题位于角色共享贴花，明确允许修正 src/slime/wet-film.ts 中的贴花渲染。

玩家补充堤旁水湾的入水和游动反馈。可改 src/world/island-coast.ts、src/home/render/fft-ocean.ts、src/home/render/water-surface.ts、src/home/garden-stage.ts、src/home/sea-fx.ts、tests/home-sports.test.ts、scripts/qa-home-sports-verge.py 和相关实景，验证狭水湾覆盖、游动波纹和回岸。
