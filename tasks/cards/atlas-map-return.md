---
agent: codex
files: tasks/cards/atlas-map-return.md, tasks/reports/atlas-map-return.md, docs/session/active.md, docs/world-atlas/README.md, src/world-atlas/travel/atlas.ts, src/world-atlas/ui/book.ts, src/world-atlas/ui/atlas.css, scripts/qa-atlas-map-return.py, qa/evidence/world-atlas/map-return/**
checks: check,test,build,i18n:check,catalog:check
---
# 世界地图册返回群岛和星球

复现凝露岛按 M 进入世界地图册，以及传送到五卷地区后打开地图册的两条路径。浏览时能返回群岛地图，实地探索时提供清楚的群岛与星球入口。沿用现有回港清理和群岛地图流程，退出当地地图仍可继续探索。验收走真实按钮和键盘，覆盖横竖屏、中英文、岛屿标签、星球地图、F1 和落地后切换。保留截图和结果。
