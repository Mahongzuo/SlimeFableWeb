---
agent: codex
files: tasks/cards/home-cottage-light.md, tasks/reports/home-cottage-light.md, src/home/{homestead,garden-stage}.ts, src/game/game.ts, scripts/qa-home-cottage-light.py, scripts/qa-home-companions.py, scripts/qa-ninglu-trails.py, qa/evidence/home-cottage-light-*, docs/session/active.md
checks: check,test,build
---
# 寒露居室内外光照衔接

寒露居室内外共享家园灯光、曝光和色调映射。保留可见庭院与室内家具轮廓，用低强度暖光保留夜间的房间可读性。切换房间时平滑过渡现有剖切与室内镜头。仅授权在 `game.ts` 去掉小院原先瞬切的镜头分支，将原室内机位过渡交给小院渲染对象。

用独立无头浏览器从正厅和两间厢房进出，复查昼夜、二层、宠物、镜头、曝光和同机位截图。同步替换原本要求室内昼夜完全一致的验收断言。
