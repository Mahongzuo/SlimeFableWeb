---
agent: codex
files: tasks/cards/slime-reactions.md,tasks/reports/slime-reactions.md,docs/session/active.md,src/slime/palm.ts,src/slime/skin-pref.ts,src/slime/render.ts,src/slime/face.ts,src/slime/character.ts,src/slime/surface.ts,src/slime/contact.ts,src/home/garden-stage.ts,tests/slime-palm.test.ts,scripts/qa-slime-palm.py,qa/evidence/slime-reactions/
checks: check,test,build,i18n:check
---
# 经典版与 Q 版的帧耗时和动作表情

用户明确要求排查帧间隔由 17 到 32 毫秒的原因，尽量恢复帧率，保留两套外观和摊开效果。授权上列 src/slime/ 的角色渲染与动作表情接入，保留玩法、伤害、操控及存档。设置改为经典版、Q版，保留旧偏好。核对普攻、技能、其他动作的表情。先做同机对照，按测量确定优化位置。独立无头、禁用指针锁，验证中英文、实战表情、双皮肤、两端口与四项项目检查。
性能剖析显示湿痕提取逐三角形重复调用地面查询，将 src/slime/contact.ts 加入清单，仅限等价复用同一团块、同一帧、同一坐标的查询，保留交线、碰撞和湿痕。
