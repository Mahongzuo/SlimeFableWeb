---
agent: codex
files: tasks/cards/atlas-p6-camera.md, tasks/reports/atlas-camera.md, docs/world-atlas/verification.md, docs/session/active.md, docs/progress.md, src/world-atlas/travel/atlas.ts, src/world-atlas/rendering/stage.ts, src/slime/character.ts, scripts/qa-atlas-camera.py, tests/atlas-camera.test.ts, qa/evidence/world-atlas/camera/**
checks: check,test,build,i18n:check,catalog:check
---
# 五卷传送镜头回归
修复共用主锚镜头累加与失焦后无法操作的问题。角色侧允许地图册的接地镜头初始化，以及修复共用鼠标拖动。实测 Chrome 在中键按下后只发 pointermove，需区分自由拖动与锁定事件，避免重复转向。独立无头禁用指针锁，检查北京、上海和其他分卷的无输入漂移、暂停、恢复、转向、移动和回港。保留现有修改。
