---
agent: codex
files: tasks/cards/cangque-interactions.md, src/home/islands/cangque/island.ts, src/home/islands/cangque/surfaces.ts, src/home/islands/cangque/source/meshes.js, src/home/islands/cangque/source/world.js, src/home/islands/cangque/placement.json, public/ocean/cangque/**, src/magic/contracts.ts, src/magic/environment.ts, src/magic/environment-surfaces.ts, src/home/foliage/grass-ism.ts, src/game/game.ts, scripts/qa-cangque-interactions.py, qa/evidence/cangque-interactions-*, tasks/reports/cangque-interactions.md, docs/session/active.md
checks: check,test,build
---
# 沧阙岛植被、栏杆与护城河交互

接入草地、树和灌木的火、霜、复绿与环境回拨。由栏杆模型同步登记柱身和横栏碰撞，保留台阶通行。护城河使用本地水面浮力、水花与尾波。

在独立无头浏览器禁用指针锁，检查正常法术输入与效果、植被远近切换、栏柱碰撞及台阶净空、桥面和水道。保存实景及技术验收报告。
