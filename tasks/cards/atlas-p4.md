---
agent: codex
files: tasks/cards/atlas-p*.md, tasks/reports/atlas*.md, docs/world-atlas/*, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/world-atlas/**, src/game/game.ts, src/game/save*.ts, src/slime/character.ts, src/slime/render.ts, src/slime/sim.worker.ts, src/home/garden-stage.ts, src/home/people/map.ts, src/home/forms/*, src/home/builder.ts, src/home/build-catalog.ts, src/zones/farm-registry.ts, public/atlas-art/*, src/ui/*, src/life/*, src/meadow/*, scripts/*atlas*, tests/atlas*.test.ts, qa/evidence/world-atlas/**, vite.config.ts, package.json, package-lock.json, public/licenses/world-slices*
checks: check,test,build,i18n:check,catalog:check
---
# P4 主岛玩法与分区存档
按 docs/world-atlas/features.md 对照主岛。验证地块、地基恢复、农田、果园、幻形、伙伴、水域与交互。检查旧档、分区隔离、重进和导入导出。

结果汇总见 `tasks/reports/atlas-world.md`。

按世界地图册计划实施。可改文件仅限上列，共用主循环和角色修改仅用于场景适配。保留主岛、星旅、旧档和已有修改。原项目只读。独立无头禁用指针锁，记录实测、截图和未覆盖项，视觉与手感由玩家确认。
