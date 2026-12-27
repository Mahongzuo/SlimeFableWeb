---
agent: codex
files: tasks/cards/slime-glide.md, tasks/reports/slime-glide.md, docs/session/active.md, src/game/game.ts, src/audio/exploration.ts, src/audio/recordings.ts, src/world/snow/runtime.ts, public/audio/slime/ue-crawl.ogg, public/audio/slime/CREDITS.txt, tests/slime-glide.test.ts, scripts/steam/**, scripts/qa-island-audio.py, docs/steam/**, .cache/steam/**, release/steam/**, qa/evidence/steam/**
checks: check,test,build,i18n:check,catalog:check
---
# 史莱姆移动音
用户追加垂钓视线问题，允许调整 `src/home/angling.ts`、`src/journey/lessons.ts`、`src/journey/recommend.ts`、`src/ui/guide-catalog.ts`、`src/i18n/phrase-long.ts` 和 `src/ui/ui.css` 的垂钓内容，验证居中提示、双模式、F1、屏幕控件和回收。
用户反馈软体移动像人脚步。允许在 src/game/game.ts 仅调整移动声音调用和相关计数器；保留当前工作区其他改动，不动角色与物理。家园、岛屿与地图用同一连续滑行声，速度平滑响应，普通移动不叠步点。保留起跳落地、入水游泳和幻形。原创制作并同步网页和 Windows，独立无头禁指针锁验证和试听。
