---
agent: codex
files: src/ui/slime-hud.ts, src/ui/slime-hud.css, src/ui/action-art.ts, src/ui/action.css, src/ui/ui.css, src/ui/game-ui.ts, src/ui/level-ui.ts, src/ui/gate-help.ts, src/home/forms/controls.ts, src/home/forms/controls.css, src/home/forms/island.ts, src/home/forms/controls-guide.ts, src/home/ocean-adventure.ts, src/home/voyage-controls.ts, src/home/people/duel.ts, src/home/people/duel.css, src/level/*.ts, src/level/*.css, src/star/orbit-combat.ts, src/star/travel.css, src/world-atlas/travel/atlas.ts, src/world-atlas/ui/atlas.css, src/invasion/*.css, src/magic/spell-controls.ts, src/slime/character.ts, src/game/game.ts, src/i18n/phrase-*.ts, scripts/qa-glass-hud.py, tests/glass-hud.test.ts, qa/evidence/glass-hud/*, tasks/reports/glass-hud.md, docs/session/active.md
checks: check,test,build,i18n:check,catalog:check
---
# 全场景角色 HUD
保留头像和已有战斗规则。统一白色动作图标、键帽、状态与响应式位置，导航移到小地图下方。角色与游戏入口只授权提供 HUD 所需状态，禁止更改物理、伤害、存档或史实。
核对中英 F1、鼠标和触屏长按取消，独立禁用指针锁的无头会话对比水陆、战斗、星球与小屏。记录截图、视频、命令结果和待玩家确认项。
