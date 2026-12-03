# 凝露岛场景命中反馈

在[本机凝露岛](http://127.0.0.1:5278/)刷新页面，靠近港口树干、栏杆或墙面，分别正对和背对物件普攻。长按 Tab 切换已解锁形态，再试近身挥击、飞晶和延时落印。开启音效可听到接触声。

## 实现

- 史莱姆本体和三个人形共用场景反馈。命中点向来袭方向外侧稍微偏移，避免闪光被遮住。短光圈、星芒和元素粒子跟随命中节拍，重击使用更大的光圈。沿用音效开关和减少动态效果设置。
- 飞行物用移动段的首次接触，扇形、直线、环形和范围效果按出手或落地时机检测。扩散波等波面经过再触发。细柱等碰撞盒补充定向采样。借招使用原有技能范围与计时。
- 无锁定时，部分原本固定落在前方的技能会把落点收至障碍前。锁定目标时保留既有瞄准。场景反馈不作为敌人命中，不额外提供花音、能量、伤害、停帧或破坏。原有农田与物件互动继续执行。
- 近邻反馈合并，光圈随原命中特效池复用。检测依据游戏碰撞体，模型边缘可能与碰撞边界不同。范围技采用有限采样，极细或不规则的几何仍可能漏过。没有碰撞的纯装饰不参与检测。

## 验收

- 生产构建 `home-BjHpP6qs.js`。本机 5278 首页和该资源均返回 HTTP 200。
- `npm run check`、`npm run build`、`npm run catalog`、`npm run catalog:check` 通过。构建仍有分包体积提示。
- `npm test` 本轮全量 2307 项通过。后续调整亮星、补充细柱、贴墙和终结技用例后，单独重跑相关测试 81 项全部通过。两组有重叠。
- `python scripts/qa-island-scenery.py` 在独立无头 Chrome 禁用指针锁，用港口树干和花坛的实际碰撞检查 8 组普攻和 E。检查接触方向、绘制回调与消退。水弹会先碰到较低的花坛，妮儿的飞晶能碰到树干。没有逐一试玩所有技能组合，未实机试听，画面和手感待玩家确认。

| 形态 | 普攻 | E |
| --- | --- | --- |
| 史莱姆 | [水弹](../../qa/evidence/island-scenery-slime-light.jpg) | [水牢](../../qa/evidence/island-scenery-slime-skill.jpg) |
| 菲比 | [普攻](../../qa/evidence/island-scenery-phoebe-light.jpg) | [技能](../../qa/evidence/island-scenery-phoebe-skill.jpg) |
| 妮儿 | [飞晶](../../qa/evidence/island-scenery-guardian-light.jpg) | [落印](../../qa/evidence/island-scenery-guardian-skill.jpg) |
| 糯糯 | [音符](../../qa/evidence/island-scenery-florolo-light.jpg) | [花谱](../../qa/evidence/island-scenery-florolo-skill.jpg) |
