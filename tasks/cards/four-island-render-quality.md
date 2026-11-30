---
agent: codex
files: tasks/cards/four-island-render-quality.md,src/home/islands/outer/bake.mjs,src/home/islands/outer/assets.ts,src/home/islands/outer/island.ts,src/home/islands/outer/materials.ts,src/home/islands/outer/plant-detail.ts,src/home/islands/outer/island-water.ts,src/home/islands/outer/maps.ts,src/home/islands/cangque/bake.mjs,src/home/islands/cangque/island.ts,src/home/islands/cangque/shadows.ts,src/home/islands/cangque/surfaces.ts,src/home/islands/horizon-albedo.generated.json,src/home/foliage/tree-ism.ts,src/home/foliage/grass-ism.ts,src/home/render/water-surface.ts,src/home/render/pipeline.ts,src/home/render/postprocess.ts,src/zones/lake-water.ts,public/ocean/atlantis/foliage-*.pack,public/ocean/four-harbors/foliage-*.pack,public/ocean/cangque/crown-high*.gz,public/ocean/cangque/canopy-high.webp,scripts/qa-four-island-render-quality.py,scripts/qa-cangque-textures.py,tests/four-island-render-quality.test.ts,qa/evidence/four-island-render-*,tasks/reports/four-island-render-quality.md,docs/session/active.md
checks: check,test,build
---
# 恢复四岛光影与植被层次

以原作同机位为参照，先修亚特兰蒂斯与四津岛的植被分档及平坦运河倒影，再修沧阙岛的高精树冠和凝露港的远树。按岛配置光影，复用现有水面、植被和阴影管线。重烘受影响的外岛远景底色。

保留现有植被变换、交互 ID、碰撞和水位。低画质不请求高精模型与图集。用生产构建比较日间、逆光、进出水和返港，记录帧时间与请求，保存无头浏览器实景。
