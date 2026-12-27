---
agent: codex
files: tasks/cards/entry-loading.md, tasks/reports/entry-loading.md, index.html, src/ui/entry-loading.css, src/main.ts, public/assets/entry/*.webp, scripts/qa-entry-loading.py, qa/evidence/entry-loading/**, .cache/entry-loading/**, docs/session/active.md
checks: check,test,build,i18n:check
---
# 纸船驶入凝露港

按玩家截图重做首页开场。内置生图制作横竖版水彩插画与中英字标，适配主岛已有的四阶段进度、预热、失败与超时重载。减少动效可用，加载完成不加计时门槛。

保留角色、存档、场景、传送、日关和 F1 行为。独立无头浏览器禁用指针锁，检查横竖屏、双语、失败重试、实际启动与退场。保留验收截图和提示词，画面由玩家确认。
