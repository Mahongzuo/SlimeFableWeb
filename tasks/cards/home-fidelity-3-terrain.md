---
agent: claude
files: tasks/cards/home-fidelity-3-terrain.md, src/world/terrain-mesh.ts, src/home/render/terrain-splat.ts, src/home/procgen/*, tests/home-procgen.test.ts, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 3：地表分层

## 目标
地表在着色器里扩到六层（草、苔土、裸土、石板、沙、湿泥岩），多尺度噪声打破重复，加入坡度与流水遮罩和远处草丛明暗。网格高度和碰撞不变。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- `src/home/ninglu-collision.json` 无变化；贴地斜看机位无闪烁；远景草地有明暗。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。