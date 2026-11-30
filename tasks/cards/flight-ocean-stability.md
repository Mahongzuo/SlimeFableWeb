---
agent: codex
files: tasks/cards/flight-ocean-stability.md, src/home/render/fft-ocean.ts, scripts/qa-flight-ocean.py, qa/evidence/flight-ocean-*, docs/session/active.md, tasks/reports/flight-ocean-stability.md
checks: check,test,build
---
# 潮燕号飞行海面稳定性

对照本机 Atlantis 的海洋顶点位移、逐像素波纹与反射过滤。修复凝露港海面随飞行镜头移动时的大块跳色和远处细光闪烁，保留近岸、浮力与水下视角。复用现有飞行入口，在禁用指针锁的独立无头浏览器比较同航线、同机位的连续帧，检查转弯和低空画面，记录截图与检查结果。
