---
agent: codex
files: tasks/cards/resonance.md, tasks/reports/resonance.md, docs/session/active.md, docs/progress.md, docs/level-catalog.json, src/slime/**, src/home/forms/**, src/home/people/duel*.ts, src/home/people/duel.css, src/star/**, src/invasion/**, src/level/battle*.ts, src/level/combat-audio.ts, src/ui/slime-hud.ts, src/ui/guide-catalog.ts, src/i18n/**, content/gate-help.ts, src/audio/**, src/magic/runtime.ts, tests/resonance*.test.ts, scripts/resonance/**, qa/evidence/resonance/**
checks: check,test,build,i18n:check,catalog:check
---
# 六相共鸣
按玩家确认方案 P0–P7 升级六系与三幻形。授权 src/slime/ 的战斗、姿态、求解器和渲染接入，保留探索碰撞、分身交火、船战和存档。保留现有输入与远近分工。独立无头禁用指针锁，验证索敌、空战、完美反击、入侵失衡、六系技能与借招、F1 双语横竖屏、实际流体表面、实战录音、性能和限制。最终画面与手感由玩家确认。

切磋实测发现技能栏拦截触屏普攻，补列 duel.css 以便将移动和出招控件锚定到技能栏上沿，并适配竖屏。
