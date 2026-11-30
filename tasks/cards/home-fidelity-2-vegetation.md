---
agent: claude
files: tasks/cards/home-fidelity-2-vegetation.md, src/home/procgen/*, src/home/foliage/tree-ism.ts, src/home/foliage/foliage-atlas.ts, src/home/generated-assets.ts, src/home/model-pack.ts, src/home/garden-stage.ts, src/zones/kit.ts, src/zones/forest.ts, tests/home-procgen.test.ts, tests/home-ocean-pipeline.test.ts, tests/meadow-upgrade-and-night.test.ts, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 2：骨架树与补充植被

## 目标
用带主干、分枝、细枝和枝端叶簇的骨架树替换团块树冠。树位、树干碰撞名（tree-trunks、tree-foliage）和风动保持。树冠核心仍覆盖树干顶端。按画质档选精度。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- `tests/home-waterside.test.ts` 的树干嵌入测试通过；八机位里看得见枝干；主通道绘制调用不高于基线。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。