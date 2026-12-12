---
agent: codex
files: tasks/cards/portal-relief.md, src/home/portals.ts, src/home/portal-vfx.ts, src/home/portal-art.ts, tests/portal-relief.test.ts, scripts/qa-portal-relief.py, qa/evidence/portal-relief/**, tasks/reports/portal-relief.md, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 凝露港六门视差与纹章

对照玩家标记的门心，六门分别绘制首章、故事集、塔防、三消、分身交火和战斗 RPG 的图案，整合进现有门面着色器。手绘曲线由程序生成，分层随视角变化，保留开合、聚焦和门楼。避免消失、漂浮错位、深度冲突和过曝。保留原玩法、入口、F1、文案、碰撞、角色及存档，无新增依赖。独立无头浏览器禁指针锁，留常规、斜角、远近及聚焦证据，检查六门切换与帮助。用户确认观感。

## 二轮 · 按玩家近距离侧视反馈重做
在同一可改范围内将纹章改成立体悬浮模型，独立关节动画与空间轨道，门内做景深和流光。重点复核五六号门斜视、横移遮挡、六门待机与聚焦。保留第一版对照和原玩法。通行时无碰撞，前后视角都要可见。

## 三轮 · 深窗式内凹视差
沿用上方可改范围，在 portal-art.ts、portal-vfx.ts、portals.ts 内实现共享离屏图集与非对称视锥。金环约 0.45 米，主体约 1.4 米，所有模型、光轨与门心粒子在材质内显示，聚焦不向外伸。保留场景门楼、互动、角色与六套动作。五、六号门优先固定时刻验收，保留凸出版侧拍，比较 0/30/45/60/近侧面和连续横移。检查可见性、档位、过门及两面。
