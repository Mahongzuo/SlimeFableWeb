---
agent: codex
files: tasks/cards/atlantis-floor-materials.md,src/home/islands/outer/assets.ts,src/home/islands/outer/bake.mjs,src/home/islands/outer/materials.ts,src/home/islands/outer/source-materials.ts,public/ocean/atlantis/ground-mask.gz,src/home/islands/horizon-albedo.generated.json,tests/atlantis-floor-materials.test.ts,scripts/qa-atlantis-floor-materials.py,qa/evidence/atlantis-floor-materials-*,docs/session/active.md
checks: check,test,build
---
# 恢复亚特兰蒂斯原作地面材质

对照原作着色器和现有岛屿分包，恢复南港阶梯平台的浅色石砖，以及城区地面按原有遮罩区分的广场铺装、花床、草地和踏石。在原有网格上恢复程序材质，保留岛屿材质编号与贴图预算。四津岛继续使用自己的地面材质。

用独立无头浏览器对照相同的南港台阶和城区机位，核对近地斜看、游玩视角、俯瞰和低画质。检查原作与现有分包材质编号、贴图请求和着色器编译，保存实景并运行类型检查、全量测试和生产构建。
