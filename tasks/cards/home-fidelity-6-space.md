---
agent: claude
files: tasks/cards/home-fidelity-6-space.md, public/models/architecture/*, public/ocean/cangque/*, src/home/model-pack.ts, src/home/islands/cangque/surfaces.ts, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 6：回收空间

## 目标
用户确认观感后，逐个下线已被生成几何替代的 GLB；清理源码无引用的沧阙闲置资源。每次删除前再确认一次引用。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- 用户书面确认；构建产物无 404；下载字节下降并记录。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。