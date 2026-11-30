---
agent: codex
files: tasks/cards/island-horizon-color.md, scripts/bake-island-horizon.py, scripts/bake-island-albedo.py, scripts/qa-island-horizon.py, src/home/islands/horizon.ts, src/home/islands/horizon.generated.json, src/home/islands/horizon-albedo.generated.json, src/home/render/postprocess.ts, tests/island-horizon.test.ts, qa/evidence/island-horizon-*, tasks/reports/island-horizon.md, docs/session/active.md, docs/progress.md
checks: check,test,build
---
# 外岛远景使用实体地表原色

从原岛网格和材质捕获无光照底色，保留海岸、林地、山体和城建色带。首帧远景和接近后的细节共用光照与空气透视。用晴天同机位及航线双向交接对照确认，保存实景。
