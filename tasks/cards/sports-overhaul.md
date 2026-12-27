---
agent: codex
files: tasks/cards/sports-overhaul.md, src/home/sports-match.ts, src/home/sports-session.ts, src/home/sports-vfx.ts, src/home/sports-hud.ts, src/home/sports.css, src/life/sports.ts, src/ui/guide-catalog.ts, src/i18n/locale.ts, src/i18n/phrase-more.ts, src/i18n/phrase-long.ts, tests/sports-overhaul.test.ts, scripts/qa-sports-overhaul.py, qa/evidence/sports-overhaul/*, tasks/reports/sports-overhaul.md, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 东岸运动公园五项升级
按用户附件落地五项规则、战术提示、仪表、双语 F1、大厅和结算。自由泳默认，抢跳延迟 0.28 秒，绝杀和救球自动用能量，慢放按动作区分。保留旧存档、成长、触壁、备拍与按键。只用原角色公开接口，禁止改 game.ts、slime 和外岛。
单测覆盖时机、落点、判分、特技和纪录。独立禁指针锁无头 Chrome 复核中英文、横竖屏、帮助暂停与恢复、流体和多角度标记，留图待用户试玩。

## V2 复核与优化
沿用可改文件。核实用户第二份附件五组问题。校准 50 分默认阵容游泳成绩、发令、尾流和海豚腿。改进足球跟拍、主控可读性、演出期状态，接通要球与二过一、蓄力精准挥拍与散布、实际球速、随身提示和大厅预设。更新双语 F1、脚本、单测、实机证据和检查点。不得改动外岛、主循环、求解器。

## V3 手感与赛制
沿用上列可改文件。核实并修正鱼跃与预备拍、开球接应和门将选择、接球快投与对手预警。增加重发球与 ACE、3 球快赛、100 米分程与独立 PB。完善战术条、滚翻和尾流、终结光效、双语帮助，覆盖原模式与新赛制单测和无头浏览器验收。

## V3.1 收尾
仅补齐游泳两种距离的双语参考时间，支持网羽强发内外角选点与满专注接球随身蓄力条。复核两侧发球预瞄、落点、双语帮助及横竖屏显示，不调整节拍、时机、AI 或镜头。

## V3.2 试玩反馈
沿用以上范围。网羽随身提示避球并统一挥拍、扣杀引导；篮球改善护球、出球和连续抢断；足球竖屏改善传球视野并提示画外接应方向；网球让长回合增加消耗和进攻收益。游泳保持不变。复测上次对局打法、横竖屏与双语帮助并记录实际结果。

## V3.3 三项对局调优
沿用上述文件。篮球受封盖后调整出手节奏，保留可读信号和有效盖帽。网球保留抢七与净胜两分，极端加分设决胜分。羽毛球单打、双打缓解无休止高远球对拉。同步双语入口、实战提示和帮助，补充回归，并按旧打法和种子重新试玩对照。游泳、足球不调整。

## V3.4 游泳六组试玩与微调
沿用上述可改文件。50 米、100 米分别试玩自由泳、蝶泳、蛙泳。修正双指划水与副动作、节拍窗口与连击、潜泳和转身指示，微调 100 米强水性对手的配速。同步中英文帮助、回归测试、横竖屏试玩记录。球类不动。
