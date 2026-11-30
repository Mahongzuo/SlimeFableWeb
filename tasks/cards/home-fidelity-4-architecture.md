---
agent: claude
files: tasks/cards/home-fidelity-4-architecture.md, src/home/procgen/*, src/home/home-surface-maps.ts, src/home/architecture-surfaces.ts, src/home/generated-assets.ts, src/home/model-pack.ts, src/zones/kit.ts, tests/home-procgen.test.ts, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 4：构件与建筑表面

## 目标
表面贴图分辨率提到 256–512 px 并补法线细节；kit 构件（路牌、围栏）改用带倒角的生成几何；提供江南屋面瓦垄与倒角盒生成器。遵守规则 8，不叠放共面几何。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- 近景读得出木纹、瓦垄和灰缝；贴图内存增量记录在报告里；无深度冲突。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。