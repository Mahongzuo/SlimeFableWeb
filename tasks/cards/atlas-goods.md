---
agent: codex
files: tasks/cards/atlas-goods.md, content/atlas-goods/**, src/world-atlas/goods/**, src/world-atlas/gameplay/home.ts, src/world-atlas/gameplay/residents.ts, src/world-atlas/ui/book.ts, src/world-atlas/ui/chart.ts, src/world-atlas/travel/atlas.ts, src/ui/life-ui.ts, src/life/catalog.ts, src/life/codex.ts, src/life/cooking.ts, src/life/state.ts, src/game/save-codec.ts, src/life/shell-wallet.ts, src/home/homestead.ts, src/home/souvenir-display.ts, src/i18n/phrases.ts, tests/atlas-goods.test.ts, tests/codex-and-snapshots.test.ts, public/atlas-goods/**, scripts/*atlas-goods*, qa/evidence/atlas-goods/**, tasks/reports/atlas-goods.md, docs/session/active.md, docs/progress.md
checks: check,test,build,i18n:check,catalog:check
---
# 五卷风物食集

40 个地区各选 5 件可品尝的当地食物与饮品，使用不同轮廓、切面、摆盘、配料与器皿。具体选品与双语外观说明记录在 content/atlas-goods，各物独立 ID。重点样品为北京豆汁与烤鸭、济南甜沫、重庆麻辣火锅。场景和手账共用低面数 PBR 模型。

F 或点按采集，每种首次 12 贝壳，以后每个北京时间自然日可再次采一份并获得 3 贝壳。共用现有建造钱包、账本、库存与永久图鉴。食用一份，激活现有生活增益。未采、空背包、重复点击或刷新不能重复领奖。地图可定位当前地区的五种特产。

验收 200 个唯一 ID、40 个地区、实测三角面与材质、真实地图落点、场景模型和查看/食用、读档、横竖屏 F1 及现有建造消费。只在独立无头浏览器验收画面。

追加 200 件独立非食物当地纪念品，每地再加 5 件，保留全部饮食与存档键。纪念品有独立模型、双语说明和筛选，可采集、旋转查看、在家园陈列与收回。额外可改文件为 src/home/homestead.ts 和 src/home/souvenir-display.ts。共同验收 400 件、每地十种、两类用途、建造钱包和重载。

北京景泰蓝、宫灯和风筝的选品依据为[北京市传统工艺美术产业主要品种类别](https://jxj.beijing.gov.cn/zwgk/2024zcwj/202505/W020250523701884222841.pdf#page=8)。北京饮食参考[北京旅游网的小吃介绍](https://www.visitbeijing.com.cn/article/47QkKgdU17D)。游戏内文字描述手上这件模型的造型。
