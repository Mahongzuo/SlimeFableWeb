---
agent: codex
files: tasks/cards/invasion-world.md, tasks/cards/invasion/roster.md, tasks/reports/invasion-world.md, scripts/invasion/**, art/invasion/**, public/models/invasion/**, qa/evidence/invasion/**, src/invasion/**, src/home/forms/**, src/home/people/map.ts, src/home/people/locations.ts, src/game/game.ts, src/game/save-codec.ts, src/life/codex.ts, src/ui/life-ui.ts, src/star/**, src/world-atlas/travel/atlas.ts, src/world-atlas/ui/book.ts, tests/invasion*.test.ts, docs/progress.md, docs/session/active.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 万灵入侵 P4–P7
用户已确认三地样板并授权全量制作。遵循原设计表，76 个固定地区、3 类外海、24 个共享小怪。保留三处已确认资产。按物种制作可编辑 Blender、骨骼动作与分级模型，按地区接入追踪、挑战、首胜、图鉴和主动战宠。game.ts 限区域定位与生命周期。检查注册表、装载、存档、战斗、双语与实机，记录未验项目。独立无头禁指针锁，保留视觉验收给用户。

## 扩展授权
玩家要求增补哺乳动物、爬行动物、异兽、类人怪。增加 16 位可收服访客，每类四位。在指定的 16 个地区今日首胜后到场，沿用当地生态小怪，保留原 79 位常驻主怪。沿用上述可改清单，验证每日解锁、切换、独立收服、图鉴定位与手动召唤。

## 现场回归补卡 · 保护区动物消失
2026-12-12 实机检查中暂停了原卡外的修改。凝露岛现场 BakedMaterial 报 fragment shader grain redefinition，原有动物表面细节与远近过渡同时注入同名局部变量，保护区部分动物无法渲染。作为本次扩充哺乳类、爬行类的现场兼容任务，单独授权 src/home/foliage/preserve-lod.ts，仅给过渡噪声变量独立命名。保留并行的生物材质与效果、阈值、角色和求解器。生产构建重新跑凝露岛，检查着色器及访客。
