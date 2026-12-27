# 2 月 1 至 29 日六门提升
按 docs/level-catalog.json 的 days.0201–0229、content/chronicle-february、ability-records、atlas-records、february-pilots 与 docs/days/february-four-gates.md 原有史实及来源制作。展具、动作、路线为虚构。保留 174 个常规入口及 0207、0219 多出的两章，保留存档、纪念品、练习。严肃题材安静非战斗。
## 可改文件
files:
- content/{february-*,january-field,january-help,registry,gate-help,daily-modes}.ts
- src/{level,themes,templates}/{february-*,january-field,january-defense,january-match,jan01-chapter,mode-match,december-guide,december-landscape,main,level-help}.{ts,css}
- src/i18n/{phrase-february*,phrases}.ts
- scripts/{level-catalog.ts,qa-february*}
- tests/february*.ts
- docs/{level-catalog.json,days/february-overhaul.md,session/active.md,progress.md}
- qa/evidence/february-overhaul/**
- tasks/{cards,reports}/february-overhaul.md
## 新增要求
六门 HUD、进度、结算、帮助与动作按钮统一使用主关卡 src/ui/journal.css 既有手帐材质与控件。
## 验收
按日匹配展物与布景，动作场突出一个可点目标，塔防给出推荐位、三消示范交换，保留手动收尾，失败保留进度。中英文与 F1、原版流体、40 种子、隔离无头多机位及工程四检与目录。
