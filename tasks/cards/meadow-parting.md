---
agent: codex
files: tasks/cards/meadow-parting.md, src/home/foliage/plant-sightline.ts, src/home/foliage/grass-ism.ts, src/home/garden-planting.ts, tests/meadow-parting.test.ts, scripts/qa-meadow-parting.py, qa/evidence/meadow-parting/*, tasks/reports/meadow-parting.md, docs/session/active.md
checks: check,test,build,i18n:check
---
# 近景花草向两侧拨开

修复玩家反馈的近看花草缩小又长出的问题。保留远景拨开的方向，固定植株根部，脚边接触与镜头距离解耦，遮挡视线的前景茎叶侧弯。覆盖共享的草叶、野花和凝露岛花丛。保留风、足迹、地表和魔法影响，不改镜头、角色、碰撞、关卡流程、F1 或存档。

独立无头浏览器预先禁用指针锁，对照同地点近远视角与贴墙视角，核对站定、移步和离开后的恢复，检查着色器并保留截图。完成四项工程检查。只处理植被交互。
