---
agent: codex
files: tasks/cards/home-companions.md, tasks/reports/home-companions.md, docs/progress.md, docs/session/active.md, public/models/companions/*, src/life/{state,ranch,companion-care,companion-catalog,shell-wallet,orchard,cultivation,requests,artisan,unlocks,museum,voyage,fishing,catalog}.ts, src/game/{save,game}.ts, src/home/{builder,build-history,voxel-engine,ranch-models,ranch-runtime,model-pack,garden-stage,garden-regions,homestead,biome-preserves,companion-world,ocean-adventure,voyage-ship,frontier,build-catalog}.ts, src/home/ecology/catalog.generated.json, src/home/render/water-surface.ts, src/world/{home-world,expansion,island-coast}.ts, src/zones/farm-loop.ts, src/ui/{life-ui,companion-panel,guide-catalog}.ts, src/ui/companion-panel.css, scripts/{import-home-companions,import-companion-residence,qa-home-companions,fix-companion-eyes,qa-starter-preview}.py, tests/home-longterm-systems.test.ts, tests/*ranch*.test.ts, tests/home-companions.test.ts, qa/evidence/home-companions-*
checks: check,test,build
---
# 临水小院、伙伴与自然区

共用贝壳钱包，兼容旧档，累计收入解锁 1–12 个名额；免费十选一、现实时间成长、备粮、知情后前台救助、纪念册。33 项动物及成年鸡鸭，随行、看家、登船登陆与寻物。改造可进入的西侧自宅，布置家具。北部五块免费生态区、十处安置种植空地，保护旧扩建与航线，按距离加载。使用授权素材，记录改动与来源。

根据追加要求，自宅分成起居书房、卧室、茶点厨房与照料间。独立室内渲染、固定灯光，晴昼与雨夜同机位复核。garden-stage 仅授权接入室内渲染分支。

F1 指南与触屏入口同步交付。独立禁指针锁的后台浏览器验证、新旧档回归、实景、帧耗和三项全项目检查，玩家确认画面手感。


按玩家侧面截图重新选用可再发布的整栋房屋，改造真实入口、四向外立面与四室陈设，并留存玩家高度的侧面和室内证据。

沼泽与竹溪的地形提供已知水深，水面材质可选读取该深度，使浅滩在远区的颜色与水底透视一致。

幼宠预览修正可改 `scripts/fix-companion-eyes.py`、`scripts/qa-starter-preview.py` 和 `src/home/ecology/catalog.generated.json`。收敛橘猫和垂耳兔眼部突出与高光，同步近远景模型及生态目录校验值。领养相机按实际模型包围盒和画布比例取景，回归十只幼宠与横竖屏。
