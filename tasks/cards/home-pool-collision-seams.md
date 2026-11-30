---
agent: codex
files: tasks/cards/home-pool-collision-seams.md,scripts/sports_floor.py,public/models/sports/swim.glb,src/home/sports-park.ts,src/slime/types.ts,src/slime/world.ts,src/game/game.ts,tests/home-sports.test.ts,scripts/qa-home-pool-seams.py,qa/evidence/home-pool-seams-*,docs/session/active.md
checks: check,test,build
---
# 修复东岸运动公园泳池侧壁和浮标碰撞

清理泳池外侧平台和内池壁的重叠渲染面，沿用原有铺装与入水通道。根据浮标绳和可接触扶手立柱的实体位置补碰撞。共享角色模块仅授权为薄碰撞体增加关闭自动迈步及支撑面的标记。`src/game/game.ts` 仅授权让池内的淡水浮力优先于外海浪高，使角色在水面接触浮标绳后留在水中。

从贴地斜视、池畔和远景检查同一交接处，用射线检查三角面，并验收水面横穿、沿绳游动、从绳下通过和正常进出水。比赛原有玩法和帮助维持现有规则。通过类型检查、单元测试、生产构建，保存独立无头浏览器实景。
