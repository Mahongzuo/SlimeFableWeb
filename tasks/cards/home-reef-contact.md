---
agent: codex
files: tasks/cards/home-reef-contact.md,src/world/island-coast.ts,src/world/home-world.ts,src/home/reef-garden.ts,src/home/voyage-islands.ts,src/home/ocean-adventure.ts,src/game/game.ts,src/slime/types.ts,src/slime/world.ts,tests/fishing-ground.test.ts,scripts/qa-home-reef-contact.py,qa/evidence/home-reef-contact-*,docs/session/active.md
checks: check,test,build
---
# 让近岸和外海礁石贴底并可碰撞

核对近岸海床的非均匀网格取高、海底散景和外海岛屿礁石。石头以实景海床为支撑，碰撞随实际模型生成、扩建和远洋分块更新。`src/game/game.ts` 仅接入海岸和海底碰撞数据的同步，角色世界计算仅允许对指定礁石关闭自动迈步。验收包括扩建前后、潜水横向接触、海床射线、流式回收和两种角度的实景。
