---
agent: codex
files: tasks/cards/atlas-vegetation.md, tasks/reports/atlas-vegetation.md, docs/progress.md, docs/session/active.md, scripts/atlas-meadow.mjs, scripts/atlas-build.mjs, scripts/atlas-climate.mjs, src/world-atlas/climate/vegetation.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/ui/book.ts, src/magic/contracts.ts, src/magic/environment.ts, src/magic/runtime.ts, scripts/qa-atlas-vegetation.py, tests/atlas-vegetation.test.ts, qa/evidence/atlas-vegetation/**, qa/shots/atlas-vegetation/**
checks: check,test,build,i18n:check,catalog:check
---
# 五卷草木远近一致性及接触反馈

按用户确认方案，40 区共用稳定分档、凝露岛草簇和风场。走过短暂显现六属性，约两秒回弹，摊开加宽，落地扩散，离地停笔。普攻、长按和技能按实际作用反馈，保留原生态状态和水 Q。只改适配层和可选环境接口，保留其他场景、上游快照、角色、碰撞、存档及并行工作。

禁指针锁独立无头测试五卷，记录固定机位改前后、连续镜头、覆盖、性能（平均 +5%、P95 +10% 目标）、天气、移动画质、六系和中英 F1，说明未覆盖项，视觉由玩家验收。
