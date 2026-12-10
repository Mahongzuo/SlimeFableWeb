---
agent: codex
files: tasks/cards/atlas-p7-water-sites.md, tasks/reports/atlas-water-sites.md, tasks/reports/atlas-camera.md, docs/progress.md, docs/session/active.md, docs/world-atlas/**, src/world-atlas/rendering/**, src/world-atlas/anchors/crystal.ts, src/world-atlas/collision/**, src/world-atlas/core/catalog.ts, src/world-atlas/travel/atlas.ts, src/world-atlas/gameplay/**, src/world-atlas/series/world-slices/vol*/regions/*/anchors.ts, src/world-atlas/series/world-slices/vol01-classic/regions/japan/pois.ts, src/home/render/postprocess.ts, src/home/render/submersion.ts, src/home/sea-fx.ts, src/slime/wet-film.ts, src/slime/surface.ts, src/slime/sim.worker.ts, scripts/atlas-sites.js, scripts/qa-atlas-views.py, scripts/qa-atlas-sites.py, scripts/qa-atlas-water.py, scripts/qa-world-atlas.py, scripts/qa-atlas-camera.py, tests/atlas-water.test.ts, qa/evidence/world-atlas/**
checks: check,test,build,i18n:check,catalog:check
---
# 圆盘湿痕、水面、水下与传送选址
杭州下潜时实测网格归零，授权角色 Worker 传入潜水状态并修复等值面裁剪。复用角色湿膜、主岛水花和水下着色。允许提取共用着色片段与适配湿膜渲染目标。星环正面随落地方向调整。按景观、净空、落脚和视线重新选址，保留地点 ID。独立无头禁止锁鼠，核验全部落点、机位和水域。保留已有修改与原景快照。
