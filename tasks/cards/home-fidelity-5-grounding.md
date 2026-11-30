---
agent: claude
files: tasks/cards/home-fidelity-5-grounding.md, src/home/procgen/*, src/world/terrain-mesh.ts, src/home/foliage/grass-ism.ts, src/home/garden-stage.ts, scripts/qa-home-fidelity.py, tests/home-procgen.test.ts, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 5：接地暗部

## 目标
从正上方把场景画进一张深度图，高出地面一米以上的物体给周围地面和草叶投下柔和暗部（天空可见度图）。只影响颜色。核对清透原版与水彩绘本。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- 树下和墙脚有柔和暗部；两种画风都不变差；帧时间在预算内。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。