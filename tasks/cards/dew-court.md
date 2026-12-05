---
agent: codex
files: tasks/cards/dew-court.md, tasks/reports/dew-court.md, docs/session/active.md, src/home/foliage/{grass-ism,tree-ism,bamboo-ism,foliage-atlas,meadow-palette}.ts, src/home/procgen/plants.ts, src/home/{jiangnan,portals,portal-vfx,history-book-art,generated-assets,court-inlay}.ts, src/home/render/{postprocess,pbr-materials}.ts, src/world/terrain-mesh.ts, scripts/qa-dew-court.py, tests/dew-court.test.ts, qa/evidence/dew-court/*
checks: check,test,build,i18n:check
---
# 凝露岛 · 柳荫时庭

统一主岛草地、树冠、竹柳和日光远近层次。以史书为中心重绘广场铺地，收敛待机门光，保留操作、六门顺序、碰撞、存档、海面和两种画风。地纹合入原材质。无新文字或关卡操作，F1 沿用现状。

独立无头浏览器禁用指针锁，同机位比较高处、步行、斜看、远景及不同光照，核查接缝和着色器错误。运行四项检查，交玩家确认。
