---
agent: codex
files: tasks/cards/atlas-p*.md, tasks/reports/atlas*.md, docs/world-atlas/*, docs/progress.md, docs/session/active.md, docs/level-catalog.json, src/world-atlas/**, src/game/game.ts, src/game/save*.ts, src/slime/character.ts, src/slime/render.ts, src/slime/sim.worker.ts, src/home/garden-stage.ts, src/home/people/map.ts, src/home/forms/*, src/home/builder.ts, src/ui/*, src/life/*, src/meadow/*, scripts/*atlas*, tests/atlas*.test.ts, qa/evidence/world-atlas/**, vite.config.ts, package.json, package-lock.json, public/licenses/world-slices*
checks: check,test,build,i18n:check,catalog:check
---
# P5 回归与交付
执行项目四项检查与目录检查，运行五卷落点和原景对照脚本。记录帧间隔、加载与堆内存，附本地证据路径，逐项注明未验收内容。

结果汇总见 `tasks/reports/atlas-world.md`。

按世界地图册计划实施。可改文件仅限上列，共用主循环和角色修改仅用于场景适配。保留主岛、星旅、旧档和已有修改。原项目只读。独立无头禁用指针锁，记录实测、截图和未覆盖项，视觉与手感由玩家确认。
