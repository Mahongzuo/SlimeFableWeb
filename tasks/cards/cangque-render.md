---
agent: codex
files: tasks/cards/cangque-render.md, src/home/islands/cangque/**, public/ocean/cangque/**, src/home/render/pipeline.ts, src/home/render/postprocess.ts, src/home/render/filmic.ts, src/home/render/water-surface.ts, src/home/voyage-islands.ts, src/home/ocean-adventure.ts, src/home/build-catalog.ts, src/game/game.ts, src/ui/game-ui.ts, scripts/qa-cangque*, tests/night-ocean-camera-fixes.test.ts, qa/evidence/cangque-*, docs/progress.md, docs/session/active.md, tasks/reports/cangque-render.md, tasks/reports/cangque-island.md
checks: check,test,build
---
# 沧阙岛材质、凝露港夜色与直达门
使用原作纹理、建筑材质参数和环境阴影恢复宫城近景与山体层次，保留现有地被；复用内陆水渲染。修正主岛夜间照明和曝光。广场增设往返南港的传送门。对照同机位、分档性能和真实往返。按试玩反馈提亮午夜道路暗部，将家园时间输入改为时、分下拉并验证存档。
