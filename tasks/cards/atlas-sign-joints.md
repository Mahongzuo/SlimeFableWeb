---
agent: codex
files: tasks/cards/atlas-sign-joints.md, src/world-atlas/gameplay/city-scenery.ts, src/world-atlas/gameplay/home.ts, src/world-atlas/gameplay/us-activity.ts, src/world-atlas/gameplay/city-activity.ts, scripts/qa-atlas-sign-joints.py, qa/evidence/atlas-sign-joints/**, tasks/reports/atlas-sign-joints.md, docs/session/active.md
checks: check,test,build,i18n:check
---
# 城市活动路牌接缝

修正截图中木杆露到文字前的问题，覆盖杭州、重庆、纽约、新奥尔良共用的活动路牌。保留牌面尺寸、配色、双语文字以及绕牌阅读的方式。用实体网格和射线验证接缝，以独立无头浏览器禁用指针锁，从相反方向和低视角留取截图。

低机位还发现新奥尔良牌杆与指挥箱相交。核对现场道具如有实体交叉，仅调整路牌摆位与安装方向，活动触发点沿用原设置。
