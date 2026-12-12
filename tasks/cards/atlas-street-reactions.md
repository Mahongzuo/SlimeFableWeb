---
agent: codex
files: tasks/cards/atlas-street-reactions.md, tasks/reports/atlas-street-reactions.md, docs/session/active.md, docs/progress.md, docs/level-catalog.json, src/world-atlas/collision/**, src/world-atlas/models/library.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/china/street.ts, src/world-atlas/ui/book.ts, src/world-atlas/ui/atlas.css, src/magic/runtime.ts, src/game/game.ts, tests/atlas-street-reactions.test.ts, scripts/qa-street-reactions*, qa/evidence/atlas-street-reactions/**
checks: check,test,build,i18n:check,catalog:check
---
# 五卷街头反应
用户要求史莱姆与人车碰撞、攻击与技能惊跑行人、摧毁车辆并出现爆炸。扩展普通街头碰撞到全部五卷，校准活动人物和访客。可破坏道路交通，乘用与任务交通保留。只为转发已有命中事件授权 game.ts。模型和碰撞同步，自动恢复，不写存档，不改史料、角色与源快照。双语 F1，实景测试命中、跑开、特效、消失和恢复，独立无头禁用指针锁。

实测发现触屏轻点无法触发原生蓄力模式下的普攻，Q 的环境魔法也不发普通技能命中事件。为完成同一项攻击交互，增补地图 CSS 的触屏操作区与 MagicRuntime 中仅在地图加载期间存在的命中通知。保持凝露港、其他玩法和原版角色逻辑不变。
