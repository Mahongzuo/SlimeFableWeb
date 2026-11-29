---
agent: codex
files: tasks/cards/home-fishing-shore.md, tasks/reports/home-fishing-shore.md, src/zones/{harbor,lake,fishing-spot}.ts, src/home/{voyage-controls,angling,angling-fish}.ts, scripts/qa-home-sign-fishing.py, qa/evidence/fishing-shore-*, docs/session/active.md
checks: check,test,build
---
# 柳岸钓台、听水石与鱼线

将柳岸木台移到浅滩与水巷的交界处，听水石移到镜湖实际水边。两处用深水默认落点，并检查玩家点选浅滩以及收线途中浮漂的净水深。柳岸钓台继续兼作史莱姆号启航与返港位置。

等鱼和搏鱼时根据实际移动方向转动鱼身，浮漂下沉和搏鱼时把鱼线接到鱼嘴。以正、斜侧及正常垂钓机位检查，在独立无头 Chrome 验证两处入口、浅水拒绝、提竿与收线。
