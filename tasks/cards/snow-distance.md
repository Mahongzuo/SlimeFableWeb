---
agent: codex
files: tasks/cards/snow-distance.md, tasks/reports/snow-distance.md, src/world/snow/coverage.ts, src/world/snow/surface.ts, src/world/snow/runtime.ts, src/world/snow/receivers.ts, src/home/climate-material.ts, src/world/terrain-mesh.ts, src/home/foliage/grass-ism.ts, src/home/sports-park.ts, tests/snow-distance.test.ts, scripts/qa-snow-distance.py, qa/evidence/snow-distance/**, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛雪天远近分界

按风车公园向运动场俯瞰的反馈，消除随角色移动的积雪边界。远处沿用地表材质承雪，保留近景压痕、雪深和四档预算。核对积雪、融雪、晴天与不同距离的草地和坡路。保留水域、道具、存档、操作和帮助，不增加全岛碰撞采样或共面网格。

复测发现角色靠近运动场时，场地下的积雪穿过抬高的地板。按原生场地碰撞盒屏蔽下层积雪，仅在场面材质保留薄雪和标线。

用独立无头浏览器禁用指针锁，在相同镜头移动角色、切换画质，留俯瞰、贴地、游玩截图，复核横竖屏帮助和项目检查。
