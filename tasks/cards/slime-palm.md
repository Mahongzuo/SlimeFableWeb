---
agent: codex
files: tasks/cards/slime-palm.md,tasks/reports/slime-palm.md,docs/session/active.md,src/slime/surface.ts,src/slime/render.ts,src/slime/character.ts,src/slime/mobile-body.ts,src/slime/palm.ts,src/slime/palm-paint.glsl,src/slime/palm-crowns.ts,src/slime/skin-pref.ts,src/ui/game-ui.ts,src/world-atlas/rendering/stage.ts,src/star/body.ts,src/home/duck-hop/runtime.ts,public/slime-palm/elements.webp,public/slime-palm/wind.png,public/slime-palm/CREDITS.txt,tests/slime-palm.test.ts,scripts/qa-slime-palm.py,qa/evidence/slime-palm/
checks: check,test,build,i18n:check
---
# 修复摊开表面并接入完整掌心版皮肤

用户批准的[实施方案](https://chatgpt.com/space/page_8daae523e5b0819184e5798c8edc8d0f)。可改文件为上方清单，明确授权其中的 src/slime/ 角色渲染与接入点。DigtalLifePro 只读。保留当前物理、碰撞、能力、存档和按键。不改游戏状态机或日关。

1. 同机位复现石板路 C、检查几何及折射，保持经典版透明。测高与平衡画质和分身预算。
2. 复用原图集与外观逻辑，六属性全套切换、迷你分身、摊开表情、头饰、倒影和遮挡处理。
3. Esc 中英文设置与本机偏好，资源失败可恢复。独立无头浏览器禁用指针锁，保留 qa/evidence/slime-palm/ 画面与性能记录，检查四项命令、双端口和清理。画面与手感交用户确认。
