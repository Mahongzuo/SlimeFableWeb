---
agent: codex
files: tasks/cards/meadow.md, tasks/reports/meadow.md, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/meadow/*, src/life/*, src/home/*, src/home/forms/*, src/home/studio/*, src/zones/*, src/star/*, src/world/linqi/prop-structures.ts, src/game/game.ts, src/game/save-codec.ts, src/game/save.ts, src/ui/*, scripts/meadow*, scripts/qa-meadow*, art/meadow/*, public/models/meadow/*, tests/meadow*.test.ts, qa/evidence/meadow*
checks: check,test,build,catalog:check
---
# 凝露田园第一阶段
按用户方案完成玉米、卷心菜、番茄、鸡舍、小厨两地样板及隔离展示、截图、录像与性能记录。允许主循环接入和保存恢复，不改流体求解器。保留星旅在途改动。只在独立无头浏览器验收，禁用指针锁。样板交付后由玩家确认，暂停批量扩展。

补充范围：实体建筑回归要求统一登记旋转分件碰撞，因此增加 prop-structures.ts，登记鸡舍与厨房实际尺寸。
