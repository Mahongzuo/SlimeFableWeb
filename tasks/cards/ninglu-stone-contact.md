---
agent: codex
files: tasks/cards/ninglu-stone-contact.md, tasks/reports/ninglu-stone-contact.md, src/home/stone-contact.ts, src/home/lantern-light.ts, src/home/quay-obstacles.ts, src/home/garden-planting.ts, src/home/jiangnan.ts, src/home/biome-preserves.ts, src/home/mill-landscape.ts, src/world/home-world.ts, src/world/terrain-mesh.ts, src/world/island-coast.ts, src/zones/harbor.ts, src/zones/forest.ts, src/zones/lake.ts, src/zones/park.ts, src/magic/environment.ts, tests/ninglu-stone-contact.test.ts, tests/small-magic.test.ts, qa/evidence/ninglu-stone-contact/*, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 凝露岛灯柱和石块漏碰撞排查

按玩家截图核查矮灯、路灯和凝露岛各区石块。按实际摆放和形状补支撑与侧面，保持窄路通行、低石可踩、碎石破坏还原、岸线更新。只修本岛相关物件，保留角色、玩法、水面和其他工作区修改。预禁指针锁，独立无头实测并留证，核对模型、碰撞、相邻通道和交互。
