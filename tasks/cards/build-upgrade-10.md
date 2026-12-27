---
agent: codex
files: tasks/cards/build-upgrade-10.md, tasks/reports/build-upgrade-10.md, src/home/houses/{visual,interior-camera,automatic-doors,planet,design,workshop}.ts, src/home/builder.ts, src/star/{contact,field,travel,world,settlement,grading,illustration,builder}.ts, src/world-atlas/{gameplay/home,gameplay/house-clearance,travel/atlas,rendering/stage}.ts, tests/house-worlds.test.ts, scripts/qa-build-upgrade-10*, qa/evidence/build-upgrade/worlds/*, docs/progress.md, docs/session/active.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 10 · 跨地区与星球旧住宅通行和镜头
核对全部 40 个地区和 30 颗星球的已建自由住宅。使用隔离样本读档，验证进出、自动门、墙体和楼板遮挡、转向、地形及球面变换。修复可复现问题，不动用户存档或更改住宅价格和外形。记录全量结果、实机范围与截图。

补充范围：星球的软体贴地采样在 src/star/contact.ts 独立执行，五处采样都忽略当前高度，导致人物与已建房屋的楼板错位。仅在此接入已有楼层查询，不动 src/slime/。

秘鲁实测发现楼内有地图矮墙，九点地基检查遗漏薄墙。增加独立的地区住宅净空处理模块，保留原景备份，在加载、移除和改建时同步处理房内相交的网格和碰撞，验证原位进出与移除恢复。
