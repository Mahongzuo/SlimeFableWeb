---
agent: claude
files: tasks/cards/home-fidelity-0-baseline.md, docs/home-art-bible.md, docs/art/zone-style.md, scripts/qa-home-fidelity.py, tasks/cards/home-fidelity-*.md, qa/evidence/home-fidelity-base*.{json,jpg}, docs/session/active.md, docs/progress.md, tasks/reports/home-fidelity.md, qa/evidence/home-fidelity-*
checks: check,test,build
---
# 凝露港画质提升 0：美术圣经与基线

## 目标
写美术圣经，修订区域美术规范，新增无头审片脚本，采集八机位基线（画面、帧时间、绘制调用、三角形、下载字节）。

美术标准见 [凝露港美术圣经](../../docs/home-art-bible.md)。

## 不许做
- 不改 `src/slime/` 和 `src/game/game.ts`。
- 不改树位、建筑位置、地形高度和碰撞。
- 不新增下载资源。
- 测试不接管桌面鼠标、键盘或指针锁。

## 关卡帮助
玩法、入口和按键无改动，F1 帮助不需更新。

## 验收
- `python scripts/qa-home-fidelity.py base` 无页面错误；基线 JSON 与拼图入库。
- `npm run check`、`npm test`、`npm run build` 通过。
- `python scripts/qa-home-fidelity.py <标签> --compare base` 输出同机位对比到 `qa/evidence/`。
- 视觉验收归用户。