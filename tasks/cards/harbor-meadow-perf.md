---
agent: codex
files: tasks/cards/harbor-meadow-perf.md, tasks/reports/harbor-meadow-perf.md, docs/session/active.md, scripts/qa-harbor-meadow-perf.py, scripts/qa-harbor-meadow-perf-build.mjs, scripts/qa-north-perf.py, qa/evidence/harbor-meadow-perf-*, qa/evidence/north-perf-*
checks: check,test,build
---
# 凝露港草花与并行任务性能排查

从同一份源码创建隔离构建，用上一版草花遮罩、现行草花和草叶着色器实验方案对照。同一游戏时刻、画质和固定机位采样 GPU 同步帧耗时及草叶提交量。额外临时隐藏运动公园对象，并单独对照移除场馆、运动用地和碰撞后的开销。记录并行系统负载和测量限制，保留当前试玩构建及其他任务文件。

在芦影沼泽记录首次接近、折返和加载稳定后的帧分布，按渲染和流送阶段归因。交付优先级、各阶段可测目标及保留原画面与玩法的验收条件。
