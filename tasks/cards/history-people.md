---
agent: codex
files: tasks/cards/history-people.md, tasks/cards/history-facts.md, content/people/**, src/home/people/**, src/life/people.ts, src/life/state.ts, src/life/sports.ts, src/home/sports-session.ts, src/zones/park.ts, src/home/angling.ts, src/home/ocean-adventure.ts, src/game/game.ts, src/home/garden-stage.ts, src/ui/life-ui.ts, src/ui/guide-catalog.ts, tests/history-*.test.ts, scripts/qa-history-*, qa/evidence/history-*, tasks/reports/history-people.md, docs/progress.md, docs/session/active.md
checks: check,test,build
---
# 历史人物与四岛寻访

按本次确认方案分四项工作。仅授权 game.ts 接入历史人物、导航、活动与训练场。保留当前工作区其他任务的改动。主角复用原 SlimeCharacter。

- 人物卡与模型由内容 Agent 负责。六位样板李清照、张衡、玄奘、希尔德加德、爱因斯坦、弗里达·卡洛；补齐每岛八位。逐卡记录可核查来源和与其对应的事迹、作品，以可核实内容为准，台词明确是编写的介绍。
- 地图与路线独立制作。覆盖主岛、沧阙、亚特兰蒂斯、四津及航海，标记与互动入口共享位置，桥面台阶分层，支持点选、追踪与取消。
- 练习场独立制作。真实玩家技能触发命中，NPC 使用固定元素；胜局一次结算八贝壳，回到原址。
- 主集成负责存档、日程、图鉴、跟随、运动、秋千、钓鱼、操作帮助、小规模/大规模回归及生产构建验证。技术验收和用户视觉验收分开记录。
