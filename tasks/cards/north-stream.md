---
agent: codex
files: tasks/cards/north-stream.md, tasks/reports/north-stream.md, docs/session/active.md, src/home/render/{pipeline,stream-warmup}.ts, src/home/{biome-preserves,reef-garden,model-pack}.ts, src/home/ecology/runtime.ts, src/home/forms/island.ts, src/home/ranch-runtime.ts, src/home/ocean-life.ts, src/i18n/canvas-text.ts, src/home/foliage/{preserve-lod,grass-ism}.ts, scripts/{qa-north-stream,qa-home-companions,qa-preserve-foliage}.py, tests/north-stream.test.ts, qa/evidence/north-stream/*
checks: check,test,build,i18n:check
---
# 北境进区和折返性能
按用户选定方案，定向预热首次绘制，消除周期性全场编译，保留倒影、动植物密度、互动和存档。独立无头浏览器禁用指针锁，三轮同路线比较启动、长帧、常驻、折返及内存，记录截图与未达项。不改关卡、帮助、角色和安装包。

旧验收脚本暂停游戏循环后只等待网络，无法推进新的分帧准备队列。同步调整等待方式和卸载距离，保留原断言。
北境安置牌卸载后，语言监听仍持有旧画布。让现有文字绑定返回取消监听函数，供北境牌面释放时调用。
向镜湖延长路线后，逐次绘制记录还定位到沿岸白鹤、出访角色和海鱼首次绘制。只接入这三个加载点的材质准备，不改战斗、位置或互动规则。
