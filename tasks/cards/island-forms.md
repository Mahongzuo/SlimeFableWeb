---
agent: codex
files: src/home/forms/**,public/forms/**,src/game/game.ts,src/slime/character.ts,src/slime/render.ts,src/life/state.ts,src/game/save-codec.ts,src/home/people/map.ts,src/home/people/locations.ts,src/home/people/map-draw.ts,src/ui/guide-catalog.ts,tests/island-forms*.test.ts,scripts/qa-island-forms.py,scripts/qa-island-forms-activities.py,scripts/qa-island-forms-hud.py,scripts/record-island-forms.py,qa/evidence/island-forms*,tasks/reports/island-forms.md,docs/progress.md,docs/session/active.md,tasks/cards/island-forms.md
checks: check,test,build
---
# 凝露岛三人挑战与幻形

以本机 VFX 可玩工程为来源，移植三人模型、招式、程序骨骼动作、AI、特效和音效。原地挑战，逐人首胜永久解锁，四岛步行幻形。沿用主岛场景、原史莱姆首战和散步碰撞。角色并行任务维护角色表现与动作，岛上接入负责日程、结算、输入、地图和活动切换。只修改上列文件，保留工作区已有改动。

每天北京时间重排三个片区，地图先见地标、走近后追踪本人。Tab 长按 0.25 秒，战中轮盘四分之一速度，0.6 秒变形；每日每人首次胜利 15 贝壳。电脑版与手机 F1 按当前入口说明找人、出招、换形、认输及重试，独立无头浏览器禁用指针锁。交付记录所用构建、正常入口、截图、开销和未验证项。

本轮追加三名角色的 Mixamo 跳跃和完整动作状态机、大招战斗运镜、底部玩家生命和敌方头顶血条。以冬季北京时间 07:50 在凝露岛录制三场从邀战到结算的原声实战，保留可复录脚本、视频和检查记录。

玩家按 Q 后，当前对手以及已出手的敌方技能停在原来的帧。待玩家攻击、延迟命中和特效尾段结束再恢复。为三人分别制作屏幕演出；按旧片的地点和操作路线排查湫比收招时的位移，逐帧比较对手骨骼、相机回交和结算站位，录制修复后的三场实战。

补测妮儿刚起步闪避时湫比按 Q 的路线。跟踪解冻后的整个破盾期，检查剩余闪避、贴身碰撞、动作恢复和已释放招式；保留相同邀战地点的修复前后数据。

修复松果林线索使用固定地标导致追踪提前结束。保留每日点位和发现记录，在未发现、模型仍在载入和已发现的情况下检查追踪，并从旧地标沿游戏路线走到糯糯面前，用 F 开始挑战。

提高追踪路线在草地、雪地和史莱姆低机位下的辨识度。使用连续有朝向的高亮标记，核对桌面与手机实景、转弯朝向和追踪结束后标记消失。

按试玩反馈重选三人的原地跳、移动跳、越障、加速跑与闪避。以生产模型检查收膝摆臂、起跳触地和走跑衔接，验证前进时矮障碍的动作选择与闪避动作时序。

按参考图在凝露小院门前草地录制三人招式。按玩家补充要求选择落雪天气，草地呈覆雪色，固定冬季北京时间 07:40。全程只用主镜头，不加画中画。逐人展示四段普攻、重击、闪避、原生 E/R/Q 和十招习得技能。使用独立无头会话和临时存档，检查人物、落点、分段记录及成片音画。视频、截图和复录材料放在 `qa/evidence/island-forms-winter-0740*`。
