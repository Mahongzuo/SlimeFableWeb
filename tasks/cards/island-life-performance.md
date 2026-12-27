---
agent: codex
files: tasks/cards/island-life-performance.md, src/world/map.ts, src/world/expansion.ts, src/game/island-plans.ts, tests/island-*.test.ts, scripts/qa-island-life*.py, qa/evidence/island-life/**, .cache/island-life/**, tasks/reports/island-life.md
checks: check,test,build,i18n:check,catalog:check
---
# 冷启动追查及蓝图回归
以首轮基准和 CPU 采样结果为据，消除高度函数的冗余工作。保持场景、碰撞、求解器、坐标及渲染完全一致，对照高密度采样。对住宅蓝图的家具冲突和类型错误作拒绝测试。其余遵循总卡。
