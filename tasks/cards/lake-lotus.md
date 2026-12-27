---
agent: codex
files: src/ui/ui.css,src/ui/game-ui.ts,src/game/game.ts,src/zones/forest.ts,src/home/forage-art.ts,src/home/secret-art.ts,src/zones/lake.ts,src/home/lotus-art.ts,src/home/island-secrets.ts,src/magic/environment.ts,src/magic/runtime.ts,src/magic/ice-sheet.ts,src/ui/guide-catalog.ts,src/i18n/phrase-long.ts,tests/lake-lotus.test.ts,scripts/qa-lake-lotus.py,qa/evidence/lake-lotus/*,docs/session/active.md,docs/progress.md,docs/level-catalog.json,tasks/reports/lake-lotus.md
checks: check,test,build,i18n:check,catalog:check
---
# 镜湖荷叶、冰路与莲匣

按两张实机截图重制踏叶、莲露、同湖装饰荷花、冰雾莲匣与冰面。固定踏叶支撑，留轻微受力表现。镜湖内长按水系从脚下连冰至施法落点，保留融化、回拨和其他水域限制。火系可用 F 或点提示开匣，保留火击、存档及奖励。同步中英文提示与家园 F1。不得改角色、主循环和史实内容。
独立无头浏览器禁指针锁，实测冰路、踏叶及提示稳定、奖励与双语帮助，检查常规、低视角和远景。截图、技术记录与检查点交付，画面手感由玩家确认。

追加用户截图中的松子堆及同类占位模型。改造松果林全部六处山珍、重复的松果和落叶堆、同套秘境的通用图形，保留数量、刷新、显隐、互动和玩法。近看核对落点和遮挡，验证采集与库存。

新档实测引导卡挡住提示，明确授权 src/game/game.ts 只改上述镜湖、林地和秘境交互提示的避让定位。

竖屏实测 F1 被引导条拦截，补充帮助显示时的避让和提示箭头方向。修复石臼沉水和双泉碑压田埂，保留存档键。
