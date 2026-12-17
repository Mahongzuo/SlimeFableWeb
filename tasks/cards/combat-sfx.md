---
agent: codex
files: tasks/cards/combat-sfx.md, scripts/combat-sfx/*.py, scripts/qa-element-audio.py, public/audio/elements/*.ogg, src/audio/element-clips.json, src/audio/element-audio.ts, src/audio/effects.ts, src/level/combat-audio.ts, src/slime/combat-impact.ts, src/magic/runtime.ts, src/home/forms/visual.ts, tests/element-audio.test.ts, qa/evidence/combat-sfx/**, qa/evidence/element-action-audio-browser.json, tasks/reports/combat-sfx.md, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 玩家普攻和技能音效

查明长按、划线释放和幻形技能有独立事件后，增加上述事件转发授权，combat-impact 仅扩展 CombatCue 类型，仅转发声音，保留敌人预警和原交互。

保留物理普攻的原素材、音量与事件路径。用本机 ComfyUI 和 Stable Audio 3 SFX 制作其余五系普攻、六系技能和元素命中反馈，按动作时间剪辑和分层，处理特殊阶段提示与高频连击。仅改玩家战斗声音，不改玩法、画面、帮助、音乐或存档。

独立无头禁用指针锁，核对实际触发、物理普攻、音频范围和静音。提供本地试听和复现记录，等待玩家听感确认。生成中间文件与只监听回环的临时推理实例放在系统临时目录下的 sf-combat-sa3，复用本机模型。
