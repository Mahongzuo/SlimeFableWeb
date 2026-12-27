---
agent: codex
files: tasks/cards/atlas-horizontal-lines.md, tasks/reports/atlas-horizontal-lines.md, scripts/atlas-build.mjs, scripts/atlas-lighting.mjs, scripts/qa-atlas-horizontal-lines.py, tests/atlas-horizontal-lines.test.ts, src/world-atlas/rendering/stage.ts, qa/evidence/atlas-horizontal-lines/**, qa/shots/atlas-horizontal-lines/**, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 五卷地图册角色附近等距横线

复现北京夜间铺砖路面上的水平暗带。隔离屏幕空间遮蔽、投影和材质，定位原因后在五卷共用渲染层修正。保留接触阴影、实体投影、砖缝和角色表现。原始快照只读，玩法和角色模块不变。

独立无头浏览器预禁用指针锁，对照固定机位和不同角度，检查五卷及不同画面尺寸，记录定量结果、截图和回归检查。
