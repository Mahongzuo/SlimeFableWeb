---
agent: codex
files: tasks/cards/atlas-light-traffic.md, tasks/reports/atlas-light-traffic.md, scripts/atlas-build.mjs, scripts/atlas-lighting.mjs, scripts/qa-atlas-light-traffic.py, src/world-atlas/rendering/**, src/world-atlas/collision/traffic.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/ui/book.ts, tests/atlas-world.test.ts, qa/evidence/world-atlas/light-traffic/**, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 五卷地表闪纹与街道车辆碰撞

按用户截图检查铺地和近水面的闪纹。固定机位分离阴影、环境遮蔽和后处理，再用移动机位核查五卷。保留正常地面光影和水波。原景只读，在构建或地图渲染适配层修复。

复现巴西海边公路上原景车辆直接穿过静止史莱姆。把各卷道路车辆接入既有街道碰撞，校验高度、朝向、相邻车道和桥上下层。原景列车沿用各自位置，船只沿用水域行为。沿用史莱姆现有碰撞入口。

独立无头浏览器禁用指针锁。保留截图、连续画面数据、实车接触轨迹及中英文 F1 验证。
