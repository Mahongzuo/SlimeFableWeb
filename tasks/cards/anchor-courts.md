---
agent: codex
files: tasks/cards/anchor-courts.md, scripts/atlas-build.mjs, tasks/reports/anchor-courts.md, docs/session/active.md, docs/progress.md, src/home/anchor-field.ts, src/home/anchors.ts, src/home/anchors.placed.json, src/home/anchor-clearance.ts, scripts/probe-island-anchors.ts, src/world-atlas/anchors/courts.ts, src/world-atlas/anchors/crystal.ts, src/world-atlas/anchors/sculpture.ts, src/world-atlas/anchors/finishes.ts, src/world-atlas/core/catalog.ts, src/world-atlas/core/anchor-sites.ts, src/world-atlas/collision/terrain.ts, src/world-atlas/collision/anchor-roads.ts, tests/anchor-courts.test.ts, scripts/qa-anchor-courts.py, qa/shots/anchor-courts/**, qa/evidence/anchor-courts/**
checks: check,test,build,i18n:check
---
# 六岛和五卷传送信标选址与周边设计
检查全部主、支锚，结合渲染实景、道路与支撑判断，保留合理地点，校准车道和受遮挡地点，避免落脚区撞物。设计分层的周边模型，前方留出抵达和取景空间。保留 ID、存档、点亮奖励、地图、F1 操作和日夜响应。不改每日内容、史实、角色与全局游戏逻辑。
独立无头浏览器禁用指针锁，记录选址和多角度截图、传送与解锁检查，检查横竖屏帮助。用户确认美术与手感。

实机验收追加。暂停交付并补充可改文件 src/home/anchor-field.ts。多座岛屿子锚着地后出现已经发奖但不解锁，定位为同一帧重复规范化群岛存档替换了点亮列表。按原稳定 ID 和奖励记录恢复传送，保留首次奖励规则，验证重载及重复访问。

2026-12-12 追加信标受光修正。上海截图显示阴影区金属和石材过亮。为复用五卷当前的地形遮蔽、级联阴影与天空环境光，需在 scripts/atlas-build.mjs 挂载时将既有着色库提供给信标。群岛实体使用现有场景标准材质。只让宝石、环形光带与底座蓝色嵌条自发光。核对同机位、子信标与昼夜画面。不改点位和玩法。
