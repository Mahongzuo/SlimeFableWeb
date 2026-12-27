---
agent: codex
files: tasks/cards/harbor-wayfinding.md, tasks/reports/harbor-wayfinding.md, docs/session/active.md, src/zones/kit.ts, src/zones/farm.ts, src/zones/wayfinding.ts, src/zones/sign-paint.ts, src/home/biome-preserves.ts, src/world-atlas/gameplay/city-scenery.ts, scripts/steam/**, public/audio/slime/ue-crawl.ogg, docs/steam/**, tests/wayfinding.test.ts, qa/evidence/steam/**, .cache/steam/**, release/steam/**
checks: check,test,build,i18n:check,catalog:check
---
# 凝露港路牌与地面滑音
用户要求升级场景路牌、消除黏液移动时的冒泡听感。处理主场景、运动区、农场、生态区和旅行城市共用导视。保留碰撞、交互和原文，不更改主题关卡、建筑本体和第三方原工程。原位重做陆地移动循环，保留其他声音。核实多个机位与双语、合并渲染和实机场景，独立无头禁用指针锁。
