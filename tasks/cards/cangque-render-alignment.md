---
agent: codex
files: tasks/cards/cangque-render-alignment.md, src/home/islands/cangque/**, public/ocean/cangque/**, src/home/render/pipeline.ts, src/home/render/postprocess.ts, src/home/render/atmosphere.ts, src/game/game.ts, scripts/qa-cangque-render-alignment.py, scripts/qa-cangque-textures.py, tests/cangque-render-alignment.test.ts, qa/evidence/cangque-alignment-*, tasks/reports/cangque-render-alignment.md, docs/session/active.md, docs/progress.md
checks: check,test,build
---
# 沧阙岛原作渲染对齐

按用户 2026-11-29 反馈，对照 `C:/Users/admin/Desktop/PLayGround/DemoScenes/Gamedemo/cangque-island/source/src/` 的地形材质、树冠、四层阴影与空气透视，修复山体斑点、远距阴影缺失及靠近跳变。原项目只读。

授权 `src/game/game.ts` 中太阳跟随的重复覆盖修复；不改角色、碰撞、六属性、建筑布局或玩法。共享渲染改动需保持家园昼夜与水面兼容。保留当前工作区已有改动。

原作与当前天空 LUT 的太阳辐照和 Mie 系数不同，`atmosphere.ts` 增加区域混合以复原原作参数，避免仅移植雾公式产生过蓝空气透视。

验证：原作与移植场景同机位截图；角色移动时跨越原阴影边界的连续帧；正午、傍晚、夜晚和返港；低中高画质；无着色器错误。检查阴影始终存在、交接平滑，山体两角度无共面闪烁。全量 check/test/build，截图和报告交用户确认观感。
