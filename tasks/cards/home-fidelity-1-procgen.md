---
agent: claude
files: tasks/cards/home-fidelity-1-procgen.md, src/home/procgen/*, tests/home-procgen.test.ts, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 1：程序化生成套件

## 目标
把 atlantis 的 MB 网格构造器与随机数、噪声移植为 TypeScript，输出 BufferGeometry（法线 Int8、颜色 Uint8）。提供 Worker 入口与同步回退。同种子两次生成的哈希一致。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- 确定性测试通过；法线为单位长度；Worker 与同步结果一致。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。