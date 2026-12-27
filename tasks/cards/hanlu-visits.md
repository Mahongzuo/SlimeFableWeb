---
agent: codex
files: tasks/cards/hanlu-visits.md, tasks/reports/hanlu-visits.md, src/home/{homestead,ninglu-layout,garden-regions,hanlu-visits,hanlu-games}.ts, src/home/hanlu-visits.css, src/game/game.ts, src/ui/guide-catalog.ts, src/i18n/phrase-long.ts, src/audio/effects.ts, scripts/qa-{home-cottage-light,hanlu-visits}.py, tests/hanlu-visits.test.ts, qa/evidence/hanlu-visits/*, docs/{progress,session/active}.md, docs/level-catalog.json
checks: check,test,build,i18n:check,catalog:check
---
# 寒露居自由镜头和房间待客
移走侵入左卧的原生紫藤，取消所有强制室内机位。保留上楼后墙、平台和楼梯，按用户追加反馈禁止裁墙、剖顶和整层淡出。原房屋碰撞盒全部禁用了镜头检测，授权修改 ninglu-layout.ts 的 camera 标志，使玩家镜头遵循原有避障。沿用凝露港角色与原屋模型，game.ts 只接入小院互动、输入与帮助。按实际房间招待小动物和古人，使用已有模型，虚构游玩不改变史实、招募、货币和宠物归属。保留茶室与宠物房入口。
中英双语，主帮助和室内按钮、键盘 F1 可查流程，横竖屏返回原局。后台无头复核走楼梯、转镜、卧室多角度、屋外、访客、输赢、存档与帮助，留图和回归。保留已有并行修改。
