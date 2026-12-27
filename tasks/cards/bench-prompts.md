---
agent: codex
files: tasks/cards/bench-prompts.md,src/zones/park-outings.ts,src/zones/lake.ts,src/ui/guide-catalog.ts,src/i18n/phrase-long.ts,src/i18n/phrase-signs.ts,tests/park-outings.test.ts,scripts/qa-park-outings.py,qa/evidence/park-outings/*,docs/session/active.md,docs/progress.md,docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 风车公园和镜湖长椅

按用户反馈取消长椅靠近与离座的交互卡和自动跳跃。保留原模型、碰撞和自由跳跃，其他设施照常互动。同步中英文家园帮助与回归。独立无头浏览器禁用指针锁，检查靠近、跳上、走开和相邻设施，保留正常界面截图。
