# 会话检查点

## 2026-12-17 · 初到凝露岛和扩地引导

- [任务卡](../../tasks/cards/arrival-guide.md) · [引导回归](../../scripts/qa-adventure-guide.py) · 本地截图对照位于 `qa/evidence/arrival-guide/index.html`。
- 新档走 arrival 五步，原 welcome 路线保留。Alt 掌握记录写入 learn/cursor，手账可以重学。建造内嵌引导切换素材库和选地报价位置，收起、帮助、地图等状态统一处理。读信和种田验证使用辅助定位，未改变角色、价格或历史章节。
- 本地构建 home-dxIFD2ML.js，类型、构建、双语、目录及 2,745 项全量测试通过。中英文键鼠及模拟触屏 4 组回归通过，30 张图在对照页。待用户确认键鼠锁定、手机真机及开场节奏。本地验收构建包含并行工作。按玩家追加要求单独同步引导相关源码、文档和测试到 GitHub，未部署网站。

## 2026-12-17 · 当前试玩版同步 GitHub

- 用户要求将当前试玩版推至 `origin/main`，汇总此前本机的冒险引导、伙伴、对决、积雪和声音改动。保留原忽略规则，构建目录、试听产物、模型缓存及验收资料留在本机。
- 使用相同依赖和 Vite 重建上一版 `de09ea3`，对比 `dist` 文件总大小，从 1,004,358,671 字节增至 1,020,811,096 字节，净增 16,452,425 字节。其中童话音频为 8,718,914 字节，伙伴模型与缩略图为 6,982,788 字节，元素音效净增 632,106 字节。试玩构建为 `home-C1MBazTv.js`。

## 2026-12-17 · 童话世界声音

- 本机 5180 与 5190 的生产构建为 `home-C1MBazTv.js`。试听页 http://127.0.0.1:5196/ 可用 `node scripts/fairy-audio/listen.mjs` 重启。串烧和验证记录见 `qa/evidence/fairy-audio/`，[技术报告](../../tasks/reports/fairy-audio.md) 记录生成与复测步骤。
- 新增水晶宫、悬崖城堡、飞机巡航三曲，六组短乐段、159 个动作音效和七个环境循环。四岛原曲、物理普攻与原战斗声库 13 个文件校验值未变。声音文件约 8.72 MB，未发布。
- 类型、构建、双语、目录检查、全量 2740 项及 11 项音频专项通过。无头核验十种伙伴、生活、球类、航海、飞行、传送、夜曲、三消、塔防和静音恢复。旧群岛脚本的雪声步骤超时，新脚本用完整帧推进验证踩雪录音。待玩家确认长期听感与手机外放。

## 2026-12-17 · 群岛雪天距离分界

[群岛十个机位](../../qa/evidence/island-snow-distance/index.html) · [任务卡](../../tasks/cards/island-snow-distance.md) · [技术记录](../../tasks/reports/island-snow-distance.md)

- 五座固定外岛与三类程序生成海岛已接入统一地表积雪。三座常驻远景模型跟随天气，水晶宫及悬崖城堡单独处理栈桥和坡道。沿用近景形变半径与物理雪深。
- 本机 5180 与 5190 均为 home-B72c4ozg.js。全量 2737 项通过，类型、构建、双语与目录检查通过。独立无头复测融雪、实际降雪、远景切换、沙洲四档画质和横竖屏帮助，另复查凝露岛。脚本 scripts/qa-island-snow-distance.py 的调用方式见技术记录。
- 未发布，待玩家视觉与手机真机确认。山丘岛陡坡贴地看有局部细线，水晶宫花丛细节随距离切换。程序生成海岛按类型抽样。

## 2026-12-17 · 凝露岛积雪远近分界

[修复前后对照](../../qa/evidence/snow-distance/index.html) · [任务卡](../../tasks/cards/snow-distance.md) · [技术记录](../../tasks/reports/snow-distance.md)

- 世界坐标控制地表融雪，近处保留可变形积雪。全岛草甸补偿远处缺少的雪深，运动场和池边平台挡住下方雪层，彩绘场地只留薄雪。
- 5180 和 5190 已核对本机构建 home-BO_q-DEi.js。全量 2733 项与专项 38 项通过，类型、构建、双语和目录检查通过。独立无头复测脚本 scripts/qa-snow-distance.py 覆盖风车坡、运动场、四档画质、融雪和横竖屏帮助。未发布，待玩家确认画面和真机表现。

## 2026-12-17 · 普攻与技能音效升级

[新旧对比](../../qa/evidence/combat-sfx/index.html) · [串烧](../../qa/evidence/combat-sfx/试听串烧.mp3) · [复测报告](../../tasks/reports/combat-sfx.md)

- 保留玩家的物理普攻原声。用本机 Stable Audio 3 Small SFX 重做五系四段普攻、六系技能和长按、元素命中及幻形出招。七个声库共 93 段，后续复混用 scripts/combat-sfx，旧合成脚本会覆盖新索引。
- 本地 home-CU1Ad1mh.js。全量 2730 项通过，末次音色调整后专项 24 项及类型、构建、双语、目录通过。独立无头核对岛上、切磋、RPG、三种幻形事件和静音。待玩家确认连击与音乐混合后的听感、手机扬声器表现，未发布。

## 2026-12-17 · 首批十只伙伴升级

[任务报告](../../tasks/reports/pet-studio.md) · [近景、动作与源模型](../../qa/evidence/pet-studio/index.html)

- 保留水豚外形和五段原片段，另做九种幼宠及成年鸡鸭。新增个体休息与互动、脚掌支撑补偿、首养试播和「我的伙伴 → 近看」。不改存档和消费。
- 本地 home-Bf_-jmtq.js。全量 2725 项通过，最后修正后专项 21 项、类型、构建、双语和目录通过。独立无头中英文横竖屏已查领养、帮助、近看、资源不变和跟随，中文另核对成年鸡鸭与水豚。未发布，待玩家确认风格、步态和手机表现。

## 2026-12-17 · 镜湖水鸟与动物步态

[任务卡](../../tasks/cards/animal-gaits.md) · [技术报告](../../tasks/reports/animal-gaits.md) · [天鹅和金毛动作回看](../../qa/evidence/animal-gaits/index.html)

- 水鸟按体型吃水并交替划蹼。陆行动物和跳跃动物复用个体行为状态，跟随伙伴、栖息地访客、保护区、运动场和星球伙伴按移动情况切换动作。保留并行的伙伴、引导与幻形工作。
- 本机构建 home-DRz8ZkvJ.js，5180 和 5190 已核对。全量 2721 项通过，补测金毛支撑期后专项 50 项通过。类型、构建、双语、目录通过。额外体积检查仍有五个共享包超限。旧小厨脚本的碰撞体名称失效，当前复测用 scripts/qa-animal-gaits.py。
- 独立无头验证镜湖两种水鸟、金毛、仓鼠、家兔、跟随与绕障以及横竖屏帮助。未遍历全部物种、未真机验证、未发布。下一步由玩家确认水线、停转与高速跟随的手感。

## 2026-12-17 · 凝露岛开局、伙伴与十条冒险路线

- 本地工作树已接入 P0 至 P5。见 [任务报告](../../tasks/reports/adventure.md)、[验收画面](../../qa/evidence/adventure/index.html) 和 `scripts/qa-adventure.py`。过往宠物截图只作历史记录，当前改造前对照为水彩手账生产包。
- 首次开局、免费补领、休养、跨标签页保存、手账关闭与重学、订单确认、收获、乘风、船潜后重新登船及靠港、支锚传送、向阳星和庆典已做专项验证。星球与世界地图册有独立更新回调，后续接入动作时留意 `ctx.journeyFrame` 与普通岛屿更新互斥。保持存档 learn/ 成果并集、选项按时间合并。
- 全量 2716 项和专项 28 项通过，类型、双语、生产构建与目录检查通过。未推送。下一轮由玩家验证真机触控和第一局节奏，继续补齐所有运动、古人、飞机和跨城流程的逐条操作验证。保留并行幻形、来客路线和镜头任务的改动。

## 2026-12-17 · 三人切磋绕障与返程

[任务卡](../../tasks/cards/visitor-routing.md) · [报告](../../tasks/reports/visitor-routing.md) · [公园回放](../../qa/evidence/visitor-route/return.mp4) · [本机试玩](http://127.0.0.1:5180/)

- 修复风车公园长椅与垃圾桶间的反复侧推和朝向抖动。普通与高难度追击、战后返回空地共用局部寻路，侧移和后撤走不通时停稳。未改玩家或招式位移。
- 共享构建 home-Dx474d3r.js 验证 18 组不同帧率路线、15 个旧卡点和三人胜利返程。原地邀战、横竖屏帮助和重开保留位置。类型、构建、双语、目录检查及全量 2716 项通过，后撤调整后幻形 64 项复测通过。未发布，待玩家确认绕行和转向手感。

## 2026-12-17 · 糯糯、妮儿、湫比邀战过渡

[任务卡](../../tasks/cards/duel-scenes.md) · [报告](../../tasks/reports/duel-scenes.md) · [三场连播](../../qa/evidence/duel-scenes/duels.mp4) · [本机独立试玩](http://127.0.0.1:5284/)

- 已接入分角色亮相、胜利环绕、结算淡入、跳过和中英文 F1。隔离构建 home-C_cnqkTn.js 已测桌面与模拟横竖屏，三场均以残血对手快速验证。人形 Q 和木卫一另测。全量 2705 项通过，末次界面调整后重测幻形 58 项、类型、构建、双语和目录检查通过。
- 共享构建 home-DdXbyeIj.js 在 5180 和 5190 可访问。伙伴养成与新手引导在并行修改，仍有 7 条伙伴文案缺译。旧宠物测试曾失败，单独复测 7 项通过。额外体积检查有五个共享包超限，详见报告。未发布。待玩家确认节奏和真机手感。

## 2026-12-16 · 合并 12 月 12 日至 15 日的项目改动

本次将凝露岛与四津岛、动物行动、传送加载、移动端优化、战斗技能、水彩手帐和音频一起纳入 main。各节的“未发布”指当时的状态。构建产物、验收截图、录像和本地报告按忽略规则留在本机。

接下来由玩家确认雪面与湖岸、空中连段、水 Q、战斗生命条和音乐平衡。手机真机性能与触控体验仍待验证。

## 2026-12-15 · 旅途听记与战斗音效

[任务卡](../../tasks/cards/quiet-score.md) · [技术报告](../../tasks/reports/quiet-score.md) · [音轨试听](../../qa/evidence/quiet-score/index.html)

- 四岛原录音保留。新增 8 首合成配乐、16 段动作与交互音效。海面、水下、世界地图、星球、历史和小游戏共用各自主题。遭遇和首领战切乐，成功闪避轮换掠风声，命中、格挡、破盾和受伤分层。菜单、建造、收支与回收补声。
- 家园 home-CaXOzUUx.js，战斗 battle-preview-C7VxxwP4.js。项目全量 2701 项、末轮相关 31 项、检查、构建、双语与目录检查通过。独立无头会话预禁用指针锁，录得真实音频总线信号。场景切换部分直接输入声音状态，非全地图实走。
- 待玩家试听右键触感、连续打击和音乐平衡。未真机试听，未发布。

## 2026-12-15 · 水彩冒险手帐与九款战斗生命徽章

[任务卡](../../tasks/cards/watercolor-journal.md) · [报告](../../tasks/reports/watercolor-journal.md) · [对照与录像](../../qa/evidence/watercolor-journal/index.html) · [生命徽章](../../qa/evidence/watercolor-journal/vitals.html)

- 统一手帐 HUD、幻形与史莱姆操作栏，修正首次成功施放冷却、左右键和按压蓄力反馈。六元素及湫比、妮儿、糯糯使用独立生命徽章，战斗中显示实时生命。已补齐横屏英文与 F1 说明。
- 最终生产包 home-CQhN_TUL.js、battle-preview-wSjs86S2.js。全量测试通过 2697 项，最后显示与文案调整后相关测试通过 84 项。check、build、i18n:check、catalog:check 通过。代表路线使用预先禁用指针锁的独立无头浏览器，四组水陆定点切换未测得位置偏移。
- 待玩家确认九款徽章、低血量可读性和操作手感。手机仅横竖屏模拟，未逐日通关或发布。

## 2026-12-15 · 跨场景史莱姆 HUD 与水陆切换

- 实现见 [任务卡](../../tasks/cards/glass-hud.md) 和 [报告](../../tasks/reports/glass-hud.md)。六头像、右下动作、键帽与小地图保持固定。海上航向可展开选择，按场景切换辅助操作。统一战斗浮窗，补齐工坊与旧投射关卡的 F1 操作提示。
- 本地构建 home-DtPrkSki.js / level-Aht3jFJG.js。五项项目检查通过，全量两轮各 2693 项通过。旧关卡补充回归 71 项，最新生产包复测五个特殊入口的三种布局、F1 读完关闭、按钮命中和键帽边界。
- [本地对比与录像](../../qa/evidence/glass-hud/index.html) 包含六组前后对照、九段录像和触屏布局。四组各 96 帧的水陆回归记录最大偏差为 0 CSS px。证据含开发中各阶段构建，详见报告。后续由玩家确认视觉、操作手感和真机适配，未逐一实测全部章节，未发布。

## 2026-12-15 · 水 Q 时停连击与水滴爆发

[任务卡](../../tasks/cards/water-tide.md) · [报告](../../tasks/reports/water-tide.md) · [桌面](../../qa/evidence/water-tide/desktop.mp4) · [竖屏](../../qa/evidence/water-tide/portrait.mp4) · [横屏](../../qa/evidence/water-tide/landscape.mp4)

战斗水 Q 在命中时定住敌人 2.5 秒，跨元素攒四滴，自动或二次按水 Q 引爆，基础总伤害 54–94。家园非战斗回溯保留。生产包 `home-yEtNmi31.js` 和 `level-BLtUPV_Z.js`，5180 与 5190 可用。全量 2690 项通过，首领水罩调整和新增破盾测试后复跑 71 项、类型、构建、双语和目录检查。独立无头 Chrome 已测 RPG 桌面及手机横竖屏模拟、家园入侵、木卫一和 NPC 切磋。真机、视听及操作手感待玩家确认，未发布。

## 2026-12-15 · 部分空中连段与技能贴地

[任务卡](../../tasks/cards/air-combat-height.md) · [报告](../../tasks/reports/air-combat-height.md) · [火第四段](../../qa/evidence/air-combat-height/after-fire-4.jpg) · [风 Q](../../qa/evidence/air-combat-height/after-wind-held.jpg)

定点普攻和延迟技能保留出手高度，风 Q 引导时随角色升降，松开后停在释放高度。星球独立入口同步处理定点招式。生产包 `home-zRL8aTR-.js` 已在 5180 和 5190 就绪。全量 2685 项、类型、构建、双语及目录检查通过。独立无头 Chrome 已复核火系四段、风 Q 和另外 11 个技能的空中伤害中心及落地后的火系连段。手机真机和星球实景未测，待玩家确认手感，未发布。

## 2026-12-15 · 风史莱姆自然上升气流

[任务卡](../../tasks/cards/wind-lift.md) · [报告](../../tasks/reports/wind-lift.md) · [起风](../../qa/evidence/wind-lift/natural-night-clip-23.jpg) · [持续升空](../../qa/evidence/wind-lift/natural-night-clip-80.jpg) · [夜间录像](../../qa/evidence/wind-lift/natural-night.mp4) · [黄昏录像](../../qa/evidence/wind-lift/natural.mp4)

玩家反馈青碧色风带不好看，按新参考图换成银白薄风、绿叶、蒲公英绒毛和微尘。风圈只在起飞时出现，持续升空时留下上行气流，松手后从下端散开。保留飞行逻辑。生产包 `home-BSHo0lWv.js` 已在 5180 和 5190 就绪。全量 2681 项通过，最后一轮着色器调整后复跑 21 项相关测试、类型检查、构建、双语检查和禁用指针锁的独立无头 Chrome 桌面及手机模拟检查。待玩家确认画面，未测手机真机及星球实景，未发布。

## 2026-12-15 · 凝露岛雪坡、穿圈挑战、生物落脚与湖岸

[任务卡](../../tasks/cards/ninglu-snow.md) · [检查记录](../../qa/evidence/ninglu-snow/checks.json) · [雪坡](../../qa/evidence/ninglu-snow/park.jpg) · [低机位](../../qa/evidence/ninglu-snow/slope.jpg) · [瓢虫](../../qa/evidence/ninglu-snow/ladybug.jpg) · [脚印](../../qa/evidence/ninglu-snow/dog-tracks.jpg) · [岸石](../../qa/evidence/ninglu-snow/shore.jpg)

雪层区分原生地面和台阶高差，跨块共享斜率采样，风车石阶用材质薄雪。生态动物和可捕捉小动物读取雪面，近处落脚按移动距离交替压雪，伙伴和访客动物也写入足迹。两套瓢虫改为爬行，飞虫收腿振翅。叠岸景石按六块低石碰撞，树枝不承重。移除八环跑酷、入口及新日常，旧纪录兼容保留。

本地生产包 `home-BE1M453G.js`。全量测试通过 2681 项，最后调整雪面法线和压痕色差后复跑相关 39 项通过。类型、构建、双语和目录检查通过。独立无头 Chrome 禁用指针锁，运行 `python scripts/qa-ninglu-snow.py` 检查横竖屏 F1、雪面落脚和入湖。待玩家确认雪坡、脚印及入水手感，未测手机真机，未发布。

## 2026-12-13 · 四津岛东钟港主锚滨水集市

[任务卡](../../tasks/cards/east-quay-market.md) · [改前](../../qa/evidence/east-quay-market/before-port.jpg) · [改后](../../qa/evidence/east-quay-market/after-port.jpg) · [落地](../../qa/evidence/east-quay-market/after-arrival.jpg) · [钟楼](../../qa/evidence/east-quay-market/after-clock.jpg) · [夜市](../../qa/evidence/east-quay-market/after-night.jpg) · [移动记录](../../qa/evidence/east-quay-market/walk.json)

四津岛东钟港主锚与上层码头之间已铺设镶边石路，原地形和码头共用铺装函数，无额外地板。广场新增钟楼、环形花坛、14 个货摊、9 组茶座、树池、候船拱廊与灯串。14 名摊主和 14 名街坊沿用岛上人物模型和散步动作。新增摊位仅作环境演出，无交易。传送落点、邮局、工坊、上船台阶和角色逻辑保留。固定设施随外岛加载和卸载，落地镜头前留空。

生产包 `home-CpJAdwZ8.js`。类型检查、构建、双语及目录检查通过。全量复测 2,676 项通过，调整花坛及夜间补光后另跑 11 项相关测试通过。用 `python scripts/qa-east-quay-market.py after --night` 独立无头复拍，禁用指针锁，检查横竖屏 F1 与主锚经摊街至下层码头的胶囊移动。下一步由玩家确认入港视线、摊位密度和夜景，手机真机帧率未测。

## 2026-12-13 · 四津岛东钟港动物精修

[任务卡](../../tasks/cards/four-fauna.md)覆盖东钟港草地 17 种和潮池 12 种。草地重做体型、五官、毛色和羽翼。按实际移动和转角驱动抬脚与落脚，按物种分别处理停留、觅食、警觉、退让、滑翔和漂流。潮池沿用玻璃岛的海兽和蟹等模型，调整灰海豹，补做龙虾、长棘海胆，底栖动物顺应海床坡度。保留图鉴、奖励、引导和存档，不改角色、关卡与操作。

生产包 home-jtuYK1W_.js。全量 npm test 2676 项通过，末轮调整低头角度、潮池贴坡和远近步态同步后，复跑动物、导航与生态相关 34 项通过。npm run check、build、i18n:check、catalog:check 通过。独立无头 Chrome 禁用指针锁，从本地生产包读取资源，六种草地样本均完成图鉴观察，斑马两次远近切换保留行为实例，龙虾和海胆水下贴坡。下一步由玩家在东钟港外侧草地和南面潮池确认造型、步态与反应距离。

[29 种模型总览](../../qa/evidence/four-fauna/gallery.jpg) · [斑马动作](../../qa/evidence/four-fauna/walk.mp4) · [非洲象](../../qa/evidence/four-fauna/elephant.jpg) · [猛犸](../../qa/evidence/four-fauna/woolly-mammoth.jpg) · [龙虾](../../qa/evidence/four-fauna/lobster.jpg) · [实测记录](../../qa/evidence/four-fauna/run.json)

## 2026-12-13 · 传送加载门控：等待完整场景、远景与着色器预热完毕再揭幕

针对玩家反馈“传送加载动画结束过早、进图后大片地形与建筑才陆续弹出”的问题，排查确认三处根因：(1) 原逻辑只等落点脚下 `floor !== null` 就揭幕，未等全岛地貌分块、远景（horizon）、草地、植被精度包以及水晶宫 `palace.bin.gz` / `palace-light.gz` 下载并组装完成；(2) [stream-warmup.ts](../../src/home/render/stream-warmup.ts) 在常规状态下按 `1.6 ms/帧` 限速预热着色器与 GPU 网格，导致揭幕后大量着色器才逐帧编译；(3) [atlas.ts](../../src/world-atlas/travel/atlas.ts) 在异步 `load()` 返回后立即淡出加载界面，未先跑帧预热着色器与首帧稳态。

本次修复：
1. 在 [cangque/island.ts](../../src/home/islands/cangque/island.ts)、[outer/island.ts](../../src/home/islands/outer/island.ts)、[glass/island.ts](../../src/home/islands/glass/island.ts)、[glass/exhibition.ts](../../src/home/islands/glass/exhibition.ts) 与 [voyage-islands.ts](../../src/home/voyage-islands.ts) 新增 `sceneReady()`、`flushImmediate()` 与真实 `loadingProgress()`，严格等待清零全部目标地块/地形/远景/植被分包/草地网格及水晶宫主体与夜景包，同时修复 `OuterIsland` 植被 `batch.pending` 未在加载完成/失败后清理导致误判未就绪的问题。
2. 在 [stream-warmup.ts](../../src/home/render/stream-warmup.ts) 与 [pipeline.ts](../../src/home/render/pipeline.ts) 新增 `setTravelWarmup(on)`（传送遮罩期间将每帧着色器编译预算提至 `28 ms`、单帧批量上限提至 24）与 `streamBusy` 状态查询。
3. 在 [ocean-adventure.ts](../../src/home/ocean-adventure.ts) 与 [atlas.ts](../../src/world-atlas/travel/atlas.ts) 改为两阶段门控：阶段一等 `sceneReady && 地面落点有效` 并实时驱动加载进度条；阶段二在遮罩背后落位并切到目标机位，调用 `prepareScenePrograms()` / `compile`，继续跑实帧直到 `sceneReady && !streamBusy` 且连续 3 帧稳态后再揭幕（并带安全兜底防死等）。同步在 [phrases.ts](../../src/i18n/phrases.ts) 补齐阶段提示双语词条。

生产构建 `home-BfQPfehK.js` 已更新至 5180。`npm run check`、`npm run i18n:check`（979 项）、`npm run catalog:check`、15 项相关单元测试与 `npm run build` 全部通过。独立无头浏览器（零额外等待、在遮罩消失瞬间立即截屏）验证沧阙（8.3s）、亚特兰蒂斯（3.8s）、水晶宫（4.8s）、四津（3.1s）与世界地图册北京全部 `sceneReady: true`、无大片弹出与报错；证据见 [沧阙瞬时揭幕](../../qa/evidence/travel-and-anchors/09-arrive-cangque-instant.jpg) · [亚特兰蒂斯瞬时揭幕](../../qa/evidence/travel-and-anchors/10-arrive-atlantis-instant.jpg) · [水晶宫瞬时揭幕](../../qa/evidence/travel-and-anchors/11-arrive-palace-instant.jpg) · [四津瞬时揭幕](../../qa/evidence/travel-and-anchors/13-arrive-four-harbors-instant.jpg) · [北京瞬时揭幕](../../qa/evidence/travel-and-anchors/12-arrive-beijing-instant.jpg)。下一步待玩家刷新 5180 实机试玩确认传送节奏与零弹出观感。

## 2026-12-13 · 修复凝露岛风车公园八环嵌入地面

针对玩家反馈凝露岛环形跑酷圆圈嵌入地里的问题，定位根因在 [park.ts](../../src/zones/park.ts)：圆环几何外半径为 `1.50 m`（`radius = 1.4, tube = 0.1`），但环中心被写死在 `z.ground(x, zz) + 1.08`，导致全部 8 个圆环底部埋入地形约 `0.42 m`（另叠加斜坡起伏）。此前压低环心是因为穿环判定仅检测 `y + 0.3` 单点到环心距离。

在 [park.ts](../../src/zones/park.ts) 新增 `parkRingCenterY()` 与 `crossedParkRing()`：沿每个圆环下半圆全弧面与管壁厚度（绕 `yaw` 旋转）采样解析地表与 1 m 地形单元双对角三角剖分上界，将圆环整体抬升至最低外缘稳定悬离地表 `0.12 m`（并标记 `skipHeightBake = true`）；同步在穿环判定中按史莱姆竖直体高区间 `[footY, footY + 0.68]` 取距环心最近点，保留双向穿环、原地普通移动即可通关、偏心走线与跳跃穿环，同时严格排除环外绕行与越顶飞过。在 [park-steps.test.ts](../../tests/park-steps.test.ts) 补齐全部 8 环顶点级地形/三角网格净空与多场景穿环单元测试。

生产包 `home-lMrFp36a.js` 已就绪于 5180。`npm run check`、`npm run i18n:check`（978 项）、`npm run catalog:check`、`npm run build` 与全量 `npm test`（2,670 / 2,670 项）全部通过。独立无头浏览器（禁用指针锁）实测全部 8 环最小地形间隙与 125 条向下射线渲染网格间隙均为 `0.120–0.126 m`（零嵌入），正中（27.103 s）及左右偏心 `±0.55 m`（26.518 s）均无需跳跃完成全程，横竖屏 F1 帮助打开/冻结计时/关闭恢复正常，零页面报错。实机多角度证据见 [二环用户同角](../../qa/evidence/park-rings-clearance/03-ring2-user-angle.jpg) · [二环贴地斜视](../../qa/evidence/park-rings-clearance/04-ring2-low-oblique.jpg) · [起跑一环](../../qa/evidence/park-rings-clearance/01-ring1-normal.jpg) · [一环内史莱姆](../../qa/evidence/park-rings-clearance/10-slime-in-ring1.jpg) · [四环斜视](../../qa/evidence/park-rings-clearance/05-ring4-low-oblique.jpg) · [七环土路常规](../../qa/evidence/park-rings-clearance/07-ring7-road-normal.jpg) · [七环土路低机位](../../qa/evidence/park-rings-clearance/08-ring7-road-low.jpg) · [风车公园远景](../../qa/evidence/park-rings-clearance/09-park-overview.jpg) · [测量记录](../../qa/evidence/park-rings-clearance/run.json)。下一步待玩家刷新 5180 实机确认视觉高度与穿环手感。

## 2026-12-13 · B 键家园手账改为双列分组侧边栏

应玩家反馈（原顶部横向标签挤成滚动条、层级不清），将 B 键手账在 [life-ui.ts](../../src/ui/life-ui.ts)、[ui.css](../../src/ui/ui.css)、[watercolor-theme.css](../../src/ui/watercolor-theme.css)、[journey.css](../../src/journey/journey.css) 与 [phrase-journal.ts](../../src/i18n/phrase-journal.ts) 中重构为左目录右正文的双列布局。

左列侧边栏顶部展示手账标题、繁荣等级与贝壳余额，下方按使用逻辑将 16 个入口归纳为四组：「旅程与日常」（我的旅程、今日日常）、「家园生活」（时光博物苑、稀兽 & 牧场、工坊集市）、「远行见闻」（外海奇遇、八城游记、第九轨、历史人物外链）、「图鉴与收集」（全图鉴、万灵图鉴、凝露鱼谱、生态观察、五卷风物、星球采集物、星球生物），在常规 1280×800 桌面视口下一屏完整露出且支持独立滚动与位置记忆；右列固定显示当前分页标题、一句话功能说明与 `[B] 合上 / ✕` 按钮，所有子分页（含「我的旅程」二级页签、万灵图鉴、外海奇遇、五卷风物等）统一挂载至右侧正文区并消除双层嵌套滚动。打开手账时同步隐藏两侧 HUD 避免压边；钓鱼浮窗模式保持单列不遮挡水面；手机横屏保留双列、超窄竖屏切换为紧凑顶部横滑分组条。

终版生产包 `home-BcNO9IrB.js` 已生成。`npm run check`、`npm run i18n:check`（978 项）、`npm run build` 全部通过；全量 `npm test` 跑完 2,664 项（2,663 通过，唯独 `watercolor-ui.test.ts` 拦截外链箭头字符 `↗`），将其替换为纯矢量内联 SVG 后复跑 `watercolor-ui.test.ts` 与新增双列结构断言的 `ui-pointer-state.test.ts`（6/6 通过）。独立无头浏览器（禁用指针锁）验证桌面中/英文 16 项一屏完整可见、全 15 个内置分页切换与关闭、以及 844×390 横屏与 390×844 竖屏布局，零页面报错。实机截图见 [英文旅程](../../qa/evidence/journal-sidebar/01-desktop-en-journey.jpg) · [中文旅程](../../qa/evidence/journal-sidebar/03-desktop-zh-journey.jpg) · [中文全图鉴](../../qa/evidence/journal-sidebar/05-desktop-zh-codex.jpg) · [横屏双列](../../qa/evidence/journal-sidebar/06-landscape-zh.jpg) · [竖屏适配](../../qa/evidence/journal-sidebar/07-portrait-zh.jpg) · [测量记录](../../qa/evidence/journal-sidebar/run.json)。下一步由玩家刷新试玩确认双列手账的分组逻辑与观感。

## 2026-12-13 · 修复运动场与泳池地面普通移动无湿痕

排查确认并非球场双层几何冲突（五处场馆顶面与碰撞盒均在 `y = 0.79`，草地与土路在 `y = 0.65`），根因在 [surface.ts](../../src/slime/surface.ts) 两处叠加：一是 `scaleKey` 在 `spread <= 0.5` 及空中伞形滑翔时仍共用 `blob` 缓存且单调递增，移动中按 C 摊开收起或开伞会把 `high:1:blob` 永久抬升到 `cellScale = 1.749`（`cell ≈ 0.049 m`）；二是地板裁剪直接将 `wy < g - 0.004` 的体素硬置零，当体素层刚好落在 `g - 0.004` 下方几毫米时（如 `y = 0.79` 在 `cell ≈ 0.049` 或 `y = 0.672 / 0.708` 在默认精度下），Marching Cubes 底面会被抬升至 `g + 0.003` 以上，错过 [contact.ts](../../src/slime/contact.ts) 的 `floor + 0.002` 截面，导致平时走路无痕，仅跳起落地压低或按 C 走薄片路径时偶现/出现。

在 [surface.ts](../../src/slime/surface.ts) 将 `scaleKey` 按 `sheet`（`spread > 0.01`）/ `blob`（着地）/ `air`（离地）分桶，并将地板下方紧邻 `cut = g - 0.004` 的体素层改为按亚体素线性插值裁剪，使着地网格底面在任意地表高度与体素步长下稳定贴合 `g - 0.004` 且不影响空中零接触判定；在 [core.test.ts](../../tests/core.test.ts) 补入高台球场摊开恢复及多高度回归测试。

生产包 `home-NrnbqEep.js` 已更新至 5180。`npm run check`、`npm run i18n:check`（930 项）、`npm run build` 与全量 `npm test`（2,664 项）全部通过。独立无头浏览器实测移动中按 C 摊开收起后，篮球场（35/35）、足球场（35/35）与泳池地面（23/23）均正常留下连续湿痕；202 组不同地板高度扫频 0 漏判、空中 0 误触。实机截图见 [篮球场](../../qa/evidence/sports-court-trail/basketball.jpg) · [足球场](../../qa/evidence/sports-court-trail/football.jpg) · [泳池地面](../../qa/evidence/sports-court-trail/pool-deck.jpg) · [测量记录](../../qa/evidence/sports-court-trail/run.json)。下一步由玩家刷新 5180 试玩确认球场与泳池地面痕迹表现。

## 2026-12-13 · 传送信标碰撞、大地图加载画卷、中国八城漂浮块与上海布局修复

针对玩家反馈的四项问题完成全链路修复与实机验收：
1. **传送信标碰撞与 NPC 避让**：新增共享碰撞生成器 [colliders.ts](../../src/world-atlas/anchors/colliders.ts)，为六岛 22 处（[anchor-field.ts](../../src/home/anchor-field.ts)、[game.ts](../../src/game/game.ts)）及世界地图册五卷 40 区（[terrain.ts](../../src/world-atlas/collision/terrain.ts)）的全部主/子信标补齐底座、中心柱、双侧晶灯柱与后半圈石坛立体碰撞（同时保持前方着陆点净空）。在 [home.ts](../../src/world-atlas/gameplay/home.ts) 将当前地区信标接入五卷行人避让；在 [score.ts](../../src/home/islands/glass/score.ts)、[stroll.ts](../../src/home/islands/glass/stroll.ts)、[people.ts](../../src/home/islands/glass/holiday/people.ts) 将水晶宫岛守灯人诺拉移至栈桥右侧安全位 `[3.9, 1.1, 84.5]`（距主信标 4.83m）并为双岛栈桥游客加入信标避让。
2. **外海岛屿与五卷传送加载画卷**：用 Nano Banana 为全部 11 张大地图（凝露港、沧阙岛、亚特兰蒂斯、四津嘉年华、水晶宫岛、悬崖城堡岛与世界地图册五卷）制作专属 16:9 绘本水彩风景背景，优化存放在 `public/assets/travel-bg/`。新增统一双语传送加载界面 [travel-loading.ts](../../src/ui/travel-loading.ts)（含缓推 Ken Burns 动效、旋转金色星盘、风物副标、流光进度条、抵达柔光与 Esc/按钮取消），接入外海岛屿传送（[ocean-adventure.ts](../../src/home/ocean-adventure.ts)，先渲染 2 帧加载画面再同步岛屿流式地形，消除原地卡死观感）与五卷传送（[atlas.ts](../../src/world-atlas/travel/atlas.ts)）。
3. **北京、济南等地图漂浮粗糙块清理**：定位根因为 [curios.ts](../../src/world-atlas/china/curios.ts) 的 `Parade` 沿中国八城路线每 28 米生成的双块扁方块 V 形漂浮集群，已彻底移除；同步精修 [life.ts](../../src/world-atlas/china/life.ts) 中北京白鸽、济南纸船与深圳纸飞机的低精度方块造型。
4. **上海外滩建筑占道与信标穿模修复**：将 [layout.ts](../../src/world-atlas/china/layout.ts) 中原横跨外滩机动车道的滨江候船室与外滩咖啡馆移入宽敞滨江人行步道 `[1128.5, 3.24, -189]` 与 `[1110, 3.24, -297]`（距机动车道 > 4m、距江堤 > 3m）；更新 [anchor-sites.ts](../../src/world-atlas/core/anchor-sites.ts) 的上海及重庆主信标落点，并在 [terrain.ts](../../src/world-atlas/collision/terrain.ts) 的 `Terrain.place()` 自动避开中国八城 `chinaBlocks` 建筑占地。

生产构建 `home-CHhchz13.js`（已同步补修大/小信标 U 形石坛双侧前伸钳角旋转碰撞盒、软体包络裕量及 `stepUp: false / climbable: false` 与启动立即同步）、`npm run check`、`npm run i18n:check`（978 项）、`npm run catalog:check` 与新增回归 [travel-and-anchors-fix.test.ts](../../tests/travel-and-anchors-fix.test.ts) 通过。独立无头浏览器实机证据见 [凝露港信标碰撞](../../qa/evidence/travel-and-anchors/01-home-anchor-collision.jpg) · [小信标前钳角碰撞](../../qa/evidence/travel-and-anchors/08-small-beacon-front-arm.jpg) · [水晶宫加载画卷](../../qa/evidence/travel-and-anchors/02-island-loading-crystal-palace.jpg) · [水晶宫诺拉与信标](../../qa/evidence/travel-and-anchors/03-crystal-palace-nora-anchor.jpg) · [北京加载画卷](../../qa/evidence/travel-and-anchors/04-atlas-loading-beijing.jpg) · [北京广场清理](../../qa/evidence/travel-and-anchors/05-beijing-clean-plaza.jpg) · [上海传送抵达](../../qa/evidence/travel-and-anchors/06-shanghai-gate-arrival.jpg) · [上海外滩俯瞰](../../qa/evidence/travel-and-anchors/07-shanghai-bund-overview.jpg)。下一步待玩家实机试玩确认画面与手感。

## 2026-12-13 · 风史莱姆长按空格上升气流与变伞升空

应玩家需求，在 [umbrella.ts](../../src/slime/umbrella.ts)、[updraft-vfx.ts](../../src/slime/updraft-vfx.ts)、[character.ts](../../src/slime/character.ts)、[effects.ts](../../src/audio/effects.ts)、[game.ts](../../src/game/game.ts)、触屏跳跃按钮（[controls.ts](../../src/home/forms/controls.ts) / [island.ts](../../src/home/forms/island.ts)）与星球移动（[world.ts](../../src/star/world.ts) / [travel.ts](../../src/star/travel.ts) / [body.ts](../../src/star/body.ts)）接入风史莱姆（属性 1）特有的「长按空格 → 向上气流视觉 → 变伞飞起」技能，并同步中英文 F1 帮助与操作提示。

机制细节：仅风史莱姆（`element === 1`）按住空格（或触屏长按跳跃键）离地满 0.16s 先唤起螺旋上升气流（4 股双端收尖螺旋风带 + 2 层错高涡环 + 6 条弧形上升流线 + 螺旋上升空气微粒，layer 1 预乘透明无深度冲突），满 0.28s 史莱姆舒展成伞并平滑加速至 5.2 m/s 向上飞行；松开空格或空中切换为其他属性后气流平滑消散并转入普通伞形滑翔（-1.8 m/s），风属性滑翔中再次长按可继续拔高，轻点空格收拢，落地/贴墙/入水/冲刺自动收拢。其他五种属性保持原有二段跳与空中第三次按空格开伞滑翔，不可触发上升气流升空。

生产包 `home-NrnbqEep.js` 已在 5180 验证。`npm run check`、`npm run i18n:check`（930 项）、`npm run build` 通过；全量 `npm test`（2,663 项）在视觉与风属性门控微调前全过，终版改动后复跑 `slime-ue-feel.test.ts` 与 `star-travel.test.ts` 共 21 项通过。独立无头浏览器禁用指针锁验证水/火/雷/暗/物五种非风属性均无法触发气流升空，风属性起风、变伞升空、空中切水停流转滑翔、短按收伞及中英文横竖屏 F1 帮助全部通过，零页面报错。实机截图见 [起风蓄流](../../qa/evidence/umbrella-updraft/01-updraft-charge.jpg) · [主视角升空](../../qa/evidence/umbrella-updraft/02-umbrella-flight-main.jpg) · [低角仰视](../../qa/evidence/umbrella-updraft/03-umbrella-flight-low.jpg) · [远景](../../qa/evidence/umbrella-updraft/04-umbrella-flight-far.jpg) · [切水转滑翔](../../qa/evidence/umbrella-updraft/05-switched-water-glide.jpg)。下一步由玩家在 5180 实机试玩确认画面与手感（手机真机未测）。

## 2026-12-13 · 家园林缘碰撞、梯子和水岸

[任务卡](../../tasks/cards/home-water-forest.md)。只读核对玩家暂停的林缘画面。红亭西侧 x=-30 的陡坎改为 6 米过渡，原生地表按渲染三角形取高，家园运动增加实地托底与坠落恢复。镜湖北岸亭子接入实心亭基和六级台阶，排除屋檐烘焙造成的入口阻挡。游泳保留入侵队伍与已开战的状态。树屋、滑梯、泳池两处梯子复用史莱姆贴壁操作，支持停留、上下、登台和跳离。中英文帮助已更新。

生产包 home-Dk3AJZsN。check、build、i18n:check、catalog:check 通过，仍有大分包警告。全量 2661 项通过，启动于最后屋檐修正前，修正后另跑 66 项相关回归通过。5180 上用 python -X utf8 scripts/qa-home-water-forest.py 和 --en 独立无头临时档复测。四处梯子均可往返，树屋跳离通过。键盘和点击打开帮助后可回到游戏。32 组直跑均未穿地，31 组越界，z=60 向西 16 毫秒一组未抵达分界。8 组斜跳和冲刺均跨过 x=-30。坡面、石阶和亭内 189 条射线全命中。观察与开战后各往返水岸，保留同一队伍，延后出招核对双方血量未重置。

[测量](../../qa/evidence/home-water-forest/run.json) · [树屋](../../qa/evidence/home-water-forest/ladder-1.jpg) · [登台](../../qa/evidence/home-water-forest/deck.jpg) · [草坡近景](../../qa/evidence/home-water-forest/slope-low.jpg) · [远景](../../qa/evidence/home-water-forest/slope-far.jpg) · [亭子](../../qa/evidence/home-water-forest/pavilion.jpg) · [低机位](../../qa/evidence/home-water-forest/pavilion-low.jpg) · [入水](../../qa/evidence/home-water-forest/fightWater.jpg) · [回岸](../../qa/evidence/home-water-forest/fightLand.jpg)。下一步由玩家复核视觉与操作手感，手机真机未测。

## 2026-12-13 · 入侵落脚续修

沿用 tasks/cards/wild-encounter.md。近身 15 米内的 74 种地面怪物按真实位移和转角预判落脚，支撑脚保持位置与朝向，停步时依次收脚。动画采样前还原姿态。星球切换局部坐标时按世界坐标计算，避免支撑脚重复平移。22 种脚悬空、23 种无相应脚骨，沿用原动作。战斗规则、战宠、存档和远景未改。

五分钟时已留阶段记录，之后补齐实景与完整回归。生产包 home-BlINFEE7。npm test 全部 2657 项通过，启动于最后一次星球坐标修正前。修正后重新跑入侵 18 项、check、build、i18n:check、catalog:check 和 119 个真实模型探针，均通过。构建仍有既有分包告警。测试包含父节点平移旋转、原地收脚和出招释放。

[半速实录](../../qa/evidence/encounter/gait/half-speed.mp4) · [湖边迎战截图](../../qa/evidence/encounter/gait/daily-9.jpg) · [测量记录与复测命令](../../qa/evidence/encounter/gait/README.md)。入侵点会在靠近后按地形调整，脚本已改从干地进入。12 月 13 日自然阵容与两段指定近景共 100 次连续支撑采样，脚骨水平位移均小于 0.01 毫米。八种短腿横移转向的落脚帧平均水平位移由上轮 54.58 降至 7.57 毫米，持续支撑平均 0.10 毫米。24 Hz 极速冲刺仍有明显跨帧摆动，斜坡贴地、连续球面实景、手机表现和视觉手感待玩家复核。

## 2026-12-12 · 每日入侵怪物滑步，限时五分钟的阶段记录

沿用 tasks/cards/wild-encounter.md。在 src/invasion/field-steps.ts、actor.ts、battle.ts 增加近身落脚修正。15 米内按实际移动距离与转角累计步幅，两侧交替摆腿，支撑期保留脚的空间位置和朝向，通过两段骨骼解算屈膝。适配普通腿、螳螂长足、兽爪与双足。主动出招、受击、战宠、远景与不接地的骨骼未应用。星球换坐标时重置步态，球面连续换坐标尚待专测。

生产包 home-0phcb_ck。npm run check、build、i18n:check、catalog:check 和 tests/invasion-encounter.test.ts 九项通过，构建有既有分包告警。按五分钟时限未跑完整 npm test。实景见 [入侵现场](../../qa/evidence/encounter/steps-14.jpg)，[骨架探针](../../qa/evidence/encounter/steps-audit.txt) 对 119 种入侵模型加一个 gull 检查，74 种符合近地脚骨条件。每种横向移动叠加转向采样 100 帧，末行字段依次为脚数、静态脚高、腿长、未修正全周期平均位移、修正后支撑期平均位移和最大位移、最大抬脚量，单位米。两种统计区间不同，不用于计算改善百分比。

未完成。jade、daisy、travertine、mercury、mars、new-orleans、indonesia、stoat 的首脚支撑期样本平均位移仍大于 1.2 厘米，含换脚当帧。下次先拆分换脚帧和持续支撑帧，再测短腿步幅、停步衔接、地形与实际围攻。剩余 45 种按悬空或未识别脚骨跳过，需逐类确认。补完整测试、手机性能和玩家视觉验收。

## 2026-12-12 · 移动端固定史莱姆与自动画质

手机和平板跳过流体，自动画质目标 30 FPS。电脑保留原版。生产构建和 2656 项测试通过，出生点及水晶宫首次转向有长帧。按用户要求结束长测，真机流畅度、发热和手感待玩家复核。[技术报告](../../tasks/reports/mobile-performance.md) · [试玩](http://127.0.0.1:5180/?date=0925) · [备用](http://127.0.0.1:5190/?date=0925)

## 2026-12-12 · 风车步道、地面八环与三位访客转身

[任务卡](../../tasks/cards/park-steps.md) · [报告](../../tasks/reports/park-steps.md) · [机位与转身视频](../../qa/evidence/park-steps/index.html)

移除风车旁预设茶馆和占位，计时八环移到蘑菇外侧和台阶前的地面，F1 暂停计时。湫比、糯糯、妮儿待机时先转头，再交替抬脚和换重心。原版史莱姆用前进和转向可完成全程，脚本计时 27.10 秒。横竖屏帮助各模拟停留 61 秒后继续。三套角色在约 120° 转身中分别测到左右脚抬起约 11 厘米。独立无头生产包 home-CBVmct-o，后续 home-CvFQL7AH 英文界面偏心走线也已通过。下一步由玩家确认视觉和手感，未测实体手机。

## 2026-12-12 · 六岛、五卷和星球的草甸远景

修复凝露岛运动场越过旧岛边界后地表补色消失。近草保留拨草，远处共用八种交叉草簇与动态地表。五卷改构建适配层，球面改切向草簇和三向投影。独立无头复查六岛、40 地区与 30 颗星球，保留迁移、扩建地、生态区、天气及四档画质证据。四项项目检查通过，2,645 项测试通过。风车丘中、高画质各三轮合并在目标内，个别轮次有超出。下一步由用户确认草色、斜视轮廓和切换手感，手机性能待实测。

[实机对照](../../qa/evidence/meadow-distance/index.html) · [录像](../../qa/evidence/meadow-distance/after/zoom.mp4) · [报告和性能记录](../../tasks/reports/meadow-distance.md)

## 2026-12-12 · 全阵容贴身围攻复核

[95 组实机图和明细](../../qa/evidence/encounter/index.html) · [15 秒对照片](../../qa/evidence/encounter/close-combat.mp4)。所有 119 种魔物均有移动与出招记录，正式场景 48,450 帧，额外贴边测试 21 组共 29 轮、13,260 帧。最小正分离间隙分别约 0.337 和 0.237 米。北京与印度尼西亚首次加载超时后单独重跑通过。未检测到连续折返、短时动作切回或竖直反复跳变。报告确认 95 张截图可解码、链接目标均存在。测试按脚本控场，不代表玩家实战通关或全地形保证。

沿用 `tasks/cards/wild-encounter.md`。原来只测静止半径，翡翠镰螳在原比例下的水平伸展从静止时约 2.34 米增至重击时约 4.01 米。使用每条野外动作的 33 个采样姿态重新计算占地，受阻时优先延续切向移动，限制连续反向折返。分层场景按实际步幅阻止在地面与高台之间跳变。球面单独按每只怪物的新位置重采地面，不套用平地台阶限制。

复现步骤见 `scripts/invasion/`。换 GLB 后用 `python scripts/invasion/hulls.py` 生成各骨骼的凸包顶点，`node scripts/invasion/sweep.mjs --write` 更新占地表。构建后用 `python scripts/invasion/crowd.py` 分别接 isles、sea、stars、atlas 运行正式场景。用 `python scripts/invasion/press.py` 加跑贴边测试，接 --reel 录制凝露岛对照短片。最后执行 `python scripts/invasion/crowd-report.py` 汇总离线截图和记录。所有浏览器测试使用独立无头会话、临时档和禁用指针锁。测试脚本控制走位、伤害、狂暴与收尾，结果只代表采样动作与地形。

全量 npm test 通过 2641 项。追加地形和球面修正后，复跑相关测试 58 项，以及 check、build、i18n:check、catalog:check。构建仍有分包循环和体积警告。平地复测与贴边压测使用 home-CcYXP_uK，球面修正后使用 home-aEI2cFdA 重跑星球并补完地图册。未改存档格式、操作和胜利条件。视觉与操作手感留给玩家验收。

## 2026-12-12 · 建造快捷键提示

家园建造打开后，画面中下方有一条和手账同纸色的操作提示。素材库显示 Q / E 旋转、R 缩放、镜头移动，以及「选择编辑」和「自由建房」怎么改样式。积木、扩地、地形、景组、快照、拆除和自由建房会换成对应说明。点「隐藏提示」后只留一枚「显示提示」，选择记在本机。下一步由玩家看位置和字号。

## 2026-12-12 · 野外入侵三敌合战、避让与动作稳定

任务卡 `tasks/cards/wild-encounter.md`。迎战前仍安全。按 F 后主怪与两只小怪同场，错开预警与命中时间，三只退场后再按 F 收服。顶部主怪生命与失衡、底部出战角色生命、小怪头顶血量和读招已接入三类地图。新增环形、扇形、连续落点和支援等行为，限制反复硬直、朝向跳变与步态切换。出生、巡逻、击退、追击和跃进用模型占地约束。换 GLB 后需同步核对 `src/invasion/footprint.ts` 的静态尺寸。夜间补光作用于场上怪物材质，阵亡播放 Down 并消散。

全量 npm test 2638 项通过。后续微调了巡逻、候选站位、预警高度和小屏布局，复跑相关测试 51 项、check、build、i18n:check 和 catalog:check 通过。构建仍有资源体积和分块循环警告。生产包 home-CjUuJ7gG 独立无头、禁用指针锁检查凝露岛、熔晶星和济南，含中英文 F1、竖屏触控避让、六系耗尽与重试、两种击杀顺序和收服。凝露岛开局站定首击掉 125 血，同一招右键完美闪避后保持 950/950 并成功接反击。三地逐帧记录中未出现占地范围相交。

证据见 [夜战](../../qa/evidence/encounter/home-fight.jpg)、[闪避](../../qa/evidence/encounter/home-evade.jpg)、[竖屏](../../qa/evidence/encounter/io-phone.jpg) 和 [9 秒无声演示](../../qa/evidence/encounter/encounter.mp4)。复查用 `python scripts/invasion/encounter.py home io jinan`，另用 `home --evade`、`home --film`。测试加速致命伤与团灭，录像不代表正常通关时间。119 种已查配置，未逐只实战检查极限展翅、长尾和狭窄地形，待玩家验收。

## 2026-12-12 · 帮助按键条

寻访与幻形那一排按键已有英文：读地标、走近邀战、长按与轻按 Tab、人形重击。其余帮助章节的按键条也核对过，英文里不再留中文。请刷新 http://127.0.0.1:5180/ ，按 F1 打开 Forms and visits。

## 2026-12-12 · 积木页剩余中文

建造模式的积木页补上绘本染色、蓝图数量、存为蓝图和底部搭建说明。积木名本身原先已是英文。请刷新 http://127.0.0.1:5180/ ，打开建造后点 Blocks。

## 2026-12-12 · 扩建选地已有英文

家园建造的扩建全图：标题、指北、图例、选地说明、已选块数、合计面积和取消按钮会显示英文。地块名如镜湖北岸、风车东坡也会译。请刷新 http://127.0.0.1:5180/ ，打开建造后点 Expand。

## 2026-12-12 · 群岛陆地追踪标记

[任务卡](../../tasks/cards/route-glints.md) · [草地实走](../../qa/evidence/route-glints/walk.mp4) · [广场改前](../../qa/evidence/route-glints/before.jpg) · [改后](../../qa/evidence/route-glints/road.jpg) · [水岸](../../qa/evidence/route-glints/pier.jpg)

陆地追踪改为浅金双翼和薄荷色星芒，宽 0.44 米，间距 2.96 米，前方 7 至 15 米渐隐，支持减少动态效果。保留航海箭头与原路线计算。5180、5190 已提供 home-Bf5Iqice。全量测试 2634 项通过，最终构建另验地图相关 7 项、类型、双语、目录、独立无头昼夜草地及石板、横竖屏、取消与到达。画面待玩家确认。

## 2026-12-12 · 六相共鸣

六系与三幻形已接入空中二连、落地结算、一次性反击与姿态反馈。生产包 home-C1c91iDR 在 5180、5190 可玩。改动范围见[任务卡](../../tasks/cards/resonance.md)，测试条件及剩余验收见[交付记录](../../tasks/reports/resonance.md)。[本机带声回放](../../qa/evidence/resonance/review.html)保留在本地。
下一步由玩家确认风系追击、水系远攻、物理破盾的画面和操作手感。继续核对复杂地形、全地图不同重力、实机触屏和多人群战性能。

## 2026-12-12 · GitHub 版本整理

以 `773f2da` 为基线汇总两座新岛、五卷探索、历史访客与风物、万灵入侵、自由建房、生态天气以及信标选址和受光。见 [文字更新说明](../releases/2026-12-12.md)。游戏代码沿用通过 2,627 项测试的生产构建，目录检查通过。源码、美术工程和运行时资源一起交付，本地缓存、预览包和验收目录保留在本机。后续重点为手机实测、长时间探索性能和共享分块告警。

## 2026-12-12 · 信标受光

[上海同机位与群岛受光对照](../../qa/evidence/anchor-courts/lighting/index.html) · [技术记录](../../tasks/reports/anchor-courts.md)。地图册金属、石材与珐琅接入各卷场景光照和阴影，群岛使用标准受光材质。保留宝石、环带及底座蓝色发光。构建 home-adWsu9Ba.js，类型、双语、生产构建与 2,627 项测试通过。五卷及凝露港实景抽查完成，14 组滑动对照可读，待玩家确认，手机真机未测。

## 2026-12-12 · 六岛与五卷传送信标

[任务卡](../../tasks/cards/anchor-courts.md) · [实景对照](../../qa/evidence/anchor-courts/index.html) · [技术记录](../../tasks/reports/anchor-courts.md)。182 处完成选址复核和模型更新，76 处移位，群岛子信标补回旧档已奖励的点亮记录。全量 2,626 项通过，九处预览坐标回填后又通过 108 项相关测试、构建、类型、双语与九区实景复查。5180 和 5190 可试玩。下一步由玩家确认外观、手感与自建物附近的落点。真机未测，额外体积检查有五个共享包超限。

## 2026-12-12 · 万灵入侵五档难度与完美闪避

[任务卡](../../tasks/cards/invasion-difficulty.md) · [检查记录与实机图](../../tasks/reports/invasion-difficulty.md)。95 位主怪分档，四位五星访客 70% 以下开始连招。史莱姆和三种幻形判定放宽，按起点与本体确认闪避，保留原地幻影。全量 2,621 项通过，最终草地遮挡微调后 51 项相关测试通过，类型、构建、双语和目录通过。生产版本 home-Dsx3bzoZ.js 在 5180、5190 可用。独立无头验证三种地图、四种形态、键鼠与模拟触屏、五星连招和独立 RPG 两种动态效果。下一步由玩家试玩确认闪避和难度，自动化使用固定落招与加速结算，未做人类胜率测量。

## 2026-12-12 · 画面与帧耗 · 六种天气

追加极致落雪对照。单独跨构建时 P95 16.8 → 33.4 ms，未稳定守住预算。新版同场景交替开关降雪 P95 均 16.8 ms，GPU 中位数约增加 0.13 ms。详见[性能复核](../../qa/evidence/weather-upgrade/performance.html)。

[任务卡](../../tasks/cards/weather-upgrade.md) · [回归记录](../../tasks/reports/weather-upgrade.md) · [实景对照](../../qa/evidence/weather-upgrade/index.html)。港口、六岛和五卷使用分层降水、连续光谱彩虹与天气光照。四十区及六岛共 276 次切换、飞行、入水、室内外、压雪、分身、角色受雨、中英文横竖屏及 F1 回归完成。2,613 项全测通过，5180 与 5190 核对了 home-CI7Us9I6.js。首轮 17/24 组帧耗达标，7 组复测均在目标内。并行负载差异大，不能据此断言所有设备都能保持帧率。下一步由玩家确认明暗背景下雪片、转镜观感和真机手感。

## 2026-12-12 · 自由建房

[任务卡](../../tasks/cards/house-workshop.md) · [技术记录](../../tasks/reports/house-workshop.md) · [36 栋实景](../../qa/evidence/house-workshop/homes.html)。V 面板已接入生成住宅、分层装修、室内行走、星球切平面地基、跨地区蓝图和实付差额结算。36 套样板可从蓝图直接载入。六系 600 套结构回归、40 地区选址与重载、主岛与代表地区和星球行走、30 颗星球地形往返通过。后续由玩家确认画面、手机手感及密集建筑性能。层高、侧翼宽度按栋统一，隔墙采用可调模板，树屋吊桥仍未实现。

## 2026-12-12 · 万灵入侵全地图与 16 位远行访客

[卡](../../tasks/cards/invasion-world.md) · [记录](../../tasks/reports/invasion-world.md) · [本机图册](../../qa/evidence/invasion/field-guide.html)。用户确认翡翠镰螳后授权批量制作，后续要求扩展四类非昆虫。79 位常驻主怪、16 位访客与 24 种共享生态小怪已接入，访客绑定当天常驻首胜，单独结算、手动收服和召唤。95 位主怪已用无头加速战斗验证并留存截图，见 world-audit.json。三日轮换验证覆盖 76 地、228 个位置。整站 2,614 项测试、类型、构建、双语与目录检查通过，性能抽测与限制见技术记录。后续按用户试玩反馈核实自然时长、脚底接触、技能手感和低配置开销。保护区两段材质的 grain 冲突已用独立变量名修正。不动原版史莱姆与已确认海鸥、三地样板资源。


## 2026-12-12 · 三位来客邀战与夜景

[任务卡](../../tasks/cards/island-invite.md) · [技术记录与对照图](../../tasks/reports/island-invite.md)。妮儿、湫比、糯糯的邀战提示跟随头顶，低机位为发梢留空，顶部过窄时改在画面下方显示。三人的材质随日照平滑钳制夜间高光。三人近景、贴地仰视、横竖屏、F 与模拟触屏通过。下一步由玩家确认夜景亮度和真机观感。

## 2026-12-12 · 六色初遇与建造灵感

- [任务卡](../../tasks/cards/first-steps.md)与[回归记录](../../tasks/reports/first-steps.md)。开场试招、兴趣提示、首次记录、称号、伙伴见面、分散建设与四个建造灵感接入。保留历史、角色求解器和个人布局。
- 全测 2614 项通过，专项 25 项通过，类型、构建、双语和目录检查通过。额外的包体检查仍有 4 项超出 60 KB。
- 用独立无头会话回看 [出生广场](../../qa/evidence/first-steps/home-plaza.jpg)、[模拟触屏](../../qa/evidence/first-steps/home-touch-en-portrait.jpg)和五条路线。试玩入口在进度页。下一步由玩家确认提示节奏、建造手感与画面。工作区含并行自由建房、其他玩法和内容变更，勿整批回退。

## 2026-12-12 · 引路海鸥与万灵入侵

[海鸥卡](../../tasks/cards/journey-gull.md)、[入侵卡](../../tasks/cards/invasion.md)、[技术记录](../../tasks/reports/invasion.md)。5180 与 5190 均核对过 `home-O4emq1yV.js`。已取消普通目标的海鸥跟随，只有主动寻宝且没有牧场跟随伙伴才有引路海鸥。无头实测切向飞行与退场通过。海鸥独立模型、五组动画及 [展示页](../../qa/evidence/invasion/gull.html)。凝露岛、熔晶星、济南三地入侵进入技术试玩。用户肯定翡翠镰螳当前 [动作图册](../../qa/evidence/invasion/index.html) 中的模型，其他生物、实景手感、长测和真机触屏仍待确认。按计划不提前扩区。

## 2026-12-12 · 远行与归港

[任务卡](../../tasks/cards/journey.md) 与 [验收记录](../../tasks/reports/journey.md)。已接入全域单目标、B 手账、F1、六项公共建设、四条样板与存档合并。5180 与 5190 已核对生产入口 home-B7jYNss9.js。全量 2,586 项通过，后续旅程专项 8 项通过。临水亭引导已绕过蓝花坛，从出生点到挂铃全程实走通过。原建设区与角色求解器保持原样。下一步由玩家确认新手节奏、展台与居民位置、真机触屏和远行回港的吸引力。辅助定位路线不能用于推断完整实走用时。

## 2026-12-12 · 近岸白沫与全域传送锚点

已收窄群岛浪带、减弱退水白沫并同步飞溅，群岛和地图册的主锚与支锚按光照分别限制材质高光和叠加光效。构建 `home-B8UgfFWC.js`，5180 和 5190 已核对。五项检查通过，全量 2,577 项。独立无头浏览器核对六岛、五卷 40 地区共 182 个模型的夜间参数，另有 12 组同机位对照和逐卷夜景抽查。见 [报告](../../tasks/reports/coast-foam.md) 与 [本地对比页](../../qa/evidence/coast-foam/index.html)。下一步由用户试玩确认，暂无技术阻塞。

## 2026-12-12 · 凝露港六门深窗视差

[新旧横移](../../qa/evidence/portal-relief/comparison.mp4) · [多角度图册](../../qa/evidence/portal-relief/index.html) · [技术记录](../../tasks/reports/portal-relief.md)。六门动画移进共享离屏图集，主体在门后约 1.44 米。指定机位 45° 计入门柱，双分身和翼盾各约露出 41% 和 22%。正反、昼夜、高低画质、贴近穿过、六门聚焦及横竖屏帮助通过。未改入口、角色、碰撞和存档。

home-BKIhmbks.js 已在 5180、5190 核对。全量 2,571 项通过，收尾调整近裁淡出与远拱柔化后 23 项专项、类型、生产构建、双语及目录通过。另有四个既有共享包超出体积检查阈值。下一步由玩家确认侧视遮挡、动作和真机性能。未提交或发布。

## 2026-12-12 · 潜水动物与双岛鱼群

从水晶宫岛或悬崖城堡岛栈桥东侧入水，按 C 或点潜水看新水母与四色鱼群。外海绿海龟、蝠鲼、海鱿和深海鱼等同步精修。可在[九种动物图册](../../qa/evidence/reef-animals/index.html)旋转、暂停，并查看八组对照与动作视频。[专项记录](../../tasks/reports/reef-animals.md)。

home-DbflFmVz.js 已在水晶宫岛复拍。制作中全量 2,571 项通过，收尾海洋与双岛回归 77 项通过。类型、构建、双语、目录通过，四个共享分包仍超限。待玩家确认动作、色彩和真机性能。未提交或发布。

## 2026-12-12 · 凝露港六门第二轮立体造景

针对玩家侧看仍平、缺少动效的反馈，用 27 个关节网格替换平面纹章，门内增加五层拱廊，门前有旋转金环、立体主体和倾斜双星轨道。原玩法、入口与碰撞不变。[实机侧拍与上轮对照](../../qa/evidence/portal-relief/v2/index.html) · [技术报告](../../tasks/reports/portal-relief.md)。home-BvVFNT97.js 已在两个端口验证。全量 2,566 项通过，末次微调后 22 项专项通过，类型、生产构建、双语、目录、昼夜和横竖屏帮助通过。独立体积检查仍有四个已有公共包超限。待玩家确认侧视观感与动作，手机性能待测。未提交或发布。

## 2026-12-12 · 潮下花园

[专项卡](../../tasks/cards/reef-bloom.md) · [实拍与九个旋转模型](../../qa/evidence/reef-bloom/index.html) · [报告](../../tasks/reports/reef-bloom.md)。重制外海和双岛珊瑚、海绵、海草与海底岩面。独立无头复核水下接触、地形扩建与离开回收。编译、双语、目录、2,569 项全量和 60 项专项通过。四个共享包仍超限。未改玩法、玩家、存档。下一步为玩家近摄和低画质设备观感确认。

## 2026-12-12 · 万物有灵第二轮

[总览](../../qa/evidence/living-world/overview.html)、[图册](../../qa/evidence/living-world/index.html)、[报告](../../tasks/reports/living-world.md)。本轮 108 个群岛生态与 90 个星球样本改模。重点核对 013 冠羽、061 胡蜂、067 蝉、116 双髻鲨。单项与总览已重建，新增“只看本轮改模”。独立无头禁指针锁，生产构建近摄三种反馈对象。全量 2565 项通过，末次细调后关联 194 项通过，类型、构建、双语、目录通过。独立分包检查仍有四个存量超限。原版 301–310 沿用留档斜视近照。未重新跑四档性能与全场景，下一步由玩家确认外观。未改玩法、角色求解器与存档。

## 2026-12-12 · 凝露港六门视差纹章

[任务卡](../../tasks/cards/portal-relief.md) · [前后对照与实机运镜](../../qa/evidence/portal-relief/index.html) · [检查记录](../../tasks/reports/portal-relief.md)。六门改用程序绘制的独立图案与共用金色星盘，门面着色器处理视差、投影和高光，移除原门心模型和相交的发光精灵。未改玩法、入口与角色。生产构建 home-C8kCIhe-.js 已在双端口验证，昼夜、聚焦、开合及横竖屏帮助通过。全量 2,564 项通过，最后调光和造型的关联复测 21 项通过，类型、构建、双语和目录通过。额外体积检查仍有 4 个既有公共包超限。下一步由玩家确认画面，手机帧时待测。未提交或发布。

## 2026-12-12 · 五卷人物与车辆自动避让及双岛游客错身

- 新增 `src/world-atlas/collision/vehicles.ts`（`AtlasVehicles`），升级 `src/world-atlas/collision/pedestrians.ts`（`AtlasPedestrians`），通过 `scripts/atlas-build.mjs` 适配层接入五卷全部 40 区（未修改 `upstream/` 只读快照、`src/slime/` 与 `src/game/game.ts`），并同步更新 `traffic.ts`、`reactions.ts`、`home.ts` 与双岛 `src/home/islands/glass/holiday/people.ts`。
- 静态站立人群在打包前执行有界松弛去重叠（保留坐姿/卧姿和地形边界），动态行人按空间哈希执行迎面右侧错身、同向绕行/跟速、避让站立人群/固定访客/玩家/车辆、窄步道换侧回退及步后地形校验硬分离；道路车辆（含 `life.movers` 异速同车道车流、澳洲挂车编组同步、vol4/vol5 独立网格车）实现同向跟驰、路口优先权让行、行人/玩家礼让刹停（自动点亮刹车灯）及摧毁车辆让行兼容；受惊逃跑路径同步避开车辆。
- 新增 `tests/atlas-avoidance.test.ts`（9 项专项回归），独立无头脚本 `scripts/qa-atlas-avoidance.py` 实测北京故宫、上海外滩、纽约路口与日本街区，5,157 组行人采样与 608 组车辆采样穿模均为 0，上海 9 m/s 来车在玩家前 1.85 m 处刹停。实机截图与数据见 `qa/evidence/atlas-avoidance/`。下一步待玩家实机试玩确认穿模消除效果与避让手感。未提交或推送。

## 2026-12-12 · 万物有灵

[任务卡](../../tasks/cards/living-world.md) · [报告](../../tasks/reports/living-world.md) · [图册](../../qa/evidence/living-world/index.html)。本地 home-CwrvwinO.js，两个预览端口已读到此版本。独立角色造型、材料、动画、生态合批、失败重试、星球和外海角色、地图册与战斗补绘已接入。中途全量 2,550 项通过，末版关联 193 项通过。类型、生产、双语、目录、双岛触屏和外海生态旧档回归通过。QA 用独立无头浏览器，证据位于 qa/evidence/living-world。保留基线图，避免用现版覆盖 before。后续优先验水晶宫低中档、各地雨雪、独立每日角色与所有形态入口。已有四个共享分包超限。未改史莱姆求解器、历史、存档与判定，未提交或发布。

## 2026-12-12 · 群岛和五卷地图积雪

[任务卡](../../tasks/cards/snow.md)与[技术记录](../../tasks/reports/snow.md)。共用雪深、32 向轮廓踩踏、雪边、回填、渲染和 Worker 增量已接入。六岛与四十区同点前后测量、程序岛、温室、七池、滑梯、航行返港及中英 F1 有[无头实机记录](../../qa/evidence/snow/index.html)。根据玩家截图分离地面积雪与模型碰撞，亭顶、锅台、蘑菇、传送门和摊位的异常高位采样均归零，见[六机位对照](../../qa/evidence/snow/roofs.html)。过滤后六岛、五卷 40 区含广州四次复测均测到同点下陷。已隔离原景车辆计数与车辆控制器命名冲突，最终构建 home-1xvy3e18.js。后续重点核对复杂檐下、台阶边缘、低档轮廓、实机负载及玩家手感。未更改角色数值、上游原景或存档结构。

## 2026-12-12 · 水晶宫岛与悬崖城堡岛动物精修

[任务卡](../../tasks/cards/glass-fauna.md) · [实机对照](../../qa/evidence/glass-fauna/index.html) · [机位与检查](../../tasks/reports/glass-fauna.md)

升级 11 种动物的近景模型、分级显示、材质和动作，其余 5 处观察对象沿用生态模型。正式构建 home-COFnHKmy.js 独立无头复测两岛各 8 条观察、救助、两场庆典、装饰和徽章。类型、全量 2,543 项、末版专项 29 项、构建、双语、目录通过。额外检查仍有四个既有共用包超限。待玩家看西林松鼠、东园蝶群、栈桥海鸥和海豹湾，手机帧时未测。未提交或发布。

## 2026-12-12 · 太和殿远景闪纹与五卷建筑碰撞

[任务卡](../../tasks/cards/atlas-mesh-contact.md) · [晴天对照、长廊实走与 40 区清单](../../qa/evidence/world-atlas/mesh-contact/index.html) · [技术记录](../../tasks/reports/atlas-mesh-contact.md)

第三卷移除与屋坡交叠的细管，将瓦垄与隔扇细格按像素过滤。五卷补入静态细节、建筑实例与独立地标碰撞。160 处落点支撑和 278 处射线抽查通过，牌坊另做双向复测，广州寻光支锚自动避障移约 11 米。北京实走台基与红墙、横竖屏 F1 通过。全量 2,526 项、专项 22 项、类型、构建、双语及目录检查通过，额外体积检查仍有四个共用分包超限。下一步由玩家确认远景与贴墙手感，手机和密集区碰撞重建耗时待测。未提交或发布。

## 2026-12-12 · 花园来客与海风假日

- 已在 glass-life、glass-gardens 和原夜曲上叠加双岛生活。宫岛总人数 36，城堡 32，含原角色。M 传送花园港或海浴港，F 互动，B → 生态观察 → 两岛生活手记，F1 查步骤。没有改动角色求解器、海洋系统和史料。
- [专项任务卡](../../tasks/cards/glass-holiday.md) · [报告](../../tasks/reports/glass-holiday.md) · [拖动对照与视频](../../qa/evidence/glass-holiday/index.html)。生产构建 home-DNCdKqmu.js。全量 2,522 通过，最后倒木材质和造型调整后 27 项专项、双岛全收集和庆典回归通过，类型、构建、双语、目录通过。额外技能 lint 仍有四个共享包体积提示。
- 下一步请玩家确认画面与手感。重点看自然步行发现间距、拥挤时错身、泳客和排球、树洞与海豹引导。尚未做真机和全程人工驾驶，细节见报告。工作区仍有并行改动，未提交。

## 2026-12-12 · 两岛草甸、植被模型与游客动作

- [任务卡](../../tasks/cards/glass-life.md) · [验收记录](../../tasks/reports/glass-life.md) · [本机对比与录像](../../qa/evidence/glass-life/index.html)。M 选水晶宫岛花园港、悬崖城堡岛海浴港。凝露港草甸、树木和花灌木与建造模式柳树、棕榈、蕨类接入，保留既有园林。游客换装骨骼动画、驻足、挥手、注视和恢复行走，乐手增加表演动作。
- 已验证 home-BL7qNnTV.js，兼容假日任务 36 / 32 人名单。独立无头实机抽查两岛、压草、离岛释放、中英 F1、花园夜曲。全量 2516 项通过，名单合并后另跑专项 16 项。并行假日任务随后新增源码的检查情况见报告。下一步由玩家确认树下近景和互动手感，手机性能待实测。

## 2026-12-12 · 两岛植被、建筑与光影

[任务卡](../../tasks/cards/glass-gardens.md) · [两岛相册](../../qa/evidence/glass-gardens/index.html) · [技术与性能记录](../../tasks/reports/glass-gardens.md)

改动集中在 src/home/islands/glass。水晶宫和悬崖城堡的可编辑工程分别在 art/palace 和 art/cliff，共用 fabric.py。需先保留手动修改再烘焙。花园港、海浴港、花园夜曲、七池和滑梯沿原入口试玩。留存构建 home-BNWIp48m.js，2,511 项测试、类型、生产构建、双语及目录检查通过。四档对照 7/8 组达标，悬崖城堡高档 P95 增加 24.5%，待整合并行的 glass-life 另测。额外体积扫描有四个既有共用分包超限。下一步由玩家确认画面与手感，手机性能需真机复核。未提交或发布。

## 2026-12-12 · 水史莱姆战斗特效

[任务卡](../../tasks/cards/water-vfx.md) · [验收记录](../../tasks/reports/water-vfx.md) · [实机慢放](../../qa/evidence/water-vfx/water.mp4)

水枪、水蛇、涌泉、浪砸、E 水牢泡、R 回澜改为分层水体、动态翻浪和实例水滴，真实命中复用反馈池。Q、长按、攻击时序和伤害判定不变。5180 和 5190 已验证生产包 graphics-aELHZNQT.js。全量 2,508 项通过，微调后 24 项专项及类型、构建、双语、目录检查通过。无头浏览器验证木靶、切磋、六号门和 E 遮挡。预热整场景步进中位数增加 1.65 ms，需关注手机性能。下一步由玩家确认画面和手感。

## 2026-12-12 · 五卷静态实例筛选与日本转镜

[任务卡](../../tasks/cards/atlas-climate.md) · [性能与复现](../../tasks/reports/atlas-climate.md) · [整帧与同场对照](../../qa/evidence/atlas-climate/verified.json)

- 生产入口 a6b6d0a174ba，卷一脚本 2f5f10498820。适配层缓存候选分块，提前剔除已超出渐变带的实例。保留原分辨率、植被密度、可见距离与阴影。静态筛选 P95 从 1.5–1.6 毫秒降至 0.1–0.2 毫秒。
- 五区气候、三系长按、水 Q 和实例一致性复核通过。五区标准路线首轮均为 16.8 毫秒。日本的两次加测为 33.2 和 16.8 毫秒。偶发长帧仍需追踪，下一步逐帧区分动态人物、阴影和 GPU 等待。全套 2,505 项、专项 92 项、类型、生产构建、双语和目录检查通过。未提交或发布。

## 2026-12-12 · 风史莱姆青白岚刃

[任务卡](../../tasks/cards/wind-vfx.md) · [验收记录](../../tasks/reports/wind-vfx.md) · [同机位慢放](../../qa/evidence/wind-vfx/wind.mp4)

四段普攻、E 疾风步、R 岚刃回旋与风系命中表现已重制，保持 Q、长按、操作节奏与结算。5180 和 5190 已验证，2,504 项测试及类型、构建、双语、目录检查通过。待玩家确认观感和手感，另需复核手机性能及 960×600 切磋技能栏遮挡普攻按钮。

## 2026-12-12 · 五卷同步凝露港气候与草木互动

[任务卡](../../tasks/cards/atlas-climate.md) · [实机相册与 40 区清单](../../qa/evidence/atlas-climate/index.html) · [报告](../../tasks/reports/atlas-climate.md)

- 生产入口 8d22a241e2b0。五卷共用北京时间、天气、四季与手动设置。原景草木接入火水风长按和水 Q，离开地区保留本次探索状态，标题清空。上游原景与角色模块未由本任务修改。
- 独立无头检查 40 区各 14 组气候和一株施法，远近实例、换卷、回港、标题清理通过。北京直升机、纽约临时夜场、杭州屋顶与潜水、双语横竖屏 F1 和模拟触控抽测。check、build、i18n:check、catalog:check、全套 2,501 项与专项 91 项通过。
- 接入初版日本转镜 P95 为 33.4 毫秒，后续优化见上方复核。薄檐与低角度闪烁、真机手感、完整地区剧情和视觉待试玩。多人并行工作区，未提交或发布。

## 2026-12-12 · 花园夜曲

[任务卡](../../tasks/cards/palace-night.md) · [技术记录](../../tasks/reports/palace-night.md) · [同机位对照](../../qa/evidence/glass-isles/nocturne.html)

水晶宫静态灯光探针、局部投影、六池反射、花园港灯影和三位虚构角色的夜曲支线已接入。M 选花园港，从栈桥右侧起步。进度键为 `palace/nocturne`，首次完成 12 贝壳。重烘 Blender 后需同步生成 `palace-light.gz`，入口 bake.py 已串接。等用户确认夜景和实际操作手感，低端真机性能待查。

## 2026-12-12 · 世界地图册五卷街头互动

[任务卡](../../tasks/cards/atlas-street-reactions.md) · [报告](../../tasks/reports/atlas-street-reactions.md) · [实景图集](../../qa/evidence/atlas-street-reactions/index.html)。街区层管理人车碰撞、行人跑开、车辆隐藏恢复与实例爆炸，游戏的命中回调和地图魔法接入。原始场景、角色求解器、存档键未改。五卷各抽一处做无头回归，用户待确认手感，实体手机仍需复核。

## 2026-12-12 · 近景花草向两侧让开

[任务卡](../../tasks/cards/meadow-parting.md) · [验收与截图](../../tasks/reports/meadow-parting.md)。草叶、野花、花丛已移除视线缩放，近景改用横向弯曲和绕根倾斜。5180 已核对植被包。独立无头回归通过，极低机位仍可能有少量叶尖遮挡，待玩家确认。按用户要求未继续排查性能。

## 2026-12-12 · 水晶宫园区美术重建

[任务卡](../../tasks/cards/palace-art.md) · [实机前后对比](../../qa/evidence/glass-isles/compare.html) · [记录与复测](../../tasks/reports/palace-art.md)。art/palace 存放 Blender MCP 后台建模脚本和源文件，public/ocean/glass 保存压缩模型。已核验昼夜、重入、台阶、两翼和音乐厅。用户尚未视觉验收。若要继续优化，优先核对手机帧耗、人物与植物近景。

## 2026-12-12 · 太和殿扶手与五卷巡检

[对照页](../../qa/evidence/atlas-rails/index.html) · [技术报告](../../tasks/reports/atlas-stair-rails.md)。地图构建适配层 scripts/atlas-rails.mjs 修正北京、冰岛、威尼斯、第四卷栈道与第五卷阳台，scripts/atlas-build.mjs 同步修正外梯。故宫 104 个支点的四类射线均命中。独立无头复查用 python scripts/qa-atlas-rails.py after。直升机五卷 40 个主锚点均可选址，旧金山斜坡增加一步短跳。已更新登机预览，画面和手机实机手感待玩家确认。

## 2026-12-12 · 世界地图册五卷人物与交通

- [任务卡](../../tasks/cards/atlas-couture.md) · [技术报告](../../tasks/reports/atlas-couture.md) · [图鉴](../../qa/evidence/atlas-couture/index.html)。适配层在 `scripts/atlas-couture.mjs`、`scripts/atlas-build.mjs`，新几何与分级在 `src/world-atlas/models/`。World Slices 快照、角色与存档未改。
- 已完成 500 人组合及四级几何检查、24 款车、五卷同机位、中美交通、北京访客与工坊实测。途中项目全测 2478 项，末次模型相关回归 69 项。性能分区数据见报告，仍需处理精度切换、特殊动作穿插与区域帧时间波动。额外体积检查仍报四个公共包。用户确认画面与操作感前不标为视觉通过。
- 5304 为临时独立预览。保留工作区并行内容，未提交或推送。后续复测用 `scripts/qa-couture*.py`，旧版卷包取自本机临时目录中升级前的生产构建，不要用新版覆盖。

## 2026-12-12 · 五卷直升机

[北京试玩](http://127.0.0.1:5180/?city=beijing) · [任务卡](../../tasks/cards/atlas-helicopter.md) · [验收和后续](../../tasks/reports/atlas-helicopter.md)。五卷共用 9 召唤与降落，F2 也有入口，V 切视角。主体在 src/world-atlas/travel/helicopter.ts，选址和跨区在 airspace.ts，机模在 models/helix.ts，仪表在 ui/heli.ts。沿用原流体角色和地图，未改角色模块。工作区已有并行改动，不要整体回退。待玩家确认召唤节奏、转向和手机实机表现。

## 2026-12-12 · 水晶宫岛、悬崖城堡岛和群岛海面

[任务卡](../../tasks/cards/glass-isles.md) · [测试与实机画面](../../tasks/reports/glass-isles.md)。M 地图选花园港或海浴港主锚，可往返两座新岛。制作在 src/home/islands/glass，水面与触水反馈在 fft-ocean、water-surface 和 sea-fx。使用独立程序化场景。旧岛顺序和每日关卡保留。已测两岛抵达和卸载、路线与碰撞、滑梯落水、近岸碎浪、双语地图及触屏和键盘帮助。待玩家确认海面观感、手感与手机性能。

## 2026-12-12 · 外海三岛《鲸歌与失落的邮局》

美术复修已接入 `src/whale-post/surfaces.ts`、`kit.ts`、三岛场景与 `runtime.ts` 的远景。使用现有城市纹理、植被图集和着色函数，保持角色、接触点及存档不变。[十二站美术对照](../../qa/evidence/whale-post/art.html)以嘉年华为首页，初版留在 `qa/evidence/whale-post/art/initial`。运行 `scripts/review-whale-post.py` 生成两个相册，`scripts/art-whale-post.py` 复查图片。专项模块 gzip 47,467 字节，估算每区 8～93 次主画面绘制。本轮全量重跑 2,478 项通过，夜景补灯后复跑场景与锚点 11 项、生产构建、类型、双语、目录及 12 区夜景。后续优先关注真机切区和复杂场景帧率，画面与手感待玩家确认。

本机入口为一号门旁的外海航图。M 游乐追踪，F 或点互动，B 手账、F1 选择外海奇遇。代码在 src/whale-post，选址、路线、浏览器与性能脚本以 whale-post 命名。[任务卡](../../tasks/cards/whale-post.md) · [技术记录](../../tasks/reports/whale-post.md) · [12 站实机对照](../../qa/evidence/whale-post/index.html)。

12 区、72 小景、36 邮票、三主线与九活动已接入。独立无头浏览器通过定位加实机操作完成三信物、登鲸、挂灯、回港重访与活动结算。全量测试当次 2471 项通过，后续热气球避树等按专项复测。未改角色求解器和三岛城市烘焙。附加体积检查仍有四个共享包超出 60 KB。

待玩家确认场景美术、手机帧率与操作节奏。需继续实走主锚点至远郊的长路、船和飞机进出、原城市系统交叉回归，细化居民作息、远景切换和小景差异。并行任务会覆盖 dist，复测时检查生产包和日志。

## 2026-12-12 · 美国八城《第九轨》

- [任务卡](../../tasks/cards/ninth-track.md) · [技术报告与证据](../../tasks/reports/ninth-track.md) · [八城链接和走法](../world-atlas/us-cities.md)。世界地图册 vol05 增强在 src/world-atlas/ninth，原景与角色未改。城内按 M 找入口，F1 有每城攻略。B → 第九轨是故事、试听、编曲重播和小院陈列入口。
- 本地开发版。原纽约和新奥尔良存档按通关次数继承。渲染补卡处理共享地图册深度纹理回写冲突。与中国八城、访客等任务共享文件，未提交、未推送。
- 接续先看报告。八城通关与屋顶、终章均有无头记录。最新构建主锚 P95 增幅仅 1/8 达标，需隔离硬件负载后继续排查。由玩家确认街区密度、触屏双指和步行时长。保留压缩地理，重点街区使用可复用的街角建筑和独立布景。

## 2026-12-12 · 八城借影可试玩

- [玩法和入口](../world-atlas/china-cities.md) · [技术记录](../../tasks/reports/china-shadows.md) · [本机画面对照](../../qa/evidence/china-shadows/index.html)。从 [北京](http://127.0.0.1:5180/?city=beijing) 或任一城市进入，落地 M 街区接驳，F 互动，B 八城游记，F1 查步骤。
- 第三卷增加 24 处店铺和外梯、八条主题、16 则支线、红签和街头互动、借影人灯戏与小院动态展品。主要实现位于 src/world-atlas/china，保留杭州和重庆原活动以及各卷存档。没有改上游快照或角色模块。
- 八城主线有实走记录，支线和结局有定位辅助或预设进度。北京跨城、逆风与一次性首奖已验证。项目 2465 项通过后补做了回访、灯纸和楼梯导航，地图册 72 项通过。后续先处理性能波动、街区间步行连接和店面相似性，再扩展支线操作与首轮时长。手感和画面待玩家验收。此工作区另有并行内容，勿整体回退。

## 2026-12-12 · 三座外岛与五卷地图的历史访客已可试玩

43 个地区均从正常入口步行到达工作现场和野外发现点。144 位新人和 392 件操作物的 536 个入口分别通过键盘与模拟触屏验收。沧阙岛最后一扇窗已转向西边的山脊与门楼檐角，巴黎两架相机朝向同一组街屋，英国化石标本改为侧光下可辨的螺纹。八条故事在最终生产构建完成并重玩，首奖各只发一次。三座外岛漫游按 F1 或点 HUD 帮助可读「访客与工坊」，中英文均可关闭并返回原岛。

类型检查、2,449 项全量测试、生产构建、双语检查及关卡目录检查通过。玩家可从[北京烫样](http://127.0.0.1:5180/?city=beijing)或[巴黎街景](http://127.0.0.1:5180/?city=france)试玩。待实际设备确认人物辨识度、行走节奏与触屏手感；济南和意大利的最长空走段分别为 47.0 秒和 51.9 秒。[验收报告、截图与路线记录](../../tasks/reports/living-workshops.md)

## 2026-12-11 · 工作中的历史访客

144 位新人物、392 件场景操作物、8 条重点故事已接入三座外岛和五卷 40 区。独立肖像、近景拟合头模、工作动作、M 地图、B 手账、双语帮助和一次性建造贝壳使用同一份人物名单。人物资料与肖像依据在 [身份表](../../tasks/cards/living-workshops/identities.md)，步行、操作、存档和目录检查以 [验收报告](../../tasks/reports/living-workshops.md) 为准。下一步由玩家试玩确认人物辨识度与路上停留意愿。

## 2026-12-11 · 400 件五卷风物

新增 200 件饮食和 200 件非食物纪念品，按每地各 5 件布置。采集接入建造钱包，手账支持饮食增益、纪念品查看和小院实物陈列。[试玩方式、模型与验收](../../tasks/reports/atlas-goods.md)

## 2026-12-11 · 世界地图册切回群岛与星球

图册页顶「群岛与星球」直接打开群岛地图。已落地五卷时，沿用回港流程再打开群岛地图。独立无头浏览器从凝露岛传送北京后切回，检查三座外岛标签、向阳星详情、中英文横竖屏和 F1。类型检查、2,443 项测试、生产构建、双语和关卡目录检查通过。玩家可从 [本机试玩](http://127.0.0.1:5180/) 按 M 复查。[回归与截图](../../tasks/reports/atlas-map-return.md)

## 2026-12-11 · 五卷跨砖斜带与镜头拉远

北京太和殿主锚前复现了用户标出的跨砖斜带。五卷级联阴影改为按受光面斜率逐点比较深度。北京同轨迹连续拉远 32 帧，平均异常变暗像素由 8,042 降到 128，墙脚建筑投影仍可见。五卷各抽查一处，另走北京实际滚轮。生产构建、类型检查、2,443 项测试、双语及关卡目录检查通过。下一步由玩家在原机位确认观感。[诊断、轨迹与前后对照](../../tasks/reports/atlas-ground-bands.md)

## 2026-12-11 · 五卷 200 位具名访客

五卷各 40 人，按国家和城市分布。50 张四格母图已生成，200 张独立肖像、近景头部、双语开场白及 600 个话题均已接入。M 地图追踪、F 交谈、B 手账重读使用同一人物身份。初识给 3 贝壳，当地寻访单独记一次。造型与游玩感受待玩家确认。[试玩与验收](../../tasks/reports/atlas-people.md)

## 2026-12-11 · 五卷地面闪纹与道路车辆

- 平视石板时，铺地凹凸改用连续的石缝高度，并降低远处细小凹凸的闪烁。水面重新过滤细波和反射采样，保留原有波浪与建筑投影。
- 五卷接入道路车辆碰撞。巴西海滨大道的实车复测中，静止史莱姆被来车推开。[前后数据与截图](../../tasks/reports/atlas-light-traffic.md)

## 2026-12-11 · 五卷 NPC 与传送锚奖励

- 行人沿实际踏面移动，前方受阻会停步折返。日本神社石阶复测 375 个有效落脚样本，均通过接地检查。站立行人和可交谈访客加入错峰的张望和手势。[五卷验收与截图](../../tasks/reports/atlas-pedestrians.md)
- 凝露群岛和五卷地图的支锚首次点亮时发放 5 贝壳，更新余额和账本。主锚继续默认开放，旧档保留已点亮的地点。[奖励与存档校验](../../tasks/reports/anchor-shells.md)

## 2026-12-11 · 八国地标与世界八景

两个分卷的十六处活动已接入地图、凝露岛 HUD、触屏动作、双语 F1 和地区成绩。原卷号分别为 vol02、vol04。[十六个直达入口](../progress.md) · [现场验收](../../tasks/reports/atlas-final-volumes.md)

## 2026-12-11 · 第三卷「经典八国」现场小游戏

八国均已接入实体活动、步行进场、中英文 F1 和地区成绩。地图可追踪活动或前往圈外起点。触屏在岸上和水中共用同一个摇杆。玩家试玩入口见[进度目录](../progress.md)，技术验收见[现场小游戏记录](../../tasks/reports/classic-games.md)。

## 2026-12-11 · 城市活动路牌接缝

- 杭州、重庆、纽约和新奥尔良的活动路牌改为底边接杆的直立牌板。绕牌时文字仍朝向玩家，抬头或俯视时牌面保持竖直。
- 新奥尔良的牌杆移到指挥箱外，重庆灯摊及灯铺的路牌与摊棚、屋檐留出空间。[复查记录与截图](../../tasks/reports/atlas-sign-joints.md)

## 2026-12-11 · 美国八城首轮试玩

- 纽约街头投篮和新奥尔良街角合奏支持现场加入、分段续玩、首通奖励和复玩成绩，F1 随当前阶段更新。[试玩入口及记录](../../tasks/reports/us-city-play.md)
- 八座美国城市已适配原景行人和道路车辆，有轨道的城市也接入列车碰撞。其余六座城已交付[玩法设计](../world-atlas/us-cities.md)。
- 下一步由玩家确认投篮力度、音乐半拍以及真机上的可读性。

## 2026-12-11 · 中国八城首轮试玩

- 杭州菱舟和重庆灯铺已接入中国卷主锚。两城可现场加入、读档续玩和重复挑战。[入口、路线与验收记录](../../tasks/reports/china-city-play.md)
- 五卷地图册已调整前后顺序，沿用原卷号和地区存档；落地复用凝露岛 HUD 与快捷菜单。八城接入原景人车碰撞。
- 北京、上海、广州、南京、济南、深圳已交付[玩法设计](../world-atlas/china-cities.md)。下一步由玩家确认两座样板的画面、寻路难度、推舟和摊开手感。

## 2026-12-10 · 传送锚拉开距离

- 凝露岛支锚不再挤在风车和镜湖一带。芦影沼泽、松果西林、西阶梯田各有一处，风车丘和时光广场东坪保留。
- 亚特兰蒂斯市民环改到西侧，与莲座桥头分开。四津岛市集改到西港内街，朝圣桥那一处改到北市街，东钟港到圣庭不再连着三四个近点。
- 下一步由玩家从地图传送到沼泽、西林和西阶，看落点是否在干地上、离房屋和田埂足够远。

## 2026-12-10 · 凝露岛传送锚位置与地图传送

- 主锚从徽派民居屋内挪到东坪草地，晶体离墙约 2.2 米。梯田支锚从凝露小院地基挪到路口。沧阙、亚特兰蒂斯、四津的锚点对照建筑体积后没有穿模。
- 地图上的传送锚使用金青色光环和晶体标记。点选已点亮的锚会出现「传送至此」。支锚仍要走近点亮。
- 下一步由玩家看东坪主锚、梯田路口支锚，以及 M 地图里的光环和传送按钮。

## 2026-12-10 · 五卷世界地图册 UI 升级、地核扭曲关闭与阴影/倒影补全

- 修复 `src/world-atlas/ui/atlas.css` 中 `.wa-grid` 缺少 `, 1fr` 导致的单列窄条截断问题，全面重构 M 键「世界地图册」（`book.ts`、`chart.ts`、`atlas.css`）及圆盘右上角 HUD（`atlas.ts`），统一接入全站水彩手账视觉体系；优化搜索栏局部更新与中文输入法兼容、分卷快捷切换、高 DPI 手绘扇区地图与防重叠地名标签。
- 修复 `scripts/qa-world-atlas.py` 封面采集逻辑并重拍全部 45 张 `public/atlas-art/*.webp`（5 张完整云海圆盘全景 + 40 张各地区 16:10 纯净地标图，解决第 2–5 卷 32 张地区图重复拍成圆盘及构图裁边问题）。
- 通过 `scripts/atlas-build.mjs` 在构建注入层关闭上游地核屏幕空间 `uShimmer` 扭曲（保持 `upstream/` 只读快照零修改），保留熔岩地核本体与受深度遮挡的光晕，并注入 `beforeShadow` 与 `beforeWater` 渲染钩子。
- 新增 `src/world-atlas/rendering/shadow.ts` 并更新 `stage.ts`、`water.ts`、`film.ts`：补全史莱姆双层阴影（上游 4 级 CSM 真实太阳投影 + 6 槽贴坡接触软影与元素焦散光环）、水面史莱姆实时平面镜像倒影，以及地面湿痕的史莱姆与环境 SSR 倒影（离屏透明 `actorTarget` + 扇区局部太阳方向与 HDR 天光校准）。
- 已通过 `npm run check`、`npm test`（含 `tests/atlas-world.test.ts` 新增构建注入回归）、`npm run build`、`npm run i18n:check`、`npm run catalog:check`，以及独立无头 Chrome 回归（`qa-atlas-help.py` 横竖屏中英文、`qa-atlas-camera.py --ui`、`qa-atlas-water.py`）与实机截图核查（`qa/evidence/world-atlas/ui-polish/`）。待用户本机试玩确认视觉与手感。

## 2026-12-10 · GitHub 版本

本次发布目标为 `Mahongzuo/SlimeFableWeb` 的 `main`。包含五卷地图、原景快照、角色和星球更新、双语内容、开发文档及回归脚本。按仓库约定，`qa/evidence/` 中的实机图库和 `tasks/reports/` 中的报告留在本机。复测方法见[地图开发指南](../world-atlas/README.md)。本次不生成桌面安装包。

## 2026-12-10 · 五卷镜头、湿痕、水下与落点

- 修复主锚逐帧累积俯仰、窗口失焦后角色停住和 Chrome 中键拖动无响应。最终构建复测 40 区，全部恢复移动。独立无头会话禁用指针锁。
- 圆盘使用独立湿膜目标接收角色接触数据，复用主岛水花与水下着色。修复潜水时浮力平面裁空身体，增加游泳波纹、上浮气泡。杭州截图见[验收记录](../world-atlas/verification.md)。
- 日本主锚从竹林移到湖岸，支锚靠近神社、车站和温泉。分区配置记录位置、朝向和可选俯仰。保留所有地点键，检查落地视线、净空和存档建筑。见[维护说明](../world-atlas/README.md)和本机 `qa/evidence/world-atlas/sites/index.html`。
- 152 个基座重新选址，160 处落地检查通过。南京最后调整后复测第三卷、回港与 17 项地图测试，更新了落点基线。该次坐标调整前已通过全量 2,399 项测试。
- 后续仍需玩家确认画面与操作手感，继续精修动态行人遮挡、复杂建筑和岸线。上一轮帧率不代表新增效果后的性能。未改动用户浏览器、未推送或打包桌面版。

## 2026-12-10 · 世界地图册与凝露星锚

- 五卷按需载入。M 地图新增世界地图册，分卷、地区和地点可独立维护。原景只读快照、导入适配与玩法分离。详见 [地图制作规范](../world-atlas/README.md)。
- 依据玩家反馈重做主支锚。八种地域装饰、材质和实机机位见本机 `qa/evidence/world-atlas/anchors.html`。截图不随 Git 自动提交。
- 修正峡谷负高度支撑、采样中心和落点检查。瑞士增设人工测得的候选地块。北京至上海飞行、回港再去星球、支锚解锁、幻形、杭州水域和北京田垄存档已有样本。命令与覆盖范围见 [验收记录](../world-atlas/verification.md)。
- 修正高楼三角形边缘射线容差，四地 2,176 条采样全部命中。回港解除共享网格对圆盘渲染器的引用。北京 1080p 环视均衡 60.0 FPS、高画质 59.0 FPS，单次回港的两组场景弱引用已释放。
- 后续重点是复杂建筑与立交的人工碰撞、道路和景点命名、常驻生活链、地形编辑和持续性能。模型、景观和手感待玩家确认。保留工作区原有星旅、角色、翻译等变更，未提交或推送。


## 2026-12-07 · 浮动提示与进场加载已有英文

短暂提示（捉到小动物后轻轻放走、观察或采集入图鉴、牧场收获）和进场加载（「场景已就绪，正在生成史莱姆」这一段）在英文模式会显示英文。没有外文名的历史人物，初识提示里的姓名仍是中文。请刷新 http://127.0.0.1:5180/ 。

## 2026-12-07 · 操作说明与靠近提示已有英文

史书里的「操作」整页，以及靠近后弹出的 F 提示，英文模式会整句显示英文。没有拉丁名的人名仍是中文。请刷新 http://127.0.0.1:5180/ 。

## 2026-12-07 · 幼宠简介已有英文

领养卡上的喜食简介和「免费领养」按钮会按食物名、宠物名显示英文。请刷新 http://127.0.0.1:5180/ 。

## 2026-12-05 · 星球接地与浮游

[本地试玩](http://127.0.0.1:5180/?date=0925) 与 5190 已核对为 `home-B5uUvjHR.js`。[任务卡](../../tasks/cards/star-contact.md) · [数值与操作检查](../../tasks/reports/star-contact.md) · [本机前后截图](../../qa/evidence/star-contact/index.html)。

实际地表索引随地基更新，软体边缘按当前落点贴坡，近垂直面沿坡滑落。Shift 快游，C 主动潜水，松开自动上浮，正常露出约六成。已调整触屏下潜键位置、帮助和水线特效。保留存档与凝露岛航海输入。类型检查、2385 项测试、生产构建、双语检查与目录校验通过。最终版 30 星快游露出 59.6%–59.9%，完全潜水时不再新增水面波纹。向阳星同路线三轮 P95 均为 16.8 ms。下一步由玩家重点确认陡壁、摊开和进出水手感。未重打安装包，未测手机真机。

## 2026-12-05 · 凝露星旅三十星美术

[本地试玩](http://127.0.0.1:5180/?date=0925) 和 5190 已更新到 `home-Bw9azt2C.js`。[任务卡](../../tasks/cards/star-art-30.md) · [本机逐星对照](../../qa/evidence/star-art-30/index.html) · [检查记录](../../qa/evidence/star-art-30/review.md)。

逐星安排停机坪下船侧和地标镜头，增加近建筑避让。保留球面高度、原碰撞与存档结构。调整地表、岸线着色、树木花草、建筑表面、天空、灯塔和星环。地貌与水面特征主要通过材质表现。原有地形轮廓和建筑位置沿用。

类型检查、2376 项测试、生产构建、双语检查通过。独立无头检查全部星球的落地、移动、地标、整球和回停机坪，另查五颗星的触屏尺寸。烟雨星正常飞行与按键移动、摊开通过，RTX 4090 行走中位帧时间 16.7 毫秒，降落最长单帧约 230 毫秒。切换卡顿、树丛或晶簇近景遮挡仍有改善空间。手机真机性能、完整探索和最终画面待玩家确认。未重打桌面包。

## 2026-12-05 · 建造模式素材和摆放提示已有英文

家园建造的素材名、说明、贝壳价格、选择编辑等工具，以及重叠和越界提示，英文模式会显示英文。请刷新 http://127.0.0.1:5180/ ，按 V 打开建造，语言切到 English。

## 2026-12-05 · 凝露岛远山与灯火

[本地试玩](http://127.0.0.1:5180/?date=0925) 和 5190 已更新到 `home-6KDoxH2a.js`。三座远岛增加山脊、岩面、林带和谷雾，中档以上细分高处网格。树干修正斜向拉伸，青瓦、灰泥和木料增加明暗变化。寒露居、史书台、园灯和石路随暮色亮起。固定灯光按高度近似，不逐灯计算动态遮挡。保留玩法、碰撞、存档和海水材质，未重打桌面包。

[任务卡](../../tasks/cards/dew-lights.md) · [本机 18 组实机对照](../../qa/evidence/dew-lights/index.html) · [本机报告](../../tasks/reports/dew-lights.md)。类型检查、2374 项测试、生产构建和双语检查通过。独立无头核查岸上切换山体画质、进出寒露居、昼夜亮灭、公园灯多角度和射线、六门聚焦和返回史书。玩家确认山形、材质和夜间亮度，手机真机性能与完整航程待测。

## 2026-12-05 · 凝露岛花径与漏窗

[本地试玩](http://127.0.0.1:5180/?date=0925) 和 5190 已更新到 `home-0OltaCxx.js`。沿用上一轮时光庭院，细化竹梢和柳条，给三段院墙加弧瓦和石窗框。四座花池改种绣球，在柳根、墙脚、寒露居和风车坡增加花丛、山石与地面暗部。镜头贴墙时，视线里的高草和花会暂时压低。未改碰撞、关卡、存档和水面，未重打桌面包。

[任务卡](../../tasks/cards/dew-garden.md) · [本机 13 组实机对照和贴墙视角](../../qa/evidence/dew-garden/index.html) · [本机报告](../../tasks/reports/dew-garden.md)。类型检查、2369 项测试、生产构建和双语检查通过。独立无头 Chrome 核查默认镜头、贴地斜看、雨天、夜间、低画质、圆窗射线、六门聚焦和返回史书。请玩家确认花色、夜间亮度及走过草丛时的视野。手机真机性能待测。

## 2026-12-05 · 凝露岛草甸、竹柳和时光庭院

[本地试玩](http://127.0.0.1:5180/) 和 5190 已更新。主岛草叶与地表共用冷暖色带，重做柳冠、庭院竹丛和花瓣，调整远景与水彩明暗。史书上方有露滴，脚下是青石莲纹与铜线，靠近任一门时门光增强。保留水面、地形、碰撞、存档及六门玩法，未重打桌面包。

[任务卡](../../tasks/cards/dew-court.md) · [本机 13 组实机对照](../../qa/evidence/dew-court/index.html) · [本机报告](../../tasks/reports/dew-court.md)。生产包 home-Bdlg2YBb.js 通过类型、2365 项测试、构建和双语检查。独立无头检查六门聚焦、返回史书、五处地面射线和雨天移动机位。请玩家确认广场俯视、近景竹柳、草色和门光。远处史莱姆仍小，逆光石面偏亮，手机真机性能未测。

## 2026-12-05 · 编年关卡左上角任务卡已有英文

221 个编年关卡左上角的日期、门号、信物和终场句，以及暂停里的「这一年还在等你」和「重新开始这一关」，英文模式会显示英文。目标句变长时会在计数左侧换行，不再压住 0/8。请刷新 http://127.0.0.1:5180/ 。故事门上的步骤长文和人物生平仍是中文。

## 2026-12-05 · 外海航图、幻形轮盘和关卡暂停已有英文

外海航图的出行按钮、回港提示，以及幻形轮盘上的史莱姆、湫比、妮儿、糯糯和当前形态，英文模式会显示英文。航图铭牌按牌面缩小字号，不再裁成半个单词。史书左页摘要单独占一列，「在港口展出」不再压住故事句。关卡暂停里的「重新开始这一关」和左上角日期、门号也会译。请刷新 http://127.0.0.1:5180/ 。故事门上的步骤长文和人物生平仍是中文。

## 2026-12-05 · 凝露港北行步道与五个生态区性能

本地 Web 试玩 http://127.0.0.1:5180/ 和 5190。沿北行路牌进芦影沼泽，转向红杉、竹林后原路折返。保留植被分布和水面，提前分帧准备材质、纹理和动物，保留远景过渡，裁剪视野外实例，限制折返缓存，静止时短时复用倒影。未重新打包 Windows。

[报告](../../tasks/reports/north-stream.md) · [对照图](../../qa/evidence/north-stream/comparison.jpg) · [三轮数据](../../qa/evidence/north-stream/controlled/totals.json)。独立无头高画质 1080p 交替三轮，首次最慢间隔 1,221.1 → 248.0 ms，再入 P99 138.2 → 33.2 ms，超过 33.3 ms 的间隔减少 76.1%，游玩全场编译 45 → 0。湿地停留批次中位数 12.72 → 10.98 ms。启动到测试就绪中位数增加 3.65 秒。负载波动大，默认显卡繁忙时仍有明显卡顿，未达到全部目标。后续优先跟踪首次绘制和快速转向的长帧，并在空闲机器复核启动和帧间隔。请玩家确认路牌沿线、倒影、远近切换和实际手感。

性能对照固定使用 home-B3lRq-Ip.js。两个试玩端口随后包含并行文案更新。已直接在 5180 的 home-C_60BwNK.js 追加一轮，首次最慢 91.2 ms，再入 P99 24.9 ms。这一轮不并入三轮验收。类型检查、2,362 项测试、构建和双语检查通过。任务卡见 [north-stream](../../tasks/cards/north-stream.md)。

## 2026-12-05 · 一至六号门的菜单按钮已有英文

回到凝露港、稍歇片刻、再来一次、进关日期条，以及各门底部的 F／G／C 按钮，英文模式会显示英文。开局按键条里的移动、两段跳和互动说明也会译。请刷新 http://127.0.0.1:5180/ 。

## 2026-12-05 · 每日关卡里的目标和关内文案已有英文

史书右侧固定玩法的目标句，以及塔防、三消、分身交火、战斗 RPG 进关后的按钮、日期、热身卡、路线和阶段说明，英文模式会整段翻译。请刷新 http://127.0.0.1:5180/ ，语言切到 English，看 11 月 27 日的分身交火、战斗 RPG，再进关看热身提示。故事门上的步骤清单和人物生平仍是中文。

## 2026-12-05 · 英文界面里残留的中文

就绪提示、工坊配方名、牧场稀有伙伴、星露海航图和东岸运动公园的五项规则，英文模式会整句显示英文。图标和文字之间的空格不再把名字留成中文。请刷新 http://127.0.0.1:5180/ ，语言切到 English，看手账的工坊集市、稀兽与牧场、M 航图和 F1 的东岸运动公园。

## 2026-12-05 · 史书封面和摊位招牌的英文不再被裁切

史莱姆史书左页标题，以及风车公园冰糖葫芦、风筝摊的招牌，英文比中文长时会按牌面和书页金框缩小字号。中文原来放得下的句子保持原字号。方向路牌本来就会按宽度缩小。请刷新 http://127.0.0.1:5180/ ，把语言切到 English，看广场史书和风车公园摊位。

## 2026-12-05 · 每日史书的历史故事已有英文

史书右侧每一天的故事标题、史实、主线和纪念品，以及同一页固定玩法的标题和史实，英文模式会整段翻译。请刷新 http://127.0.0.1:5180/ 。关卡内的步骤长文和人物生平仍是中文。

## 2026-12-05 · 图鉴物产、配方和星球标本已有英文

[说明](../i18n.md)

工坊鱼货和全部配方、博物苑捐献物、牧场产出和伙伴、星球生物与采集物、里程碑芯片、深海九种生物，英文模式会整类翻译。搜索框占位符也会译。钓竿一行补了空格。请刷新 5190。人物生平、没有外文名的历史人名，以及其他日期的史事，仍是中文。

## 2026-12-04 · 简体中文与英文切换

[说明](../i18n.md)

标题、暂停和 F2 可以切换语言，选择记在本机，不改存档。右下角技能条不再每帧重写中文。幻形、闪避、跳跃、技能短名，以及历史人物名录的时代、领域和已登记的外文名有英文。人物生平段落，以及卡片里没有外文名的姓名，仍是中文。请玩家刷新后再看技能条和历史人物。

## 2026-12-04 · Windows 0.1.1 已覆盖安装

[任务卡](../../tasks/cards/windows-011.md) · [安装包和验收](../../tasks/reports/windows-011.md)

已更新原安装目录及发布包。实机隔离读档、换形、全屏、离线往返通过，2,354 项测试通过。下一步由玩家从原开始菜单试玩，确认手感。未改 Mac 包。


## 2026-12-04 · 开局种子、整田成熟与幻形强化

[任务卡](../../tasks/cards/meadow-start.md) · [报告与截图](../../tasks/reports/meadow-start.md) · [试玩](http://127.0.0.1:5180/)

已接入新旧档各一次的全作物种子包，巨型成熟保留原株位。三人开局可选，按对手最高胜档计算对应幻形的生命和伤害，原招默认可用。独立无头横竖屏已验切换、读档、F1 和困难结算。下一步请玩家确认整田大小和每档 5% 的手感。未测手机真机。保留同期星旅、田园和其他工作区改动。

## 2026-12-04 · 田园首轮修复待试玩

[任务卡](../../tasks/cards/meadow-fixes.md) · [修复与回归](../../tasks/reports/meadow-fixes.md) · [实机证据](../../qa/evidence/meadow-fixes/index.html) · [凝露岛](http://127.0.0.1:5180/?meadow=island) · [向阳星](http://127.0.0.1:5180/?meadow=sun)

已处理星球普攻额外圆环、湫比厨具和手臂、鸡舍通行及路牌重叠，加入 U 或点按每日五次催熟，成熟后手动收获。两地共用逻辑。已验双页、换星、布局恢复、跨日和横竖屏触摸模拟。检查、2,350 项测试、生产构建和目录校验通过。下一步由玩家确认握持、鸡群间距、催熟手感。手机真机和听感仍待验证。水面及后续批量资产继续暂停。同期星旅修改保留。

## 2026-12-04 · 凝露田园样板待玩家验收

[任务卡](../../tasks/cards/meadow.md) · [实现、复测与限制](../../tasks/reports/meadow.md) · [本机验收总览](../../qa/evidence/meadow/index.html) · [凝露岛](http://127.0.0.1:5180/?meadow=island) · [向阳星](http://127.0.0.1:5180/?meadow=sun)

第一阶段已接入两地。作物三种、巨型两种、鸡舍、公共与可建造厨房、两道样板料理。资产源在 art/meadow，逻辑在 src/meadow。保留同期星旅工作区改动。按用户要求在此暂停批量美术，等确认作物精度、配色、角色接触和手感。后续顺序为全量种植、牧业、烹饪和全星球回归。本轮 check、2,343 项测试、build、目录校验通过。两地各 120 帧短测平均 59.3 和 60.2 fps，未测移动真机。下面各并行任务的检查点继续有效。

## 2026-12-04 · 凝露星旅过渡性能

[任务卡](../../tasks/cards/star-performance.md) · [实测与截图](../../tasks/reports/star-performance.md) · [本机试玩](http://127.0.0.1:5180/)

生产入口 `home-DgKRZPO9.js`。升空分批预备星图，航行期间由 Worker 生成地形、草甸和整平网格。合并火花与光线绘制，提前编译材质，避免点火和落地时整场切换光照或雾。向阳星选星至漫游由 12.68 秒降至 9.59 秒，极光星为 9.73 秒。三星回归及取消航程检查通过。仍有约 0.1 到 0.3 秒的短顿。下一步关注首次上传开销、低配置和手机真机表现，点火光照、星图远树与村庄远灯的画面和手感待玩家确认。

## 2026-12-04 · 星球互动、建造与种植

[任务卡](../../tasks/cards/star-life.md) · [验证记录和截图](../../tasks/reports/star-building.md) · [本机试玩](http://127.0.0.1:5180/)

已修复星球提示每帧重建、极光星整平细分溢出和程序化田垄返航遗留几何体。V 使用主岛面板、属性编辑和种子商店。两地共用田垄注册、模型及种植交互。球面按占地更新网格、草和碰撞。复测脚本为 scripts/qa-star-building.py 和 scripts/qa-star-life.py，证据在 qa/evidence/star-building/。工程检查和 2,337 项测试通过。固定构建完成 30 星接地、三星往返和六次同星返航复查，5180 另跑交互流程通过。本轮与星旅性能工作共用工作区，各轮生产入口见实测 JSON。下一步由玩家确认视角与手感，关注大型模型简化碰撞、极端坡地和真机触控。

## 2026-12-04 · 凝露星旅 2.0 试玩

[任务卡](../../tasks/cards/star-life.md) · [实测、截图与待续](../../tasks/reports/star-life.md) · [本机试玩](http://127.0.0.1:5180/)

已接入 M 星球航图、球面经营、V 建造、幻形对练、每日采集和观察图鉴。主岛与星球共享人物、背包和经营规则，建造与技能的球面适配仍有差异。生产入口 `home-CRnTI73d.js`。修复每次返航多留一个舷窗几何体的问题，同星六次回岛的几何体和纹理计数稳定。经营、首胜结算与横竖屏模拟触摸结果见报告。下一步重点核对大型建筑接地、复杂体素、特殊技能和实机触控。画面与手感待玩家确认。

## 2026-12-04 · 星旅版本提交检查

已整理 30 颗星球的源码、模型和验收证据，同步[试玩目录](../progress.md)。本次重新执行类型检查、全量测试（2,324 项全部通过）、生产构建和关卡目录校验，生成目录无差异。独立宣传片素材留在本机。

本次沿用下方同一构建的无头浏览器记录。下一步由玩家确认星图、升空演出与漫游手感，手机真机性能仍待验证。

## 2026-12-04 · 银河星图排布、星球史莱姆圆顶形态、发射台/飞船穿模与火箭升空特效升级

- **做到哪**：
  1. **银河星图排布与 6 星群快捷浏览**（[catalog.ts](../../src/star/catalog.ts)、[world.ts](../../src/star/world.ts)、[travel.ts](../../src/star/travel.ts)、[travel.css](../../src/star/travel.css)、[guide-catalog.ts](../../src/ui/guide-catalog.ts)）：重构 `chartPlacement()` 将 30 座星球按 6 大星群沿倾斜银河带（`MILKY_WAY_TILT_Z = 0.34`）错落排布，并加入 160 轮确定性球面排斥求解器，数学保证任意两星及星环之间零重叠（最小角距 `≥ 21°`，含星环安全净空）；星图新增倾斜银河星尘粒子带（2,200 颗星尘 + 星云光带着色器）、柔和的 6 星群星座丝线、屏幕空间 2D 标签防重叠筛选、底部 6 大星群一键跳转栏，并将左下角星芽号微缩船体避开底栏按钮；同步更新 F1 帮助文案。
  2. **修复外星球史莱姆形态与凝露岛不一致**（[body.ts](../../src/star/body.ts)）：定位根因并非重力，而是 `PlanetBody` 传给 PBF 求解器的隔离腔体 `world` 缺少静态地面碰撞盒，导致 `surface.ts` 的 `onPlane()` 恒返回 `false` 从而跳过了凝露岛标志性的 `applyBellFlare()` UE 水滴圆顶裙边；在 `PlanetBody` 腔体中补入平坦地面盒（`[-8,-1,-8]..[8,0,8]`）并显式传递 `shapeBlend: 1` 与坡度门控 `ridePlane`，外星球史莱姆水滴裙边轮廓与凝露岛完全一致。未改动 `src/slime/` 与 `src/game/game.ts`。
  3. **修复发射台牌子与星芽号飞船穿模，重构火箭升空粒子与跃迁动画**（[pad.ts](../../src/star/pad.ts)、[art.ts](../../src/star/art.ts)、[travel.ts](../../src/star/travel.ts)、[travel.css](../../src/star/travel.css)、[star-assets.py](../../scripts/star-assets.py)）：重排「摘星发射台」双木柱至铭牌正后方并远离角落灯柱，补金色上下包边彻底消除穿模；修补 `starbud.glb` 经 Three.js `GLTFLoader` 加载后的无点号节点（`piece022` 舷窗玻璃缩回金框内并补 `PortholeCollar` 侧壁套筒、`piece003`/`piece004`/`piece005`/`piece007` 腹部与鼻锥薄荷环外扩消除与奶油船体的锯齿穿模）；新建高对比双层着色器体积尾焰（外层浓橙红湍流火焰 + 内层白金马赫激波菱形等离子芯 + 喷口热晕 + 动态点光源）、64 朵受火焰照亮的发射台滚涌烟云、28 朵持续拉升的尾迹烟柱、72 颗高速溅射火花、起飞冲击波环、避开前景竹林的发射跟踪机位与震动，以及太空爬升段的三维星光跃迁针线与极光星雾转场。
- **验收与证据**：生产构建 `home-BQyZYip0.js`；`npm run check`、`npm run catalog:check`、`npm test`（2,324/2,324 通过，含新增 30 星全对角距与星环零重叠断言）全部通过；独立无头 Chrome 触屏/全流程回归与 `--desktop` 桌面往返回归均 0 报错通过（向阳/翡翠/极光 **60.0 FPS**，4 次往返凝露岛显存几何 `1671 -> 1614 -> 1615 -> 1630` 无泄漏），已逐张复核 `qa/evidence/star-desktop-chart.jpg`、`star-slime-dome.jpg`、`star-board.jpg`、`star-pad-sign.jpg`、`star-liftoff.jpg`、`star-ascent.jpg`、`star-ring.jpg`。
- **下一步**：待用户本机试玩确认银河星图手感、星球史莱姆形态、发射台与火箭外观及升空演出效果。

## 2026-12-04 · 凝露星旅扩展至 30 座特色星球（太阳系 × 中西文化 × 多样水系植被）

- **做到哪**：
  1. **30 座独立星球全开放（6 大星群 × 5 星）**（[catalog.ts](../../src/star/catalog.ts)、[travel.ts](../../src/star/travel.ts)、[travel.css](../../src/star/travel.css)、[home-hud.ts](../../src/star/home-hud.ts)、[guide-catalog.ts](../../src/ui/guide-catalog.ts)）：保留 `sun`/`jade`/`ice` 存档与位置兼容，扩展至「田园花野」「东方山水」「沧海丝路」「极境幻梦」「炽焰岩星（太阳系内环）」「星环深空（太阳系外环与幻梦）」共 30 座风格迥异的星球，涵盖太阳系九大行星特征（水银/启明/地球文化系/荧惑/岁星/镇星/青穹/海皇/冥霜）与中西各国风貌（徽州烟雨江南、桂林喀斯特竹海、和风樱花鸟居温泉、金秋朱塔银杏、英伦花房、托斯卡纳麦浪、哥特玫瑰窗古堡、普罗旺斯薰衣草、圣托里尼白墙蓝顶、埃及金字塔尼罗绿洲、钙华梯池、玫瑰盐湖、北欧峡湾、荧光星菇、月见紫藤、蓝泪鲸歌、虹环梦露星）。升级星露海 30 星三维星图、5 列分群「星名索引 · 30」、底部 `◀ / ▶` 快捷切星、防误触悬停保护、随星球水陆配色联动的实时小地图及 F1 帮助。
  2. **8 种河湖水系 × 10 种地形起伏 × 专属水体与天空光学**（[world.ts](../../src/star/world.ts)、[optics.ts](../../src/star/optics.ts)、[art.ts](../../src/star/art.ts)）：实现蜿蜒溪湖、水乡环形运河、珊瑚环礁浅泻湖、贯球大峡谷长河、钙华/温泉阶梯叠池、星陨环形山绿洲、冰川峡湾、曲水荷塘湿地 8 类水系；水体着色器按星定制浅深色带、折射吸收、冰镜光泽与发光脉纹（清透碧海、玫瑰盐湖、发光蓝泪海、炽热橙金熔岩河、琥珀甲烷湖、奶蓝矿泉、氮冰镜湖）；天空穹顶、云层、雾色、IBL 与飘落樱瓣/落雪/火星余烬/萤火孢子/孔明灯/彩蝶均按星定制。
  3. **10 种植被树种与复用/新建高精度地标**（[ecology.ts](../../src/star/ecology.ts)、[landmarks.ts](../../src/star/landmarks.ts)）：实现绿野阔叶、雪冠松、多层竹叶青竹林、粉樱/紫藤柔光花冠、金秋银杏红枫、折扇热带棕榈、地中海细柏、发光巨型蘑菇林、星晶棱镜柱阵、绿洲沙漠植物 10 类植被，并支持沙漠/火星「仅河岸绿洲长草」与无草晶原；复用项目内 `public/models/architecture/` 与 `dreamworld/` 全部高精度中式/西式/自然 GLB，并新建高精度行星多带光环着色器（含卡西尼缝与星球本影，星图与地面抬头可见）及 10 座专属程序化地标（朱红鸟居、埃及金字塔与双尖碑、圣托里尼白墙蓝顶教堂、希腊罗马大理石柱廊、巨型发光蘑菇、星晶棱镜柱阵、黑曜石熔岩拱、行星浑天仪信标、粉橙珊瑚珍珠拱、冰晶雪宫）。未改动 `src/slime/` 与 `src/game/game.ts`。
- **验收与证据**：生产构建 `home-CJGEPpPL.js`；`npm run check`、`npm run catalog:check`、`npm test`（2,324/2,324 通过，含 30 星全量地形确定性/停靠点/入水/水系植被覆盖单测）全部通过；独立无头 Chrome 三套回归 `scripts/qa-star-travel.py`（`--showcase` 30 星图+10 座新星双机位实拍、`--desktop` 往返与地图上下拖转、全量触屏/性能回归）全部 0 报错通过，60 FPS，往返显存无泄漏（`qa/evidence/star-30-*.jpg`、`qa/evidence/star-30-showcase.json`）。
- **下一步**：待用户本机试玩体验 30 座星球的地貌、湖河水系、植被与建筑地标风格，确认后续是否需要为特定星球增加专属互动或动物生态。

## 2026-12-04 · 凝露星旅画质与球面交互升级 + 视角/UI/星球地图全向旋转修复

- **做到哪**：
  1. **光照、IBL、远景星球与后处理全面对齐凝露岛**（[art.ts](../../src/star/art.ts)、[optics.ts](../../src/star/optics.ts)、[body.ts](../../src/star/body.ts)、[travel.ts](../../src/star/travel.ts)）：补齐每星专属 PMREM 环境贴图（`bakePlanetIBL`）+ 三点光照（主太阳、天海反向补光、半球光）+ 建筑/树木水彩柔光；`PlanetOptics` 覆盖 `chart`/`cruise`/`landing`/`walk` 全阶段（MSAA + 不透明捕获 `opaqueCopy` + Multi-Bounce GTAO + 软膝双遍高斯 Bloom + 凝露岛同款 `watercolor`/`classic` 双画风后处理）；整球远景与星图开启自适应柔和方向投影，新增双层外大气光晕壳、绘本草坪远景微花纹、立体草皮翻边投影、蓬松云团远树/圆润雪松、奶油环星云与清爽青蓝星海背景；修正 `PlanetBody` 史莱姆光源同步至球面太阳并使用色调映射后的 `resolvedTarget` 折射。
  2. **全星静态球面草地与野花重构**（[ecology.ts](../../src/star/ecology.ts)）：移除旧版每走 3 米 CPU 销毁重建 20m 格子的硬切逻辑，改为降落一次性预烘焙的静态球面分块（32 B/实例紧凑属性，11 叶弧形丰满草簇）+ 仅做球面地平线背面与视锥剔除 + 连续按序 GPU 距离稀释与草宽补偿，草地与野花平滑铺满可见坡面直达天际线；同步实时太阳方向至树叶着色器，精细树切换距离提升至 105 m。
  3. **球面三大史莱姆交互**（[fx.ts](../../src/star/fx.ts)）：新增 `PlanetMeadowMotion`（球面切向拨草、摊开加宽、冲刺与滞留回弹轨迹）、`PlanetTrail`（球面六元素贴地液膜/微气泡/物理裂纹/雪辙 + 火苗 + 贴坡雷弧）、`PlanetWaterFX`（入水皇冠水花、星球真实重力水珠、12 槽球面接触涟漪尾波、水下气泡与火系蒸汽）与 `PlanetSlimeShadow`（真实方向投影与元素接触光圈）；球面水面升级为背景折射、Beer-Lambert 深度吸收、双层柔和岸沫与水下仰望斯涅尔窗口。
  4. **鼠标视角、HUD 菜单与星球地图全向旋转对齐凝露岛**（[travel.ts](../../src/star/travel.ts)、[home-hud.ts](../../src/star/home-hud.ts)、[travel.css](../../src/star/travel.css)、[world.ts](../../src/star/world.ts)、[guide-catalog.ts](../../src/ui/guide-catalog.ts)）：落地漫游接入与凝露岛一致的自由鼠标转视角（浏览器 Pointer Lock + 桌面 Tauri `setDesktopLook` 隐藏光标并跟手旋转、按住 `Alt` 临时显示光标、打开 F1/F2/B 菜单或 `M` 星球地图自动释放光标、关闭后自动恢复）；修复 `M` 星球地图仰角被 `1.02` 锁死导致只能左右转的问题，按缩放平滑放开俯仰区间至 `[-1.42, 1.42]` 支持南北半球全向拖转；F2 快捷菜单新增「切换画风」，同步更新操作提示条与横竖屏 F1 帮助，修复点击 F1 遮罩关闭时 `help` 状态残留。未改动 `src/slime/` 与 `src/game/game.ts`。
- **验收与证据**：生产构建 `home-vTZRiyq1.js`；`npm run check`、`npm run catalog:check`、`npm test`（2,326/2,326 通过，含星旅 17 项专项单测）全部通过；独立无头 Chrome 桌面与触屏生产回归 `scripts/qa-star-travel.py` 0 报错通过，实测验证 `M` 星球地图南北半球上下拖转、F2 画风切换、`Alt` 键、F1 遮罩关闭及横竖屏帮助，三颗星 60 FPS，3 次往返凝露岛几何与纹理计数稳定无泄漏（`qa/evidence/star-*.jpg`、`qa/evidence/star-desktop-map-south.jpg`、`qa/evidence/star-results.json`、`qa/evidence/star-desktop.json`）。
- **下一步**：待用户本机试玩确认星球漫游鼠标手感、F2 菜单与 `M` 星球地图上下左右环视体验，确认后再推进其余星球扩展。

## 2026-12-04 · 凝露星旅三颗样板

[进度与试玩](../progress.md) · [任务卡](../../tasks/cards/star-travel.md) · [验收记录](../../tasks/reports/star-travel.md)

玩家反馈落地体验和凝露岛割裂。已将落地 HUD、F1 教程、F2 菜单、手账图鉴、头像和触屏操作接回原组件。球面使用凝露岛水面函数、地表纹理、树木花卉、鱼类和林栖建筑，星图拉开前后距离。星旅场景由 `src/star/travel.ts` 管理，地表采样和运动在 `world.ts`，界面接入在 `home-hud.ts`。

生产构建 `home-Bw_QDnFe.js` 已通过类型检查、2321 项测试、构建、目录校验、无头触屏和桌面往返。实测含模型加载失败恢复与刷新续玩。

下一步请玩家从外海航图体验三颗样板，重点确认与岛上的视觉连续性、球面镜头、低重力和操作。等待确认期间不扩展另外 27 颗。经营、完整战斗和移动真机性能仍待后续。证据在本机 `qa/evidence/star-*`。

## 2026-12-03 · 凝露小院雪地三人招式录像

- 最终完整版（本地视频 `island-forms-winter-0740-snow.mp4`）采用冬季落雪、北京时间 07:40、单画面无小窗。此前晴天绿草版本保留，后续以文件名含 `snow` 的版本为准。[预览](../../qa/evidence/island-forms-winter-0740-snow.jpg) · [复录说明](../../tasks/reports/island-forms.md)
- 三人分别展示四段普攻、重击、闪避、原生 E/R/Q 和各十招习得技能。已核对全部 30 个习得招式名、释放事件、终式节拍、天气及 4500 帧成片。使用临时存档，无游戏逻辑改动。类型检查、2309 项测试和隔离生产构建通过。下一步由玩家确认镜头和雪地特效观感。

## 2026-12-03 · 场景受击反馈

- [凝露岛](http://127.0.0.1:5278/)已接入史莱姆本体、三人和借招的场景碰撞反馈。生产包 `home-BjHpP6qs.js`。没有更改按键、关卡目标或存档格式，未重打桌面包。
- 近身、投射、范围、波面按各自命中节拍反馈。无锁定时部分落点会收至障碍前。范围采样和碰撞体轮廓仍有精度限制。下一步由玩家试听并确认强度。[验收和截图](../../tasks/reports/island-scenery.md)

## 2026-12-03 · 三人四段普攻与杖芯光环

- 刷新[凝露岛](http://127.0.0.1:5278/)连续轻点普攻。湫比横扫、反挑、前刺、下斩，末段绽开金蓝星芒。妮儿四种挥杖动作，蓄力和释放取杖芯坐标。糯糯第四拍复用完整重击，命中消耗花音。可提前缓存下一击，保留长按重击。
- 生产包 `home-p6kAAyg1.js` 与含 FrostFocus 的新版 Qgirl.glb 配套。独立无头验证鼠标、触屏、横竖屏帮助、正常和提前连点。湫比 376 帧未检出剑身或护手穿身，妮儿 212 帧光环中心对齐。未重打桌面包。下一步由玩家确认打击节奏和亮度。[四段与检查](../../tasks/reports/island-combos.md)

## 2026-12-03 · 凝露岛三人右手握姿

- 刷新[本机凝露岛](http://127.0.0.1:5278/)，长按 Tab 换形，移动时按 Shift 加速。菲比收指握剑并改为体侧持剑跑，糯糯持玫瑰指挥棒，妮儿持冰晶法杖「霜弦月」。三人共用各自的右腕绑定，握型固定。保留 VFX 原件、战斗动画与技能。
- 生产包 `home-BaCiVyyZ.js` 配新版三个 GLB。类型检查、2298 项测试、构建和目录检查通过。菲比七段移动共 672 个采样点未检出剑身或护手穿身。下一步由玩家确认握姿、跑动和接招观感。未更新桌面安装包。[岛上合照](../../qa/evidence/island-grips-island.jpg) · [握姿与验收](../../tasks/reports/island-grips.md)

## 2026-12-03 · 凝露岛探索头像栏

- 刷新[本机凝露岛](http://127.0.0.1:5278/)即可在本体探索时点左侧头像或按 1–6 换系。探索短条显示下一场满血，邀战时按各系实际生命更新。已移除探索时重复的底栏，触屏跳跃、闪避和技能分开。
- 验收包 `home-BaCiVyyZ.js`。类型检查、2295 项测试、生产构建和目录检查通过。六种窗口尺寸验证换系，桌面及手机横竖屏验证邀战帮助和往返。未更新桌面安装包。下一步由玩家确认头像大小和触控手感。[同截图比例](../../qa/evidence/island-tiers-explore-1014.jpg) · [记录](../../tasks/reports/island-tiers.md)

## 2026-12-03 · 分档习招、装配与幻影协作

- [本机试玩](http://127.0.0.1:5278/)已复测合入探索头像的生产包 `home-BaCiVyyZ.js`。点击幻形再选技能装配，或长按 Tab 后按 E。六系与三人独立保存，E/R 最多借一招，Q 专属。旧档人形保留，按下一次胜利难度补招。
- 本体实战打赢满血噩梦妮儿，一次学齐十招。独立无头桌面及手机横竖屏验证装配、读档、借招、重击、终式和 F1。下一步由玩家确认冷却、幻影辨识度及实机触控手感。[记录](../../tasks/reports/island-loadout.md) · [装配](../../qa/evidence/island-loadout-kit-1280.jpg) · [胜利](../../qa/evidence/island-loadout-victory-1280.jpg)

## 2026-12-03 · 六系生命与伤害分配

- [凝露岛](http://127.0.0.1:5278/)生产包 `home-gE9UE3rM.js`。邀战四档使用同一套本体分工。生命合计 6000，短条各按本系上限，普攻和 E/R/Q 按出招属性逐击计算。幻形沿用当前生命，招式保留原伤害。
- 类型检查、2290 项测试、构建与目录检查通过。已测六系四段普攻、18 个技能、风暗长按 Q、旧档三场首胜、阵亡接力、横竖屏帮助与重试。暗 Q 点按 211、持续命中 355，火 Q 单次 315。下一步由玩家确认各系强弱和切换节奏。[逐招记录](../../qa/evidence/island-tiers-profiles.json) · [验收报告](../../tasks/reports/island-tiers.md)

## 2026-12-03 · 凝露岛四档邀战与六系头像

- 本机生产包 `home-CpoAvO6K.js`。在[凝露岛](http://127.0.0.1:5278/)按 M 追踪来客，靠近按 F 选难度。三人各移植十招，普通保留旧打法，中等三招，困难加强穿插，噩梦另七招。六系独立计血，倒下按键位接力。左侧为新绘头像和短血条，底部保留当前数值。
- 类型检查、2288 项测试、生产构建与目录检查通过。独立无头浏览器覆盖三人共 30 招和触屏横竖屏。
- 旧格式测试存档用本体打赢中等妮儿、困难湫比、噩梦糯糯，各解锁一次并获 15 贝壳。下一步由玩家确认头像大小、预警辨识度和各档节奏。详见[验收记录](../../tasks/reports/island-tiers.md)与[阵亡接力画面](../../qa/evidence/island-tiers-phoebe-comet-1280.jpg)。

## 2026-12-03 · 本体六系追击与逐击受击

- 生产包 `home-DxYxvsvb.js`，关原 `battle-preview-DPq4c8cT.js`。风雷物普攻按敌我间距扑击，水火暗保持中距离。岛上本体逐击判定钟盾、破盾和闪避，再显示伤害与播放反馈。
- 从 2.9 米以相同操作攻击妮儿，旧包风系首轮落空，终包四段均接触。补测疾风 E 打断普攻时前移 4.50 米，随后三帧折返为零。关原 42 种动作、岛上两名对手各 18 招技能、旧档三人首胜及横竖屏操作均已回归。
- 待玩家在[凝露岛](http://127.0.0.1:5278/)与[关原](http://127.0.0.1:5278/level.html?id=1021-rpg)确认连续追击、盾面辨识和终击力度。[原声前后对照](../../qa/evidence/slime-arpg-comparison.mp4) · [完整验收](../../tasks/reports/slime-arpg.md)

## 2026-12-03 · 三人跳跃、加速跑与闪避修正

生产包 `home-VQa_KgJ-.js` 已接入五段重新选取的 Mixamo 动作。三人均在独立无头 Chrome 中跳过 0.70 米测试栏、落地并接回跑步。岛上已有建筑边缘也能触发越障姿势，前方有其他结构时仍会受到碰撞阻挡。类型检查、2,273 项测试和构建通过。下一步由玩家试玩确认动作手感。[三人动作图](../../qa/evidence/island-forms-air-sprint-dodge.jpg) · [试玩](http://127.0.0.1:5278/)

## 2026-12-03 · 松果林追踪糯糯

- 修复三位来客共用地图追踪里把片区地标当作抵达条件的问题。未发现时显示当天空地的搜寻圈，发现后换头像并继续导航至邀战距离；在终点等待模型加载时保留追踪。
- 地面改用抬起前端的亮黄色箭头，深色描边在草地和雪地上均可辨认。[桌面草地](../../qa/evidence/island-forms-forest-trail-desktop.jpg) · [手机雪地](../../qa/evidence/island-forms-forest-trail-phone.jpg)
- 本地生产包 `home-CnHZ5Elr.js`。用一份已有当日站位的存档从旧松果林问号出发，走约 71 米后在糯糯面前按 F 开战。另一次特意延迟糯糯模型加载，也能从同一起点抵达并邀战。[本机试玩](http://127.0.0.1:5278/) · [地图与路线验收](../../tasks/reports/island-forms.md) · [找到糯糯的画面](../../qa/evidence/island-forms-forest-search-found.jpg)

## 2026-12-03 · 妮儿闪避起步时被钟裂终式破盾

- 已在上一生产包复现：妮儿闪避起步时按 Q，演出期间人和骨骼均静止，但解冻后 0.25 秒滑出 2.94 米。破盾现在清除未完成的闪避和待发招式。两人贴身时由靠过来的玩家让位，妮儿的落脚点保持不动。
- 新生产包 `home-CBy01rk8.js` 已按同一路线重测。时停和破盾期间脚下位移均为零，妮儿重新架盾后能继续施法。[试玩](http://127.0.0.1:5278/) · [定点侧视与实战镜头](../../qa/evidence/island-forms-guardian-break.mp4) · [修复前](../../qa/evidence/island-forms-guardian-break-before.json) · [修复后](../../qa/evidence/island-forms-guardian-break.json)

## 2026-12-03 · 人形 Q 时停、角色播片与收招返位

- 使用三种人形按 Q 会定住当前对手与在途的敌方招式。四刀碎钟、三次钟鸣和五拍花谱各有专属屏幕动画。人形施法时已拦住史莱姆本体的元素招式。
- 湫比收招从演出最后机位平滑回交，演出替身对齐脚底和骨盆。结算面板保留对手最后的位置，回到岛上后可以看见她步行返回，也能在途中再次邀战。最终生产包为 `home-CN_regpo.js`。
- [本机试玩](http://127.0.0.1:5278/) · 冬季 07:50 三场修正版实战（本地视频 `island-forms-ultimate-stop.mp4`） · [结算与冻结逐帧数据](../../qa/evidence/island-forms-ultimate-stop.json) · [验收记录](../../tasks/reports/island-forms.md)。下一步由玩家试玩确认收招过渡和三种演出的亮度与手感。

## 2026-12-03 · 三人跳跃、战斗镜头、血条与冬晨实录

- 湫比、妮儿、糯糯都已在主岛按 W、Shift、空格实测走跑、起跳、腾空、下落、落地恢复。Mixamo 曲线已嵌入各自模型，原版技能保留。玩家生命固定屏底，对手生命和妮儿钟盾随头部投影；已验证桌面和手机横竖屏。
- 当前生产构建 `home-BuZ8rYFJ.js`。冬季 07:50 的三场实战均由游戏运行 AI、伤害和大招镜头，从邀战录至结算。成片 38.33 秒、1080p30、有游戏音效，已整片解码，三个角色的终式节拍均通过校验。
- [本机试玩](http://127.0.0.1:5278/) · 完整录像（本地视频 `island-forms-winter-0750.mp4`） · [十态分解](../../qa/evidence/island-forms-mixamo-poses.jpg) · [验收报告](../../tasks/reports/island-forms.md)

## 2026-12-03 · 凝露岛三人挑战与幻形（本地生产构建）

- 从旧档用史莱姆分别首胜三人，逐人解锁，每人得到 15 贝壳。已验证战中换形、认输、离场重试、落水安全结束、三个外岛移动出招、同日续档和跨日换点。建造、历史关卡、羽毛球和掌舵均在退出后恢复人形。手机横竖屏已用触摸实际换形并出招。
- 钟裂终式原有的四路火、冰、金、碎裂光改为在钟壳和碎片材质内结算，保留原工程的光位与亮度曲线。类型检查、2,254 项测试、生产构建及目录检查通过。
- 当前试玩入口为 [凝露岛](http://127.0.0.1:5278/)。按 M 读线索、F 邀战、长按 Tab 切换形态。下次按玩家对三人还原度、亮度和战斗手感的反馈调整。[验收报告](../../tasks/reports/island-forms.md) · [主流程数据](../../qa/evidence/island-forms-results.json) · [活动往返数据](../../qa/evidence/island-forms-activities.json)

## 2026-12-02 · 凝露岛三人挑战与幻形（按用户要求暂停）

- **已接入** 湫比、妮儿、糯糯的游戏模型、原动作、独立招式和 AI、岛上实战、地图线索、每日选点、首胜解锁、贝壳、长按 Tab 轮盘、触屏与 F1。改动在本地工作区，未提交。项目同时有桌面版和运动公园的既有改动。
- **已验证** 在 ×3 本体挑战伤害倍率下，旧档史莱姆分别击败三人，每人首次获胜解锁并发 15 贝壳。桌面轮盘、三套终式、战中换形共享生命、认输和 12 项专项回归通过。类型检查、生产构建及目录检查通过。较早一次全量测试通过 2,242 项，增加专项测试后的最终全量重跑随暂停停止。
- **明天从这里继续** 运行生产构建和 5278 端口的本机服务，再运行 `python scripts/qa-island-forms.py --base http://127.0.0.1:5278`。上一次扩展验收在认输后进入建造模式的断言处停止；脚本已在按 V 前补一帧刷新战斗 HUD，等待验证。接着核对退出建造恢复幻形、三个外岛往返、刷新续档、手机横屏帮助及最终性能记录，重跑全量测试。玩家目测与手感留待试玩。
- [制作报告与验收口径](../../tasks/reports/island-forms.md) · [三人与原工程对照](../../qa/evidence/island-forms-visual-comparison.jpg) · [任务卡](../../tasks/cards/island-forms.md)

## 2026-12-01 · 运动公园球类手感、视角与 AI 优化

- **做到哪**：
  1. **羽毛球与网球击球分化及物理升级**（[sports-match.ts](../../src/home/sports-match.ts)）：取消普通回合 `1.6s` 飞行时长下限（保留发球 `≥ 1.62s` 可读性与既有测试），引入羽毛球气动陡坠阻力与动态过网高度解算；`F` 轻点/长按蓄力与 `WASD` 前后左右控制实现高远球、快速平抽、`Space` 网前轻吊、中后场**真实腾空跳起扣杀**（`lift`）与远球**鱼跃救球**（`dive`），并加入卡点挥拍精准加速奖励；网球同步支持平抽/放短/高吊/高压与按球种区分的动态弹地。
  2. **隔网 AI 可战胜性平衡**（[sports-match.ts](../../src/home/sports-match.ts)）：加入来球反应延迟 `aiReact`、合理下调跑动覆盖速度与体力消耗，并按拉扯距离决定被动过渡球，使调动跑位、网前轻吊与斜线跳杀可打出真实制胜分。
  3. **篮球与足球防守交互完善**（[sports-match.ts](../../src/home/sports-match.ts)）：无球时按 `F` 可主动掏球/铲断抢球；篮球持球按 `Space` 改为地面突破加速，无球按 `Space` 保持起跳封盖/抢板；足球高蓄力可踢出低平重炮。
  4. **沉浸式追尾视角、姿态与 F1 帮助**（[sports-session.ts](../../src/home/sports-session.ts)、[sports.ts](../../src/life/sports.ts)）：羽毛球与网球默认启用后场过网追尾视角并随视角自动对齐 `WASD` 映射，支持 `V` 键及界面按钮切换侧视转播；补充羽毛球飞行切线朝向、扣杀/平抽拖尾、红圈扣杀预警、跳杀微震与横竖屏 F1 帮助同步（未改动 `src/slime/` 与 `src/game/game.ts`）。
- **验收与证据**：`tests/home-sports.test.ts` 新增 4 项规则测试（17/17 通过），`npm run check`、`npm run build`、`python scripts/qa-home-sports.py --ball-pace` 与横竖屏羽毛球/网球实机验证通过。实机截图留存于 [羽毛球追尾横屏](../../qa/evidence/badminton-chase-wide.jpg)、[羽毛球追尾竖屏](../../qa/evidence/badminton-chase-portrait.jpg)、[跳起扣杀与拖尾](../../qa/evidence/badminton-jump-smash.jpg)、[切换侧视](../../qa/evidence/badminton-side-view.jpg)、[网球追尾](../../qa/evidence/tennis-chase-wide.jpg)、[横屏帮助](../../qa/evidence/badminton-help-wide.jpg)、[竖屏帮助](../../qa/evidence/badminton-help-portrait.jpg)。
- **下一步**：等待全量 `npm test` 收尾及用户本机试玩确认各球类手感与视角切换体验。

## 2026-11-30 · 桌面原生全屏与鼠标转向

桌面图标已换成顶着金色纸船的薄荷色史莱姆。PNG 母版、多尺寸 Windows ICO 和 Mac ICNS 都在 `src-tauri/icons/`，发行包沿用原文件名。

Windows 和 Mac 桌面版默认原生全屏，F11 和港口 F2 菜单可以切换窗口。自由漫游默认隐藏光标，鼠标无按键移动同时支持水平转向和俯仰。按住 Alt 临时释放，F1、F2 菜单显示光标，回到游戏自动恢复。桌面版在接近窗口边缘时通过原生窗口回中。Windows 已测原生窗口和 3840×2160 全屏往返，Mac 全屏与触控板手感待本机试玩。[试玩说明](../desktop-trial.md) · [打包与回归](../../tasks/reports/desktop-trial.md)

## 2026-11-30 · README 与 GitHub 同步

README 已按当前凝露港、外海三岛、六门、六属性、存档和桌面版重写。宣传成片目录 `qa/classic-promo/` 与 Python 字节码不再入库。下一步由玩家按新说明从 `http://127.0.0.1:5180` 进港试玩。

## 2026-11-30 · 五属性普攻与六属性技能音效

水、风、火、雷、暗各有四段独立普攻，六种属性的 E、R、Q 各有独立施放声，物理普攻继续使用旧项目录音。凝露港和关原分别验证了 42 个实际动作，访客切磋复核水、雷两组。类型检查、2,238 项测试、构建和四岛音频回归通过。下一步由玩家试听连打响度和雷系脉冲。[32 秒试听](../../qa/evidence/element-action-audio.m4a) · [分段位置与验收](../../tasks/reports/element-action-audio.md)

## 2026-11-30 · 四岛配乐与史莱姆、天气和海浪原声

四岛改为各自的用户录音循环。凝露港及外岛探索使用原 Slime 的移动、跳跃、攻击和入水采样，天气使用 UltraDynamicSky 的雨、风、远雷、雪地、湿地与沙声；海浪与流水分别来自同工程的 Fishermans_Cabin 和 CityPark。无头浏览器核对了四岛曲尾循环、移动启停、真实水面和雪沙接触、音量与后台续播。类型检查、2,236 项测试及生产构建通过，下一步由玩家试听音量平衡。[58 秒试听](../../qa/evidence/island-audio-preview.m4a) · [来源及验证](../../tasks/reports/slime-recorded-audio.md)

## 2026-11-30 · 水系普攻与 E、R 边缘光

四段普攻的水流、E 泡膜和 R 浪壁加了淡青色菲涅耳边光。已从凝露港木靶旁核对六招的日间与夜间画面，Q 凝时保持原效果。下一步由玩家确认常规视角下的亮度。[对照图与试玩路线](../../tasks/reports/water-combat-rim.md)

## 2026-11-30 · 风车石阶与羽毛球场岸坡

19 级石阶已全部露出，史莱姆能步行登上木平台再走回坡脚。首次加载会按存档中的运动公园位置生成岸坡，默认和东移园址均已核对草根落点。两处各留有三个角度的实景，待用户试玩确认。[实景与回归记录](../../tasks/reports/home-windmill-court-bank.md)

## 2026-11-30 · 凝露港画质提升第二轮

垂柳换成生成的骨架树，松的针叶层和松枝加密，月洞门换成生成建筑（真实圆洞、六角漏窗、瓦垄压顶），沧阙岛约 5.5 MB 闲置贴图已删。类型检查、2,237 项测试和构建通过；与基线构建交替测量，帧时间差在 ±0.5 ms 内（测量时机器有其他负载）。沼泽保护区的垂柳和建造菜单缩略图仍是旧的；徽派民居等其余建筑仍是 GLB。下一步等用户看过垂柳和月洞门，再用同一套瓦垄生成器做徽派民居；删除 `build-moon-gate.glb` 要用户先确认。[报告与证据](../../tasks/reports/home-fidelity.md)

## 2026-11-30 · 凝露港画质提升第一轮

阔叶树改为骨架树（香樟、银杏、枫三种树形），地表加了坡面裸土、汇水湿泥、树下苔土和远处草丛明暗，地面和草叶按俯视烘焙的天空可见度图在树下、檐下变暗，表面贴图提到 256 px。类型检查、2,235 项测试和构建通过；高画质八机位帧时间中位数变化在 ±0.2 ms 内，主通道绘制调用多 0–11 次。垂柳、松、灌木、参数化江南建筑和路径控制贴图没有做；没有用 Worker 和 WebGPU。下一步等用户确认树和草地暗部的观感，再做垂柳与松；下线建筑 GLB 和清理沧阙闲置资源都要用户先确认。[报告与证据](../../tasks/reports/home-fidelity.md) · [美术圣经](../home-art-bible.md)

## 2026-11-30 · 清透原版 4K 一分钟审片

已按极致画质重录并交付 60 秒、15 镜的宣传样片，凝露港开场改为面向风车的环绕。4K/1080p 两份均保留游戏原声，音乐为零。等待用户确认样片后再继续长片。[审片文件与逐镜说明](../../tasks/reports/classic-promo.md)

## 2026-11-30 · Windows / Mac 桌面试玩包

Windows x64 离线安装包已生成并实际安装，隔离环境内通过网页存档导入、时光门往返和重开续档。Mac 通用 DMG 构建材料已生成，下一步在用户的 Mac 上双击脚本制作并试玩。腾讯电脑管家隔离了首次构建使用的 NSIS 0.6.1 辅助插件；最终使用的 0.5.3 插件已核对官方指纹。类型检查、2,231 项测试和构建通过。[产物、告警和验收记录](../../tasks/reports/desktop-trial.md)

## 2026-11-30 · 六元素 Q 首发预热

凝露港、关原战场和访客切磋现在等技能资源就绪才开放操作。RTX 4090 中画质的 12 组独立冷启动中，第一发 Q 的新增技能程序均为零。六种元素首发最长帧的中位数，港口从 3656 ms 降到 457 ms，战场从 2985 ms 降到 22 ms。港口刚进场仍会遇到场景模型串流长帧，先空跑 90 帧后首次水 Q 为 28 ms。类型检查、2231 项测试及构建通过，手机性能与本机实玩手感待用户确认。[完整逐元素对照](../../tasks/reports/magic-q-prewarm.md) · [黑洞画面](../../qa/evidence/magic-q-prewarm.jpg)

## 2026-11-30 · 每岛一百个空地

上一轮 48 个点里，沧阙有 10 个落在树冠里，亚特兰蒂斯有 17 个，四津有 7 个树冠和 3 个建筑。已按建筑碰撞盒和树冠半径重铺，每岛 100 处，复核后没有再落进建筑或树冠。每天的 17 位从这 100 处里按日期随机落点。 [站位总览](../../qa/evidence/history-people-slots-spread.jpg)

## 2026-11-30 · 外岛访客站位铺开

三座岛的访客原来挤在港口到主殿的一条街上。现在每岛 48 个站位，铺在大约一公里见方、和码头相连的平地上。每天仍抽 17 人，这 17 人的东西、南北跨度大约 1200 米。原有的港口、桥和殿前 8 处保留。地图说明改成从港口往东南西北多少步。 [站位总览](../../qa/evidence/history-people-slots-spread.jpg)

## 2026-11-30 · 凝露港 3D 水彩绘本渲染升级

- **做到哪**：
  1. **画风切换状态与参数扩展**（[style-pref.ts](../../src/home/render/style-pref.ts)、[params.ts](../../src/home/render/params.ts)、[calibrated-params.ts](../../src/home/render/calibrated-params.ts)、[garden-stage.ts](../../src/home/garden-stage.ts)）：默认启用 `watercolor`（水彩绘本），保留 `classic`（清透原版）实时切换，支持 `localStorage['slimefable.renderStyle']`、`?style=` 与 `?tune=1` 4 项水彩参数滑条，外岛经 `uSourceIsland` 自动淡出。
  2. **吉卜力分色调色与 0 额外场景 Pass 水彩后处理**（[postprocess.ts](../../src/home/render/postprocess.ts)、[pipeline.ts](../../src/home/render/pipeline.ts)、[pbr-materials.ts](../../src/home/render/pbr-materials.ts)、[terrain-splat.ts](../../src/home/render/terrain-splat.ts)、[graphics.ts](../../src/game/graphics.ts)）：恢复通透 HDR Bloom、冷青暗部×暖奶油高光、青碧海色与远山湛蓝空气透视；新增单遍全屏 `WATERCOLOR_PAINTERLY_FRAG`（分档 Kuwahara/双边水彩笔触 + 边缘积色 + 暖棕蘸水笔轮廓/折角描边 + 冷压棉纸肌理），严格保持整场景 2 次渲染；PBR 材质注入冷天空暗面补光，石板铺装暖化为象牙石板+暖棕苔缝，下调中低画质 `fogMin`。未改动 `src/slime/` 与 `src/game/game.ts`。
  3. **UI 画风入口与柔焦联动**（[game-ui.ts](../../src/ui/game-ui.ts)、[watercolor-theme.css](../../src/ui/watercolor-theme.css)）：标题页与暂停菜单加入「画风」下拉切换，B 键手账与全局遮罩增强 `blur(5px) saturate(1.08)` 背景柔焦。
- **验收与证据**：新增 [watercolor-render.test.ts](../../tests/watercolor-render.test.ts)；`npm run check`、`npm test`（2,231/2,231 通过）、`npm run build` 均通过；独立无头 Chrome 生产构建回归 `python scripts/qa-watercolor-render.py` 0 报错通过，4 机位前后对比与实机图留存于 [广场对比](../../qa/evidence/render-wc-compare-plaza.jpg)、[海湾对比](../../qa/evidence/render-wc-compare-coast.jpg)、[航拍对比](../../qa/evidence/render-wc-compare-aerial.jpg)、[贴地斜视对比](../../qa/evidence/render-wc-compare-lowangle.jpg)、[广场全图](../../qa/evidence/render-wc-full-plaza.jpg)、[海湾全图](../../qa/evidence/render-wc-full-coast.jpg)、[手账背景柔焦](../../qa/evidence/render-wc-journal.jpg)、[竖屏低画质](../../qa/evidence/render-wc-portrait.jpg)。
- **下一步**：待用户本机实玩验收水彩绘本与清透原版实时切换、漫游移动时的描边稳定性及白天/黄昏/夜晚观感（可用 `?tune=1` 现场微调 4 项水彩滑条）。

## 2026-11-30 · 方向 A 水彩手账绘本风 UI 改版

- **做到哪**：
  1. **手绘水彩视觉底座与图标库**（[watercolor-assets.ts](../../src/ui/watercolor-assets.ts)、[hand-icons.ts](../../src/ui/hand-icons.ts)、[watercolor-theme.css](../../src/ui/watercolor-theme.css)）：以零外部 CDN 的程序化 SVG Data-URI 构建冷压水彩纸纤维纹、3 套蘸水笔 9-slice 边框（卡片/便签/按钮）、粉/青/赭三色和纸胶带、朱红火漆印章按钮、黄铜图钉便签与线装书脊缝线；绘制 62 枚蘸水笔+水彩淡彩 SVG 图标并提供 Emoji 兼容映射，全面替代核心 UI 中的操作系统彩色 Emoji。
  2. **标题页、主 HUD、史书与 B 键手账重做**（[game-ui.ts](../../src/ui/game-ui.ts)、[life-ui.ts](../../src/ui/life-ui.ts)、[ui.css](../../src/ui/ui.css)、[level-ui.ts](../../src/ui/level-ui.ts)）：标题页升级为暖水彩雾纱 + 虚线朱砂邮戳 + 和纸胶带档案卡 + 朱红火漆主按钮；主 HUD 升级为铜钉微斜目标便签、手绘珠光贝壳牌与水彩快捷菜单；史书与 B 键手账改版为线装水彩本，配多色水彩书签页签、水彩丝带活跃度条、礼袋/火漆档位节点与火漆领奖按钮；20 个历史关卡通过共享变量与 `level-ui.ts` 自动继承手绘纸墨风格。
  3. **建造草图板、彩陶技能栏与港内子面板统一**（[build-studio.css](../../src/ui/build-studio.css)、[build-ui.ts](../../src/ui/build-ui.ts)、[build-studio.ts](../../src/ui/build-studio.ts)、[slime-hud.css](../../src/ui/slime-hud.css)、[slime-hud.ts](../../src/ui/slime-hud.ts)、[companion-panel.css](../../src/ui/companion-panel.css)、[companion-panel.ts](../../src/ui/companion-panel.ts)、[orchard.css](../../src/ui/orchard.css)、[sports.css](../../src/home/sports.css)、[ecology.css](../../src/home/ecology/ecology.css)、[people.css](../../src/home/people/people.css)、[map.css](../../src/home/people/map.css)、[duel.css](../../src/home/people/duel.css)）：建造工作台由森绿后台表单改版为冷压水彩草图板并修复 6 页签 3×2 均衡布局；元素与 `E / R / Q` 技能栏改版为彩陶水彩徽章托盘（未改动 `src/slime/` 与 `src/game/game.ts`）。
- **验收与证据**：新增 [watercolor-ui.test.ts](../../tests/watercolor-ui.test.ts)；`npm run check`、`npm test`（2,228/2,228 通过）、`npm run build` 均通过；独立无头 Chrome 生产构建横竖屏回归 `python scripts/qa-watercolor-ui.py` 与 `python scripts/qa-save-daily-codex.py` 均 0 报错通过，实机截图留存于 `qa/evidence/wc-*.jpg`（[标题页](../../qa/evidence/wc-title-desktop.jpg)、[主HUD](../../qa/evidence/wc-hud-desktop.jpg)、[今日日常](../../qa/evidence/wc-journal-desktop.jpg)、[史书](../../qa/evidence/wc-book-desktop.jpg)、[建造素材库](../../qa/evidence/wc-build-library-desktop.jpg)、[存档管理](../../qa/evidence/wc-save-desktop.jpg)、[F1帮助](../../qa/evidence/wc-help-desktop.jpg)、[竖屏HUD](../../qa/evidence/wc-hud-portrait.jpg)、[竖屏手账](../../qa/evidence/wc-journal-portrait.jpg)）。
- **下一步**：待用户本机实玩验收水彩纸墨质感、和纸胶带/火漆按钮观感及手机竖屏交互手感。

## 2026-11-30 · 四岛光影与植被

亚特兰蒂斯和四津岛补齐分档植被、细波、平面倒影及受阴影影响的水光。沧阙岛补高精树冠与逆光，凝露港调整远树、花带和镜湖。沿用原位置、碰撞、水位与存档键，三个外岛已重烘远景底色。低画质横屏和竖屏均未请求新增高精分包。无头复验三岛连续返港和两处运河进出水，水面登记返港后回到 8。类型检查、2,225 项测试和生产构建通过。亚特兰蒂斯桥上白天和黄昏的固定分辨率 P95 仍超预算，下一步复测玩家观感、现场帧时间和手机真机帧率。 [同机位对照与性能记录](../../tasks/reports/four-island-render-quality.md)

## 2026-11-30 · 亚特兰蒂斯地面材质恢复

对照独立原作与首次接入提交 `ebb53ac`，确认南港台地漏接石砖着色，城区地面被通用地形着色接管，打包时也漏了花床遮罩。现已恢复南港浅色石砖纹理、砖缝及台阶纹理，并按原作遮罩区分城区铺装、草地、花床与踏石。沿用现有纹理资源，重烘了亚特兰蒂斯远景底色。

独立无头浏览器通过南港平台、阶梯侧面、城区和低画质检查，核对三层平台的八处竖直射线并走回港入口。类型检查、2,222 项测试和生产构建通过。下一步由玩家确认实机观感。 [原作与修复前后](../../qa/evidence/atlantis-floor-materials-comparison.jpg) · [低画质](../../qa/evidence/atlantis-floor-materials-low.jpg)

## 2026-11-30 · 切属性连击与施法动作

切属性后清除旧普攻缓冲，新按下的普攻从当前元素第一段起手。水、火、暗施放 E／R／Q 时本体会压身和伸展，凝露港长按施法也会维持姿态。已在关原验证火切雷，在凝露港核对九招的实际软体网格，并同步凝露港、人物切磋和关原的 F1。2,220 项测试、生产构建和关卡目录检查通过。下一步由玩家确认动作观感。 [试玩与动作截图](../../tasks/reports/element-switch-cast-pose.md)

## 2026-11-30 · 泳池接缝与海中礁石

泳池平台外壳、倒角、内壁和台阶裁掉了重叠面。直边、转角和池内的 20 条测试射线由每条命中两层减为一层。五条浮标绳与梯子、台阶扶手立柱接入碰撞，泳池采用池内淡水水位。已实游验证横向接触浮标、沿绳游动及往返台阶，也完成了竖屏游泳比赛。 [池边两角度](../../qa/evidence/home-pool-seams-side.jpg) · [浮标接触](../../qa/evidence/home-pool-seams-swim.jpg)

近岸按实景海床的非均匀三角网格取高，水下石头沿模型脚部采样落底。近岸 180 个礁石实例均有对应碰撞，扩建后旧碰撞已回收。潜水实测横向撞礁，与实际海床射线结果一致。远洋 4 个分块共 40 处礁石的碰撞随加载同步，返港后回收。类型检查、2,218 项测试和生产构建全部通过。 [近岸礁石](../../qa/evidence/home-reef-contact-shore.jpg) · [海底实景](../../qa/evidence/home-reef-contact-seabed.jpg)

## 2026-11-30 · 存档系统 v2、非 6 门日常与全图鉴总览

- **做到哪**：
  1. **存档底座升级（Save v2）**（[save-codec.ts](../../src/game/save-codec.ts)、[save.ts](../../src/game/save.ts)）：保留原键 `slimefable.web.save.v1` 自动无损迁移老档，新增写入前自动滚动备份键 `slimefable.web.save.backup`、主档损坏自动恢复、`meta.revision` 跨页签合并防覆盖、地形笔刷浮点压缩、5MB 配额 70% 告警，以及含声音偏好的 `.json` 导出/导入、一键回滚与双确认重置；在标题页、暂停菜单与 F2 菜单接入「存档管理与备份」弹窗。
  2. **经济账本与建造快照**（[shell-wallet.ts](../../src/life/shell-wallet.ts)、[home-snapshots.ts](../../src/life/home-snapshots.ts)、[build-history.ts](../../src/home/build-history.ts)、[homestead.ts](../../src/home/homestead.ts)、[build-ui.ts](../../src/ui/build-ui.ts)）：保持贝壳单一主货币并新增 `wallet` 收支账本；修复建造撤销回滚每日日常问题；小院家具记录 `paidShells` 并支持按实付额退还；进入建造模式自动保存「进入建造前」安全点，新增「快照」页签支持最多 3 套家园布局方案（严格贝壳守恒）与建造资产统计。
  3. **统一北京时间时钟与除 6 扇门外的每日日常**（[clock.ts](../../src/life/clock.ts)、[daily-routine.ts](../../src/life/daily-routine.ts)、[game.ts](../../src/game/game.ts)、[plaza-life.ts](../../src/zones/plaza-life.ts) 等）：全项目统一按北京时间 `beijingDay()` 零点刷新；建立 6 大生活轨道 19 项非门类日常池（每日从 5 个不同轨道抽取 5 项），接入 0–100 活跃度与 4 档可领礼盒（25/50/75/100）、累计满勤不断签称号奖励，并在 B 键手账首页汇总今日委托板实时背包状态与港湾日常清单。
  4. **全图鉴补漏与 10 大分馆总览**（[codex.ts](../../src/life/codex.ts)、[life-ui.ts](../../src/ui/life-ui.ts)、[ocean-adventure.ts](../../src/home/ocean-adventure.ts)、[ranch.ts](../../src/life/ranch.ts)、[ecology/runtime.ts](../../src/home/ecology/runtime.ts)）：补齐深海 9 种潜游生物持久化（首次 +3🐚）与 24 道料理图鉴展示；修复 `ranch-pheasant`/`ranch-hare`/`ranch-red-panda` 错键并在迁移时自动补录；生态观察首次发现新增 +2🐚 与日常进度；B 键全图鉴升级为 10 维度看板、搜索筛选与里程碑领奖。
  5. **关内 F1 帮助同步**（[guide-catalog.ts](../../src/ui/guide-catalog.ts)）：新增「存档管理、每日日常与全图鉴」章节。
- **验收与证据**：新增 [save-system-v2.test.ts](../../tests/save-system-v2.test.ts)、[daily-routine.test.ts](../../tests/daily-routine.test.ts)、[codex-and-snapshots.test.ts](../../tests/codex-and-snapshots.test.ts)；`npm run check`、`npm test`（2,216/2,216 通过）、`npm run build` 均通过；独立无头 Chrome 生产构建横竖屏回归 `python scripts/qa-save-daily-codex.py` 0 报错通过，截图留存于 [今日日常桌面](../../qa/evidence/save-daily-journal-desktop.jpg)、[全图鉴桌面](../../qa/evidence/save-codex-desktop.jpg)、[存档管理桌面](../../qa/evidence/save-manager-desktop.jpg)、[建造快照桌面](../../qa/evidence/save-build-snapshots-desktop.jpg)、[F1帮助桌面](../../qa/evidence/save-help-desktop.jpg)、[今日日常竖屏](../../qa/evidence/save-daily-journal-portrait.jpg)、[存档管理竖屏](../../qa/evidence/save-manager-portrait.jpg)、[F1帮助竖屏](../../qa/evidence/save-help-portrait.jpg)。
- **下一步**：待用户本机试玩确认存档导入/导出体验、日常手账与全图鉴排版及建造快照手感。

## 2026-11-30 · 水系技能光照

水蛇、水牢泡和回澜采用场景主光的颜色和方向，泡膜改用透明混合，浪头、涟漪和凝时的亮闪收敛。凝露港已拍摄白天前后与夜间同机位，《关原雾阵》已用 E、R、Q 验证命中。2,216 项全量测试、生产构建和内容规范检查通过。 [前后对照与测试记录](../../tasks/reports/water-skill-lighting.md)

## 2026-11-30 · 家园动物遇障停步与绕行

跟随宠物、栖息地访客和群岛动物沿用建筑、树木、摆件的碰撞数据。动物会走完选定的短绕行段，身体转向有速度上限。走不通时先待机，过一小段时间再尝试。凝露小厨实测豚鼠全程绕开灶台，在封闭角落连续 100 帧站稳，撤挡板后恢复跟随。室内寻物、吃饭、回窝、登船回港以及群岛海陆生态已在独立无头浏览器复验。类型检查、2,204 项测试和生产构建均通过。 [凝露小厨实景](../../qa/evidence/home-animal-movement.jpg) · [任务与验收范围](../../tasks/cards/home-animal-movement.md)

## 2026-11-30 · 风与水普攻修正

风普攻前三段各只画一道主刀光，第四段保留横扫和地面环。水二段每套从右、左交替起手，三段是前方定点涌泉，四段在落点砸浪。凝露港木靶录到两套水普攻共八次命中，关原横竖屏帮助和冰场 J 键回归通过。2,201 项测试、生产构建与关卡目录检查通过。下一步由玩家确认画面。 [凝露港对照与试玩路线](../../tasks/reports/combat-feedback.md)

## 2026-11-30 · 水火暗普攻逐段落点

水二段定点横扫、水四段定点砸浪，火三、四段定点升焰和爆开，暗的四段在前方中距离原地展开。定点段出手时确定落点，敌人与角色后续移动也会保留原落点。水一、三与火一、二继续飞行。2,200 项全量测试、生产构建、家园与关原横竖屏回归通过。 [实拍与验收](../../tasks/reports/combat-feedback.md)

## 2026-11-30 · 广场地标与窗玻璃

六扇时光门改为带铜边和门号的分块石拱。史书加入弧面装订、页上图文与低幅度正弦高亮。外海航图改为双面罗盘式海图。小院窗片、温室及可区分的建筑窗面接入透明玻璃和现有天空反光。已检查门柱碰撞、史书与航图入口，并从沧阙岛返回家园。 [同机位对照](../../qa/evidence/home-plaza-landmarks.jpg) · [验收记录](../../tasks/reports/home-plaza-landmarks.md)

## 2026-11-30 · 每日访客改为抽取未结识的人

每天北京时间零点，每座岛从还没交谈过的人里按日期随机抽取，名额仍是总人数除以 20 向上取整，现在每岛 17 位。交谈后下一天不再抽到；当天没交谈的人留在库里。同一天重进游戏，来的还是这批人。F1 帮助和进度说明已改成这个规则。

## 2026-11-30 · 原版远程攻击特效与自动索敌

水、火、暗以原有的十二段三维攻击造型沿实际弹道飞行。场景中有射程内无遮挡的敌人时自动选目标，平时朝角色正前发射。普通攻击时隐藏准星。凝露港保留农田和设施接触效果，关原与切磋的说明同步修订。2,198 项全量测试、生产构建及浏览器回归通过。 [十二段飞行实拍](../../qa/evidence/combat-original-forms.jpg) · [验收记录](../../tasks/reports/combat-feedback.md)

## 2026-11-30 · 三岛名单写完

剩余名单从热那亚的凯瑟琳写到亚历山大·汉密尔顿，序号 672–1002，共 331 人。四津岛 84 人，亚特兰蒂斯 247 人。游戏里现有 1002 人，三岛各 334，每天各 17 位。宗教只写宗派、寺院、书名和职务，将领和统治者不写战法。造型总览：[第一张](../../qa/evidence/history-people-casting-final-1.jpg)、[第二张](../../qa/evidence/history-people-casting-final-2.jpg)、[第三张](../../qa/evidence/history-people-casting-final-3.jpg)、[第四张](../../qa/evidence/history-people-casting-final-4.jpg)。出处表在 [tasks/cards/history-facts-final.md](../../tasks/cards/history-facts-final.md)。这份名单已经没有下一位。

## 2026-11-30 · 家园建筑与摆件材质复查

逐项核对建造目录的 52 个建筑和 24 个摆件，并补查凝露港固定场景、小院和扩建地。屋瓦、灰泥墙、石构、砖、茅草和木件使用各自的表面，继续共享上一轮的基础贴图。中画质、触屏低画质和摆放后重载已通过。实体手机帧率和最终观感待试玩。 [实景对照](../../qa/evidence/home-surface-sweep.jpg) · [验收记录](../../tasks/reports/home-surface-sweep.md)

## 2026-11-30 · 三近战三远程与命中反馈

水、火、暗四段普攻改用弹体，主要技能按瞄准落点展开。风、雷、物延用原四段近战。凝露港、人物切磋和《关原雾阵》启用命中冲量、重击短停与分级音效。关原 F1 同步远程瞄准、遮挡、回能和处决步骤。2,197 项测试、生产构建和横竖屏操作回归通过，画面和震感待玩家确认。 [试玩与测试记录](../../tasks/reports/combat-feedback.md)

## 2026-11-30 · 三岛第十四批 90 人

按剩余名单从伐尔罗婆写到布里吉特，序号 582–671，都在四津岛。宗教只写到宗派、寺院、书名和职务。游戏里现有 671 人，沧阙 334、四津 250、亚特兰蒂斯 87。沧阙岛每天 17 位，四津岛每天 13 位，亚特兰蒂斯每天 5 位。造型总览在 [qa/evidence/history-people-casting-batch14-named.jpg](../../qa/evidence/history-people-casting-batch14-named.jpg)。出处表在 [tasks/cards/history-facts-batch14.md](../../tasks/cards/history-facts-batch14.md)。下一轮从热那亚的凯瑟琳接着取。

## 2026-11-30 · 老家园 PBR 材质

凝露港广场、风车公园、镜湖、梯田和老树林的主要木构、告示牌、瓦顶、石基与常见树干升级 PBR 表面。木构共用一组木纹贴图，按原木或漆木调整反光，重复部件继续实例化。已完成同机位、无头低画质和碰撞相关检查，画面观感与实体手机帧率待试玩。 [同机位对照](../../qa/evidence/home-surface-pbr.jpg) · [材质与验收记录](../../tasks/reports/home-surface-pbr.md)

## 2026-11-30 · 三岛第十三批 90 人

按剩余名单从卢作孚写到摩陀婆，序号 492–581。沧阙岛 19 人，四津岛 71 人。武艺只写到师承和铺号，宗教只写到宗派、寺院和书名。游戏里现有 581 人，沧阙 334、四津 160、亚特兰蒂斯 87。沧阙岛每天 17 位，四津岛每天 8 位，亚特兰蒂斯每天 5 位。造型总览在 [qa/evidence/history-people-casting-batch13-named.jpg](../../qa/evidence/history-people-casting-batch13-named.jpg)。出处表在 [tasks/cards/history-facts-batch13.md](../../tasks/cards/history-facts-batch13.md)。下一轮从伐尔罗婆接着取。

## 2026-11-30 · 幼宠领养顺序

领养列表依次为悠闲水豚、金毛犬、小鸡、小鸭、仓鼠、豚鼠、橘猫、垂耳兔、刺猬、虎皮鹦鹉。打开时默认预览水豚。 [新版领养列表](../../qa/evidence/home-companions-starter-order.jpg)

## 2026-11-30 · 幼宠眼睛与领养预览

橘猫、垂耳兔的近远景眼球已缩小并稍微收进眼眶，降低高光。领养预览按模型姿态和画布比例自动取景，保留小鸡、小鸭的头、脚与身体。 [幼宠预览回归](../../tasks/reports/home-companions.md)

## 2026-11-30 · 三岛第十二批 45 人

按剩余名单从尚小云写到荣德生，序号 447–491，都在沧阙岛。生平仍用维基百科条目。游戏里现有 491 人，沧阙 315、四津 89、亚特兰蒂斯 87。沧阙岛每天 16 位，四津岛和亚特兰蒂斯每天各 5 位。造型总览在 [qa/evidence/history-people-casting-batch12-named.jpg](../../qa/evidence/history-people-casting-batch12-named.jpg)。出处表在 [tasks/cards/history-facts-batch12.md](../../tasks/cards/history-facts-batch12.md)。下一轮从卢作孚接着取。

## 2026-11-30 · 三岛第十一批 45 人

按剩余名单从大卫·李嘉图写到程砚秋，序号 402–446。亚特兰蒂斯 12 人，沧阙岛 33 人。维基百科或常见文章里有的人直接写入生平，链接用百科条目，不再为原始文献逐条抓页面。游戏里现有 446 人，沧阙 270、四津 89、亚特兰蒂斯 87。沧阙岛每天 14 位，四津岛和亚特兰蒂斯每天各 5 位。造型总览在 [qa/evidence/history-people-casting-batch11-named.jpg](../../qa/evidence/history-people-casting-batch11-named.jpg)。出处表在 [tasks/cards/history-facts-batch11.md](../../tasks/cards/history-facts-batch11.md)。下一轮从尚小云接着取。

## 2026-11-30 · 群岛动物近距离生成与避障

生态动物按存档种子分散在原栖息地。出生和移动按模型占用空间检查现有建筑、围栏、树干、树冠和玩家摆件。动态建造占用动物位置时先隐藏，找到空地再出现。普通动物约 21 米内开始生成，离开缓冲距离后回收。 [回归记录](../../tasks/reports/archipelago-ecology.md)

## 2026-11-30 · 三岛第十批 38 人

按剩余名单从谭处端写到亚当·斯密，序号 364–401。四津岛 9 人，亚特兰蒂斯 29 人。再往下没有对上可用的传记页，这一批没有凑满 45 人。游戏里现有 401 人，沧阙 237、四津 89、亚特兰蒂斯 75。沧阙岛每天 12 位，四津岛每天 5 位，亚特兰蒂斯仍是 4 位。造型总览在 [qa/evidence/history-people-casting-batch10-named.jpg](../../qa/evidence/history-people-casting-batch10-named.jpg)。出处表在 [tasks/cards/history-facts-batch10.md](../../tasks/cards/history-facts-batch10.md)。下一轮从大卫·李嘉图接着取。

## 2026-11-30 · 群岛生态观察 200 种

已接入 85 种现生陆空动物、20 种淡水及湿地动物、70 种现代海洋动物与 25 种史前动物。史前海生 7 种，海洋合计 77 种。B 手账的「生态观察」支持筛选、追踪和存档登记，F1 同步了路线。所有出没点通过地形与水位校验，抽查座头鲸、鲸鲨、礁底、潮池和三角龙。后续由用户确认模型风格、近看动作与实体手机体验。 [验收与素材出处](../../tasks/reports/archipelago-ecology.md)

## 2026-11-30 · 三岛第九批 45 人

按剩余名单写入序号 319–363。沧阙岛 11 人，从冼星海到林徽因；四津岛 34 人，从鸠摩罗什到丘处机。没有核对到可用页面的人留在名单里。游戏里现有 363 人，沧阙 237、四津 80、亚特兰蒂斯 46。沧阙岛每天 12 位，另外两岛仍是 4 位。造型总览在 [qa/evidence/history-people-casting-batch9-named.jpg](../../qa/evidence/history-people-casting-batch9-named.jpg)。出处表在 [tasks/cards/history-facts-batch9.md](../../tasks/cards/history-facts-batch9.md)。下一轮从谭处端接着取 45 人。

## 2026-11-30 · 三岛第八批 45 人

按剩余名单写入序号 274–318，都在沧阙岛：从钱大昕到傅山，含史学、文学、书画、科学和医学。没有核对到可用页面的人留在名单里。游戏里现有 318 人，沧阙 226、四津 46、亚特兰蒂斯 46。沧阙岛每天 12 位，另外两岛仍是 4 位。造型总览在 [qa/evidence/history-people-casting-batch8-named.jpg](../../qa/evidence/history-people-casting-batch8-named.jpg)。下一轮从尚小云接着取 45 人。

## 2026-11-30 · 三岛第七批 45 人

按剩余名单写入序号 229–273，都在沧阙岛：从诸葛亮到赵翼，含政治、思想和史学。宋教仁、何香凝、胡适、陈寅恪、冯友兰还没有核对到可用传记页，留在名单里；空出的名额用司马光、郑樵、马端临、章学诚、赵翼补上。游戏里现有 273 人，沧阙 181、四津 46、亚特兰蒂斯 46。沧阙岛每天 10 位，另外两岛仍是 4 位。造型总览在 [qa/evidence/history-people-casting-batch7-named.jpg](../../qa/evidence/history-people-casting-batch7-named.jpg)。下一轮从钱大昕接着取 45 人。

## 2026-11-30 · 三岛第六批 45 人

按剩余名单写入序号 184–228，都在沧阙岛：上官婉儿到文成公主 9 人，将领 33 人，另以商鞅、张良、萧何补足。蔡锷、张自忠、妇好还没有核对到可用传记页，留在名单里。游戏里现有 228 人，沧阙 136、四津 46、亚特兰蒂斯 46。沧阙岛每天 7 位，另外两岛仍是 4 位。造型总览在 [qa/evidence/history-people-casting-batch6-named.jpg](../../qa/evidence/history-people-casting-batch6-named.jpg)。下一轮从诸葛亮接着取 45 人。

## 2026-11-29 · 低空海面分界和运动场闪纹

港口水深图与外海已连续衔接，斜向折射会随水下交点距离衰减。五个运动场馆的地面花纹已合入单层表面，修复了足球草坪自投影。25 米和 77 米跟拍、场馆 14 点射线、全量 2188 项测试及生产构建通过。实际飞行观感待用户确认。[验收记录与多角度截图](../../tasks/reports/low-flight-coast-courts.md)

## 2026-11-29 · 三岛第五批 45 人

按剩余名单从沧阙岛开头写入序号 139–183：36 位帝王，以及武则天、吕雉、慈禧太后、萧绰、冯太后、孝庄文皇后、独孤伽罗、长孙皇后、明马皇后。游戏里现有 183 人，沧阙 91、四津 46、亚特兰蒂斯 46。沧阙岛每天 5 位，另外两岛仍是 4 位。造型总览在 [qa/evidence/history-people-casting-batch5-named.jpg](../../qa/evidence/history-people-casting-batch5-named.jpg)。下一轮仍按 [剩余名单](../../tasks/cards/history-roster-remaining.md) 从上往下再取 45 人。

## 2026-11-29 · 出航与返航流程及指引优化

- **做到哪**：
  1. **出航入口统一与可视化**（[harbor.ts](../../src/zones/harbor.ts)、[portal.ts](../../src/home/islands/cangque/portal.ts)、[ui.css](../../src/ui/ui.css)）：柳岸钓台西北岸沿新增海灯系缆桩（`harbor-sail`），靠近按 `F` 即可登船出海（与栈桥水侧 `F` 垂钓解耦，继续兼容 `H` 键）；一号门旁「外海航图」弹窗重构为「航门直达 / 潮燕号水上飞机 / 史莱姆号海舟（一键地图追踪柳岸码头）」三组清晰卡片。
  2. **启航即掌舵 + 随处切换 + 海上罗盘**（[ocean-adventure.ts](../../src/home/ocean-adventure.ts)、[voyage-controls.ts](../../src/home/voyage-controls.ts)、[game.ts](../../src/game/game.ts)）：从柳岸码头启航后直接进入掌舵状态（`WASD` 立即开船），随时按 `F` 松舵在甲板走动，在甲板任意位置再按 `F` 即可重新掌舵；航行、甲板漫步与远海游泳栏加入「返港」及沧阙、亚特兰、四津三岛的实时方位箭头与距离读数，新增 `地图 M` 按钮；桌面端（`pointer: fine`）隐藏多余虚拟方向按钮；群岛地图动态标出停泊中的「史莱姆号（停泊点）」。
  3. **返航 3D 泊位信标、宽容靠港与防卡死结算**：在 `berth()` 水面加入防闪烁 3D 泊位环与光柱（远距金色、进入可靠港范围转为翡翠绿）；`canLand()` 放宽至泊位 `45m` 或家园北向近海安全区（`coast < 28 && z < 55`），高亮显示 `靠港结算 (+N 贝壳)`；在柳岸钓台增加 `召回并结算`（按 `F` / `H` 或按钮），外岛穿过「凝露港」传送门回家也会同步收回海舟并结算货箱，消除游上岸或传送后码头死锁。
  4. **潮燕号默认航向与上岸习惯**（[flight.ts](../../src/home/flight.ts)、[flight-controls.ts](../../src/home/flight-controls.ts)、[map.ts](../../src/home/people/map.ts)）：凝露港起飞默认指向当前追踪岛屿或首个外岛，外岛起飞默认指向凝露港；停泊阶段支持 `F` 或 `Enter` 上岸，起飞阶段保留灰显「爬升中…」提示。
  5. **关内帮助同步**：已更新 [guide-catalog.ts](../../src/ui/guide-catalog.ts)、`voyageHelp` 与 `flight-controls.ts` 手册说明。
- **验证与证据**：新增 [slime-voyage.test.ts](../../tests/slime-voyage.test.ts) 罗盘方位单测；`npm run check`、`npm test`（2,188/2,188 通过）、`npm run build` 全部通过；独立无头浏览器（禁用指针锁）验证并留存于 [外海航图面板](../../qa/evidence/voyage-ux-outer-chart.jpg)、[柳岸系缆桩](../../qa/evidence/voyage-ux-dock-bollard.jpg)、[系缆桩侧视](../../qa/evidence/voyage-ux-bollard-angle2.jpg)、[航行罗盘](../../qa/evidence/voyage-ux-sailing-compass.jpg)、[靠港结算高亮](../../qa/evidence/voyage-ux-berth-ready.jpg)、[翡翠绿泊位信标](../../qa/evidence/voyage-ux-beacon-emerald.jpg)、[竖屏航海F1](../../qa/evidence/voyage-ux-help-portrait.jpg)、[潮燕号停泊](../../qa/evidence/voyage-ux-flight-moored.jpg)。`scripts/qa-archipelago-flight.py` 已 0 报错通过。
- **待续 / 已知**：既有旧脚本 `scripts/qa-voyage-shore.py` 未自动关闭开局宠物领养弹窗（与本次交互无关），如要复跑需在其启动段补点击「暂时不养」。下一步请用户本机试玩确认整体出航、罗盘指引与靠港返航手感。

## 2026-11-29 · 剩余人物名单

138 人之后的 864 人已按三岛和职业写在 [剩余名单](../../tasks/cards/history-roster-remaining.md)，每岛 288，合计 1002。其中 171 人标明为女性。还没写进游戏。玩家先看这份分类；下一轮按文件从上往下，每批 45 人。

## 2026-11-29 · 潮燕号高空海面闪烁

修复巡航时海面网格换位引起的大块跳色、远处碎光及深海分块边缘的蓝色色带。已在低、中、高画质复测起飞、巡航和转弯，另用高空斜视、俯视的冻结时间探针验证旧网格边界。下一步由玩家刷新本机试玩页，确认实际飞行时的观感。[高空转弯实景](../../qa/evidence/flight-ocean-medium-after-turn.jpg) · [复现与验收记录](../../tasks/reports/flight-ocean-stability.md)

## 2026-11-29 · 三岛第四批 45 人

在前 93 人之后追加序号 94–138，三岛各 15 人，总数 138，每岛 46 人。每天仍是 4 位，因为每岛还没超过 80 人。造型总览在 [qa/evidence/history-people-casting-batch4-named.jpg](../../qa/evidence/history-people-casting-batch4-named.jpg)。这一批先停下来等玩家看图，通过后再写下一批 45 人。

## 2026-11-29 · UI 指针锁、手账与关闭交互修复

修复按 `B` / `F2 -> 家园手账` / `F1` / 钓鱼 / 历史地图 / 小院 / 关卡暂停与各类弹窗时的指针锁冲突、缺少关闭按钮及竖屏重叠与溢出问题：
- `SlimeCharacter` 拆分 `MenuPointerId` 并以 `pointerMenus` + `inputLock` 统一保护鼠标捕获、滚轮与 `Escape`；新增 `restore = true` 与 `play(lockPointer)` 参数，避免 `Esc` 或切换二级弹窗时强锁指针；
- `LifeUI` 手账外包 `.dex-overlay` 背景层并补充右上角 `.dex-close` (`✕`)，支持点击外部、按 `B` 或 `Esc` 直接返回原画面；修复 `F2 -> dex` 强锁指针、`openBook()` 返回目标丢失及输入态拦截；
- 补充 `skyPanel`、临水小院 (`CompanionPanel`)、历史人物面板 (`HistoryPanel`) 的右上角关闭按钮与全 `.overlay` 遮罩点击关闭；修复钓鱼抛竿误重锁与 `8` 键误触发天气面板、小地图节流期间未及时隐藏，以及 `explore/chronicle/folio/runner/solstice/lander` 暂停态 `Esc` 恢复；
- 重排 `#game-ui` / `#life-ui` / `#build-ui` 层级 `z-index` 与竖屏移动端 HUD/手账响应式布局，解除提示框遮挡点击与竖屏溢出。
已通过 `npm run check`、`npm test`（2187/2187 全部通过，含 `tests/ui-pointer-state.test.ts`）、`npm run build` 以及独立无头 Chrome 验收 `python scripts/qa-ui-fixes.py`。下一步请玩家在凝露港实机试用手账、快捷菜单、钓鱼、天气面板及手机竖屏布局手感。[桌面手账](../../qa/evidence/ui-fix-dex-desktop.jpg) · [桌面天气](../../qa/evidence/ui-fix-sky-desktop.jpg) · [桌面帮助](../../qa/evidence/ui-fix-help-desktop.jpg) · [竖屏 HUD](../../qa/evidence/ui-fix-hud-portrait.jpg) · [竖屏手账](../../qa/evidence/ui-fix-dex-portrait.jpg) · [竖屏帮助](../../qa/evidence/ui-fix-help-portrait.jpg)

## 2026-11-29 · 凝露港地图扩建、参数模型与地形

已接入林栖的 155 件模型、39 种工具和六种整景。生产浏览器已逐个摆放并重载全部模型，验证原版史莱姆走进改宽木屋，跨两块扩建地过桥、游泳及上岸。新旧档、创造零实付、两地连购及横竖屏帮助往返见[本次报告](../../tasks/reports/home-dream-studio.md)。下一步由玩家试玩地图选地、手柄响应和手机真机手势。

## 2026-11-29 · 外岛远景还原地表颜色

三岛的常驻网格现在使用实体材质的底色图，港口晴天远眺时也能分辨植被与岩壁。已对照同机位的港口远景和进岛交接。玩家可在刷新后沿原航线确认颜色。[三岛改前改后](../../qa/evidence/island-horizon-color-comparison.jpg)

## 2026-11-29 · 三岛第三批 45 人

在前 48 人之后追加序号 49–93，三岛各 15 人，总数 93。每天名额改为至少 4 人，或该岛人数除以 20 向上取整，并受 24 个站位限制；现在每岛 31 人，所以每天仍是 4 位。约 1000 人时每岛每天约 17 位，20 天可以轮完。造型总览在 [qa/evidence/history-people-casting-batch3-named.jpg](../../qa/evidence/history-people-casting-batch3-named.jpg)。这一批先停下来等玩家看图，通过后再写下一批 45 人。

## 2026-11-29 · 三座外岛常驻轮廓与潮燕号环视

沧阙岛、亚特兰蒂斯、四津岛的山脊和海岸随港口首帧加载。原岛资源就绪后按距离交接，离岛恢复远景。潮燕号支持鼠标拖动、双指分别操纵和环视、C 回正。下一步由玩家在惯用屏幕上确认远处辨岛、飞过后回望和触屏拖动的手感。[飞行侧视](../../qa/evidence/island-horizon-mouse-side.jpg) · [航线记录](../../tasks/reports/island-horizon.md)

## 2026-11-29 · 群岛飞行与海鸥更换

外海航图与三个外岛到达码头可登潮燕号。已复走四港连续飞行、水面降落、亚特兰蒂斯上岸再登机、横竖屏暂停帮助，以及史莱姆号四只骨骼海鸥的飞行。下一步请玩家确认高速压翼、观景视角和海鸥在正常航行距离的轮廓。[飞机实景](../../qa/evidence/archipelago-flight-plane.jpg) · [记录与资源](../../tasks/reports/archipelago-flight.md)

## 2026-11-29 · 四岛探索音乐与生活音效

凝露港、沧阙岛、亚特兰蒂斯、四津岛各有三首原创程序配乐。进游戏后首次按键或点按解锁声音，标题和暂停菜单可调音乐、环境、动作音效及总静音。生产构建已核对换岛、曲间留白、设置、后台恢复、柳岸钓鱼和篮球两种投篮结果。下一步由玩家用平时的耳机或扬声器确认旋律、环境声和咬钩提示的平衡。[十二首分段试听](../../qa/evidence/island-audio-preview.m4a) · [技术记录](../../tasks/reports/island-audio.md)

## 2026-11-29 · 亚特兰蒂斯台壁叠瀑与莲座环池

按原作几何分别绘制下落的靛紫水幕、池脚泡沫与双层水雾。三层台壁、两圈莲座立面和六座楼梯的侧壁按实际剖面补齐碰撞。顶层水体依照可见的 96 边环池划分，池底与石沿连续，入水与游动沿用史莱姆的接触水花和尾波。

低、中、高画质的独立生产会话均通过 20 个贴墙探点和角色持续顶墙检查。从白石沿跳入环池后已实际浮游、触发水纹并跳回岸上。南港登台、环渠回岸与六属性回归通过。类型检查、2,158 项测试与生产构建通过。最终画面与操作手感待用户试玩确认。[原作与修复对照](../../qa/evidence/outer-islands-atlantis-podium-comparison.jpg) · [游动实景](../../qa/evidence/outer-islands-atlantis-medium-podium-after-swimming.jpg) · [碰撞与水面记录](../../qa/evidence/outer-islands-atlantis-medium-podium-after.json)

## 2026-11-29 · 三岛第二批 24 人

在首批之后追加序号 25–48，三岛各 8 人。沧阙岛为屈原、王羲之、顾恺之、郑和、沈括、李白、杜甫、蔡文姬；四津岛为鉴真、法显、奥古斯丁、本笃、阿奎那、路德、加尔各答的德肋撒、加尔文；亚特兰蒂斯为牛顿、达·芬奇、伽利略、达尔文、贝多芬、洛夫莱斯、莫奈、紫式部。目录已分成每岛两个正文包。造型总览在 [qa/evidence/history-people-casting-batch2-named.jpg](../../qa/evidence/history-people-casting-batch2-named.jpg)。事实与链接见 [第二批事实卡](../../tasks/cards/history-facts-batch2.md)。

## 2026-11-29 · 外海航图合并与人物制作手册

家园一号门旁保留一座外海航图，三岛共用地图标记与地面指引。生产构建已验证通过键盘和触屏布局入口到达沧阙岛、亚特兰蒂斯、四津岛，分别返港。其他 Agent 可按手册从单张 JSON 人物卡生成模型、图鉴肖像和对白分包。[三港菜单](../../qa/evidence/outer-chart-ports.jpg) · [人物制作手册](../../content/people/README.md)

## 2026-11-29 · 历史人物同行、地图与切磋

首批三岛 24 人已接入初识、图鉴、贝壳、每日出现、同行、球赛、泳池、秋千、岸钓与船钓。六系练习场已实测胜负、回到原址和触屏操作；已验证旧档、新档刷新及 3,000 卡分包。按 M 选问号追踪，按 B 可找回已结识的伙伴。试玩重点为正常镜头下的人物辨识度、路线提示、秋千推摆和手机手感。详细测量及实景见[本次报告](../../tasks/reports/history-people.md)。

最终构建通过类型检查和 2,157 项测试。主岛 43 个目标、外岛 50 次步行均可到达；同档实测初识、篮球胜局和切磋胜局共得 25 贝壳。低画质同路线开启功能后稳态 P95 为 8.3 毫秒，冷抵亚特兰蒂斯的首次绘制约 2.08 秒。

## 2026-11-29 · 四津岛中央建筑群

北侧红塔和小塔的四面门廊各有八根柱子伸出台基，现由三层石础承到庭院地面。原与西侧石门楼重叠的小塔已迁到西南庭院。西侧横廊沿外庭布置，与门楼实测留出至少 3.97 米净距。门楼两侧十二层共 72 根装饰柱坐在有托石的挑台上。朱漆、木梁和石面使用程序纹理，核心区按建筑实际位置烘焙环境遮蔽。

生产资源的近远模型通过柱础、墙面与承托检查，四港上岸、四殿步道、40 种住宅门洞、观景廊及六属性回归通过。类型检查、2,142 项测试及生产构建通过。可从东钟港沿主街到中央穹厅，先绕北侧红塔的台阶看柱脚，再沿西侧石门楼绕到西南小塔。中画质、同日照机位已留证，画面和手感待用户确认。[实景前后对照](../../qa/evidence/four-sanctuaries-comparison.jpg) · [几何与遮蔽采样](../../qa/evidence/four-sanctuaries-geometry.json)

## 2026-11-29 · 三岛桥岸、城墙碰撞和四津岛住宅

亚特兰蒂斯环渠桥台与压顶对接，沧阙岛五座直桥按实岸收口。四津岛两座系缆桩水阶和四条主桥接到多边形实岸。补齐亚特兰蒂斯七圈渠墙、四津岛内外圈岸墙及亚特兰蒂斯与沧阙岛田界石墙的侧向阻挡。四津岛住宅的门框、墙角柱和踢脚石分别收口，坡屋面补齐封檐和檐底。

生产构建走过 52 段接缝路线，在 25 个岸墙位置从水侧验证阻挡。四津岛 40 种住宅的近远模型均经射线检查，两处系缆桩平台分别沿五条平行线横跨石台与岸线。两岛的六属性与原有步行路线复测通过。类型检查、2,142 项测试与生产构建通过，画面和手感待用户试玩确认。[移动机位总览](../../qa/evidence/island-masonry-overview.jpg) · [碰撞与网格记录](../../qa/evidence/island-masonry-checks.json)

## 2026-11-29 · 外海双岛接入与四岛暖光

家园、沧阙岛、亚特兰蒂斯和四津岛已接入同一套暖色日照、天光与阴影。双岛航海、航图往返、六属性环境、亚特兰蒂斯登台及水阶回岸、四津岛四港上岸、四十种住宅门洞、四殿连廊和观景廊均有生产构建记录。老航行存档在新地形搁浅时回到有足够吃水的港池。等待用户对照原作确认画面与实机操控，首次进岛的帧尖峰单列在报告中。

[四津岛原作与移植](../../qa/evidence/outer-islands-four-harbors-comparison.jpg) · [亚特兰蒂斯原作与移植](../../qa/evidence/outer-islands-atlantis-comparison.jpg) · [验收与复走路线](../../tasks/reports/outer-islands.md)

## 2026-11-29 · 沧阙岛远山、分层阴影与大气对齐

对照原项目恢复五尺度石灰岩层理和原叶簇森林，补回城区、山麓、远山三层缓存阴影，并与近景阴影平滑衔接。太阳光谱、天空低空色、日间曝光和高度雾已按原作校准。低、中、高画质后台检查、阴影边界 33 点回归、植被与护城河交互回归通过；类型检查、2,142 项测试、生产构建通过。下一步由用户确认实际走动观感和设备表现。[原作与当前对照](../../qa/evidence/cangque-alignment-comparison.jpg) · [技术验收与限制](../../tasks/reports/cangque-render-alignment.md)

## 2026-11-29 · 沧阙殿门洞、观星台柱脚与山林

西侧街屋可穿门，主殿三开间、斗拱托臂与宫灯已进入本机生产构建。观星台四柱落在顶层石鼓内，西山恢复远距林木并增加陡崖网格与岩层分材。已核对六个固定机位、角色上阶穿门、四柱支承与整岛建筑落地。通过类型检查、2140 项测试和生产构建，等待用户视觉与真机验收。[同机位对照](../../qa/evidence/cangque-craft-comparison.jpg) · [技术验收与原图](../../tasks/reports/cangque-palace-craft.md)

## 2026-11-29 · 沧阙岛岸墙复位、远瀑玻璃与六属性顺序

南城门桥头及花园湖岸线共用精确的干地、水底、浮力和岸墙边界。掉到城区地底会返回最近可站稳的干地。键盘与触控栏按风、火、水、雷、物、暗排列，默认风。远瀑改由山体表面绘制，楼窗和古建玻璃增加环境反射及窗内视差。全量检查与独立浏览器回归通过，待用户实机确认。[岸墙、复位与按键](../../tasks/reports/cangque-moat-rescue.md) · [远瀑与玻璃对照](../../tasks/reports/cangque-mountain-materials.md)

## 2026-11-29 · 沧阙岛植被、栏柱与护城河交互

沧阙岛草甸、树和灌木已接入燃烧、霜冻、风系复绿与时间回拨。潮仪台等处的栏柱与横栏补齐实际尺寸的碰撞。史莱姆从南岸走入护城河后可在本地水面漂浮和游动，入水有水花，移动有尾波。全量检查通过，下一步由用户在本机试玩确认画面和手感。[报告与实景](../../tasks/reports/cangque-interactions.md)

## 2026-11-29 · 两岛地材、南港落点与家园路牌

望潮渡灰色双影已修正。小亭和座椅移回货港台阶北面的实地，坡地农舍、住宅门廊等补上支撑。两岛石材、潮湿粗糙度、屋瓦和漆柱更新，外海白带、遭遇动物投影和路牌文字一并修正。本机预览可从家园一号门旁前往，等待用户实机验收。[同机位对照](../../qa/evidence/island-surface-comparison.jpg) · [测试报告](../../tasks/reports/island-surface-relief.md)

## 2026-11-29 · 家园夜间可见度与选时

按试玩反馈调亮午夜广场和建筑暗部。晴天同机位地面平均灰度从 24.3 提升到 41.6。时间设置改为小时、分钟两个下拉，保留全部 1440 个时刻和跟随北京时间模式。[午夜前后对照](../../qa/evidence/cangque-midnight-playtest-comparison.jpg) · [手机尺寸的设置面板](../../qa/evidence/cangque-clock-dropdown.png)

## 2026-11-29 · 沧阙岛渲染还原与直达传送

家园一号门旁可按 F 或点提示直达南港，码头西侧的小门返回家园。原作材质、树冠、日照深度、山体法线和水波已接入，草甸保留。离线纹理可用独立地图目录重建。后台已复查照潮门与主岛昼夜同机位、步行往返、航线、低档和中档帧耗时。下一步由用户试玩城内动线、夜色和设备手感。[任务卡](../../tasks/cards/cangque-render.md) · [报告与实景](../../tasks/reports/cangque-render.md)

## 2026-11-29 · 运动公园球赛节奏

篮球改用两分和三分，按出手位置判分，弹筐后双方可争抢篮板。足球和篮球接球后有时间选传射；网球、羽毛球允许提前一拍准备回击。实景验收覆盖正常游戏帧、横竖屏取景和场内帮助。[规则、比赛记录和投篮实景](../../tasks/reports/home-sports.md#四种球类的节奏)

## 2026-11-28 · 运动公园入口与跨水堤

风车公园岔口与球场之间已铺设弯曲土路，临水步道两侧衔接草花、岸树和分段木栏。已从场边、沿岸和贴地机位复查，五个场馆均可步行到达。[同机位实景与验收](../../tasks/reports/home-sports.md)

池砖低角度湿痕已修复，跨水堤两侧的海湾已接入入水水花、游动尾波与漂浮轻波，已走完下水和回岸路线。

## 2026-11-28 · 凝露港性能排查

同源码对照显示补草花在高画质港区俯视增加约 0.33 毫秒。首次接近芦影沼泽复现了明显尖峰，主要出现在新材质首绘、镜像和全场同步编译。已保存冷进区、原路返回与再入数据。下一步按计划先做分批预热和取消进区时的全场同步编译。[实测与优化计划](../../tasks/reports/harbor-meadow-perf.md)

## 2026-11-28 · 东岸运动公园

五个原作场地、动物阵容、真实泳池水域和十天成长曲线已接入家园。场边选阵和结算都能查看 F1 帮助。下次试玩可沿风车公园东侧步道前往，重点确认手机触感、队友跑位和泳池水花。[任务卡](../../tasks/cards/home-sports.md) · [检查与实景](../../tasks/reports/home-sports.md)

## 2026-11-28 · 凝露港草地覆盖

寒露居门前、时光门广场边、风车公园入口和东南岸恢复了草皮与花丛。草花沿实际铺路、地基和水线收边。独立无头浏览器已验证中、低画质和地形接触。下一步由玩家确认草花分布。[前后对照](../../tasks/reports/harbor-meadow-coverage.md) · [任务卡](../../tasks/cards/harbor-meadow-coverage.md)

## 2026-11-28 · 寒露居室内外光照

寒露居和庭院共用家园曝光、调色、昼夜和天气。门口采用渐弱的室内暖光，屋顶剖切和原室内机位在进出时渐变。无头浏览器已检查晴天、夜间、雨天黄昏和门槛双向通行。下一步由玩家确认观感。[实景和测量](../../tasks/reports/home-cottage-light.md) · [任务卡](../../tasks/cards/home-cottage-light.md)

## 2026-11-28 · 温室门楣、立柱牌接地与蘑菇蹦床

梯田温室去除与门楣重面的端墙棚膜，听水石石脚恢复接触阴影。家园盘点 23 块独立立柱牌，34 根柱脚已埋到各自脚下的地面里。风车公园蘑菇更新伞盖和菌褶，自由弹跳从同一处实测升高 24.35 米，穿环路线沿用原弹高并通过八圈检查。下一步由玩家确认棚膜接缝、听水石与跳顶视野。

[实景和测量](../../tasks/reports/home-grounded-fixtures.md) · [任务卡](../../tasks/cards/home-grounded-fixtures.md)

## 2026-11-28 · 六属性魔法、农田炭化与环境回拨

凝露港和战斗 RPG 已接入六系新排序。梯田实际鼠标长按测试覆盖了火退后的番茄与泥土、风系复绿及之后的收获。松果林溪边测试覆盖火龙卷、冰上行走、焦木击断、抛石、划切与回拨。下一步由玩家确认大招占屏、火焰大小与触屏手感。[任务卡](../../tasks/cards/small-magic.md) · [试玩与验收](../../tasks/reports/small-magic.md)

## 2026-11-28 · 寒露居门牌与岸边垂钓

月门匾额换成金色手写楷体「寒露居」。柳岸钓台移到水巷水线，听水石移到镜湖东岸。默认抛竿净水深分别为 1.27 米和 1.14 米，收线在浅滩前收住。等鱼和搏鱼按游动方向转身，鱼线在咬钩后接到鱼嘴。下一步由玩家从两处钓位确认视角和收线观感。

[门牌记录](../../tasks/reports/home-hanlu-sign.md) · [垂钓测量和实景](../../tasks/reports/home-fishing-shore.md) · [门牌任务卡](../../tasks/cards/home-hanlu-sign.md) · [垂钓任务卡](../../tasks/cards/home-fishing-shore.md)

## 2026-11-28 · 六属性普攻与技能重做（用户直接授权改 `src/slime/`）

- **做到哪**：水 / 火 / 暗 / 物的普攻不再是换色弧带，各自改成实体形态（水流管、爆团与火柱、次元裂隙、岩拳与石柱）；风在原弧带上加飞行月牙和第四段小龙卷；雷普攻未动。18 个技能按属性重新设计并改名，机制互不重复，数值表在 [skills.ts](../../src/slime/skills.ts)。形态材质集中在新文件 [vfx-kit.ts](../../src/slime/vfx-kit.ts)，普攻在 [attack-forms.ts](../../src/slime/attack-forms.ts)，技能在 [skill-forms.ts](../../src/slime/skill-forms.ts)，[skill-vfx.ts](../../src/slime/skill-vfx.ts) 只保留粒子池、投射物、雷系和分派。`character.ts`、`combat.ts` 未改。F1「六属性 ARPG 战斗」章节已同步新名称与打法。
- **检查**：`npm run check`、`npm run build` 通过。`npm test` 全量那次 2,120 项中 2,119 项通过，失败的是 `home-ocean-pipeline.test.ts` 的 Dynamic Island SDF 一项（不在本次改动范围），单独复跑该文件 7 项全过，全量未再重跑。[element-vfx-distinct.test.ts](../../tests/element-vfx-distinct.test.ts) 已按新设计重写。独立无头浏览器（禁用指针锁）用生产构建实拍，无着色器编译错误和控制台报错，F1 帮助横竖屏可打开、读到新技能、关闭回到游玩。
- **证据**：`qa/evidence/element-combat-<water|wind|fire|volt|dark|rock>-<attack|skills>.jpg`、`element-combat-help-<landscape|portrait>.jpg`、`element-combat-report.json`；复拍命令 `python scripts/qa-element-combat.py [--only 属性] [--guide]`。
- **下一步**：观感微调由用户自行处理。只拍了晴天午后，夜间和关卡内战斗（带掩体的锁定目标）未实拍。风系在强光下仍偏淡，调 `VfxKit.wind` 的 `body` 即可加重；岩石配色在 `VfxKit.rock` 的默认三色。岚刃回旋单次伤害为大招的 26%、共 15 次切割，手感和数值待试玩确认。

## 2026-11-28 · 北岸步道与内陆水下

已接入玩家提供的凝露小院及配套碰撞，开放两层主楼、茶室和宠物房，并更新家园 F1。两条北岸泥路延伸进旧区，沿岸草花使用实例化和距离分级。内陆水按实际水域和水底高度处理镜头进出，水鸟触水产生独立波纹。最终构建的类型检查、2,121 项测试、生产打包及后台横竖屏检查均通过。待玩家试玩时确认月门、楼梯、路旁草花和水底焦散观感。 [实景与检查记录](../../tasks/reports/ninglu-trails-water.md)

## 2026-11-28 · 生态区植被和模型跳变

五区接入旧港实例草与按地貌分布的花带。红杉、竹、柳与 15 种野生动物使用同模型八向远景，资源就绪后渐变。中、低画质、五区实景、109 个抵近折返采样、阻滞下载、种植与赠礼收养通过独立无头检查，画面待试玩。类型检查与构建通过。全套 2,116 项中 2,115 项通过，角色任务的火元素刀带断言在独立复跑中亦失败。详见[验收报告](../../tasks/reports/preserve-foliage-lod.md)。

## 2026-11-28 · 滚轮视距×5、海洋雨滴与精细泡沫、夜间痕迹去泛白及 UE UDS 风格夜景

- **1. 鼠标滚轮拉远距离 × 5 倍**（[character.ts](../../src/slime/character.ts)）：导出 `CAMERA_ARM_MIN = 1.2` / `CAMERA_ARM_MAX = 26.0`（原 `5.2 m` 的 5 倍），改为距离自适应比例步进 `max(0.4, arm * 0.14)`，并微调远距注视点高度与脱障回弹速度，兼顾近景微调与全岛远景俯瞰（同时消除航海模式滚轮回弹至 `5.2 m` 的隐性问题）。
- **2. 海洋接入雨滴涟漪 + 高精度窄域泡沫**（[water-surface.ts](../../src/home/render/water-surface.ts)、[fft-ocean.ts](../../src/home/render/fft-ocean.ts)、[pipeline.ts](../../src/home/render/pipeline.ts)、[game.ts](../../src/game/game.ts)）：将 `uRain` 与 `rainRings`/`wRainSplash` 提升至水面共享层，`OCEAN_FRAG` 接入随浪起伏的稀疏同心雨滴涟漪与落水微环，海域 `rainSurface` 同步采样实时浪高；泡沫纹理采样提频 3–4 倍至高频蕾丝网纹，近岸碎浪带由 `8.2 m` 收窄为有机断续的 `3.1 m`，离岸白帽改为高频级联与陡度双重门控并移除低频块化 `foamStroke`。
- **3. 修复夜晚史莱姆痕迹过白过亮**（[garden-stage.ts](../../src/home/garden-stage.ts)、[wet-film.ts](../../src/slime/wet-film.ts)、[wall-film.ts](../../src/slime/wall-film.ts)、[render.ts](../../src/slime/render.ts)）：根治 `wet-film.ts` 硬编码白天高亮天空回退色 `vec3(.74,.90,.94)` 且无昼夜联动的问题；新增共享 `uDaylight`/`uSkyHorizon`/`uSkyZenith`/`uSunColor` 并每帧同步太阳/月光方向，同步修复液膜、3D 气泡、物理砸坑、墙面湿痕与史莱姆本体在夜间的反射与高光强度。
- **4. 参照 UE Ultra Dynamic Sky 重塑夜景**（[postprocess.ts](../../src/home/render/postprocess.ts)、[atmosphere.ts](../../src/home/render/atmosphere.ts)、[clouds.ts](../../src/home/render/clouds.ts)、[pipeline.ts](../../src/home/render/pipeline.ts)、[ibl.ts](../../src/home/render/ibl.ts)、[grass-ism.ts](../../src/home/foliage/grass-ism.ts)、[simpond-assets.ts](../../src/home/simpond-assets.ts)）：修复自动曝光恒定拉向白天 `0.25` 导致夜晚被放大最高 `5.5×3.0` 倍的根因，新增动态夜间目标曝光 `0.082` 与 EV 上限 `1.65` 及 UDS 冷靛调色；升级天穹为深午夜靛蓝渐变 + 广域月晕大气散射 + 月海银月 + 双层星空淡银河，体积云加入月光银边并阻断初夜白天天空贴图泄露，同步下调夜间 IBL/半球光/反弹光与草地、水体、生物夜间底亮基线并新增海面月光波光。白天校准画面保持零回归。
- **验证与证据**：新增 [night-ocean-camera-fixes.test.ts](../../tests/night-ocean-camera-fixes.test.ts)；`npm run check`、`npm test`、`npm run build` 全部通过；独立无头 Chrome 生产构建零报错实拍留存于 [26m 远景视距](../../qa/evidence/fix-camera-zoom-26m.jpg) · [雨天海面涟漪与细泡沫](../../qa/evidence/fix-ocean-rain-foam.jpg) · [UDS 晴夜广场](../../qa/evidence/fix-night-uds-clear.jpg) · [UDS 晴夜海岸](../../qa/evidence/fix-night-uds-harbor.jpg) · [UDS 雨夜海面](../../qa/evidence/fix-night-uds-rain.jpg) · [夜晚史莱姆轨迹](../../qa/evidence/fix-night-slime-trail.jpg) · [月晕与星空](../../qa/evidence/fix-night-uds-moon.jpg) · [测量数据](../../qa/evidence/fix-four-report.json)。下一步待玩家本机试玩确认滚轮手感、海面雨滴/泡沫细腻度与 UDS 夜景氛围。

## 2026-11-28 · 港区标牌接缝

共享双柱路牌、自宅、生态区木牌和委托板的几何接缝已调整。玩家可从柳岸钓台或南溪浅湾的两面查看文字。[标牌修复与实景](../../tasks/reports/home-signposts.md)

## 2026-11-28 · 宠物家园与北部生态区

自宅已换成 Joan Tieu 的整栋手绘陶艺小楼，适配月门、一层四室和庭院。十选一、统一贝壳累计扩容、成长喂养、召唤看家、寻物、家具、五区种植和 F1 章节进入本机试玩。下一步由玩家走进自宅和北部步道，确认门口镜头、养成体型及陪玩的手感。[专项验收与证据](../../tasks/reports/home-companions.md)

## 2026-11-28 · 石路、草地与史莱姆受雨

已在独立无头浏览器用生产构建复测河岸。固定机位下，站立时检测到 5 次身体命中，摊开时 43 次，起跳测试中有 2 滴在腾空时命中。同一滴雨没有重复触发地面雨花。进入廊桥后观察 120 帧，身体命中为零；切回晴天后效果清空。下一次试玩可在桥外石路和桥下对比雨花的大小与可见度。[专项数据](../../qa/evidence/rain-impacts.json) · [雨天实录](../../qa/evidence/rain-impacts-play.webm)

## 2026-11-28 · 凝露港建筑

13 种目录建筑已接入本地免费授权模型或构件。农庄谷仓、森林小屋和湖区木构保留可进入的结构。建造旋转和读档、门洞与桥面通行、廊桥六处柱檐接缝及两种轮轴均完成后台验证。下一步由玩家确认港口近景、风车山远景和手机表现。[实景、来源与性能记录](../../tasks/reports/home-building-assets.md)

## 2026-11-28 · 公园长椅与草花强风修正

脚印按实际位移更新，站稳保持压痕，坐上长椅后椅下恢复随风摆动。草花已限制风摆幅度和速度。四座公园饮水台的底座、台面与水嘴均支持角色和相机碰撞。下一次试玩可直接到风车山下长椅查看强风下的动作与叶尖表现。[修复及实测](../../tasks/reports/home-meadow-motion.md)

## 2026-11-28 · 凝露港动物与野外遭遇

11 种动物、5 类同种访客、3 只船员和手账图已接入。三档遭遇微光完成遮挡及靠近淡出检查，后台生产浏览器通过赠礼、收养、照料、跟随、旧档、温泉和随船验证。全量测试 2,098 项通过，类型与构建通过。水豚使用 Gamideo CC0 备选，锦鸡和丹顶鹤由授权鸟类母模改形。下一步由玩家确认港内近景、回应动作和手机真机表现。[本机试玩](http://127.0.0.1:5180/) · [实景与测量记录](../../tasks/reports/home-ranch-wildlife.md)

## 2026-11-28 · 凝露港草甸、默认扩建景观与造林

已接通全港分块草花、四种扩建主题与随坡矮栏、种子铺七种树苗、原版史莱姆自动寻路栽种、真实时间生长和重复采果。旧版黑色针叶状贴片已从生成器移除。扩建地的共享边、碰撞、买苗栽种、接管、采收及 F1 横竖屏均有独立浏览器证据。下次从农场种子铺进「树苗」，再到已购扩建地按 F2 选择「种树」。草叶疏密、栽种手感及手机真机流畅度待玩家试玩确认。[专项报告](../../tasks/reports/home-meadow-orchard.md) · [本机入口](http://127.0.0.1:5180/)

## 2026-11-28 · 高清硬边刀光/技能、物理视差砸坑与默认风史莱姆

- **水/火/暗/物普攻刀光与技能片体精度升级**（[slash-vfx.ts](../../src/slime/slash-vfx.ts)、[skill-vfx.ts](../../src/slime/skill-vfx.ts)）：刀光弧带细分由 40 段升至 64 段并增加镰刀尖端解析收束，消除前端直线硬切边；借鉴开源二次元刀光管线重构为 Layer 1（`NormalBlending` `fwidth` 抗锯齿多阶 Cel 主体 + Voronoi 镂空/焰舌/裂隙 + 墨边勾线）与 Layer 2（`AdditiveBlending` 3%–5% 极细高光刃脊）分离渲染，解决亮背景泛白发糊，风与雷保持原高锐度风格；同步锐化水 R、火 E/R/Q、暗吸积盘与物 R 剑气波片体。
- **物理史莱姆视差砸坑轨迹**（[wet-film.ts](../../src/slime/wet-film.ts)、[wall-film.ts](../../src/slime/wall-film.ts)、[elements.ts](../../src/slime/elements.ts)）：物理属性（`element === 5`）禁用水泡与水波，改为 18 层自适应 Steep Parallax Occlusion Mapping（Steep POM）+ Voronoi 龟裂 + 2 步太阳定向自阴影 + 哑光压碎石层，文案改为「重压砸坑」；墙面接触同步改为哑光暗色碎裂压痕。
- **默认史莱姆由水（0）切换为风（1）**（[elements.ts](../../src/slime/elements.ts)、[character.ts](../../src/slime/character.ts)、[render.ts](../../src/slime/render.ts)、[combat.ts](../../src/slime/combat.ts)）：导出 `DEFAULT_ELEMENT = 1`，同步初始化角色、首帧渲染 uniform、战斗初始属性与 UI 高亮。
- **物理史莱姆本体配色提亮区分**（[elements.ts](../../src/slime/elements.ts)、[render.ts](../../src/slime/render.ts)）：将物理史莱姆由原暗灰棕 `#8A7351` 调整为琥珀鎏金 `#E5B84B` / 边缘 `#FFF1B8`，并在玻璃着色器中为其配置独立黄水晶 Beer-Lambert 透射吸收与琥珀内发光，彻底与暗史莱姆（炭黑）及火史莱姆（深橙红）拉开区分度；实拍见 [六属性本体配色对比](../../qa/evidence/six-slimes-colors.jpg)。
- **验证与证据**：更新 [element-vfx-distinct.test.ts](../../tests/element-vfx-distinct.test.ts)；`npm run check`、`npm test`、`npm run build` 通过；独立无头 Chromium 零页面/着色器报错实拍留存于 [默认风属性开局](../../qa/evidence/default-wind-start.jpg) · [六属性近景高清刀光](../../qa/evidence/six-elements-slash.jpg) · [六属性 R/Q 技能](../../qa/evidence/six-elements-skills.jpg) · [物理视差砸坑三角度](../../qa/evidence/physical-parallax-crater.jpg) · [六属性本体配色对比](../../qa/evidence/six-slimes-colors.jpg)。下一步待玩家本机试玩确认画面、视差深度与打击手感。

## 2026-11-28 · 海岛树石贴地与岸船垂钓

四种棕榈、六组岸礁裁掉了原岛薄底，按最终沙地三角面放置。海底岩石与家园岸石按各自模型底部选取支撑位置。岸船共用选点、抛竿、搏鱼、鱼获结算和水獭庆祝流程。原 28 项垂钓收藏沿用旧 ID，参考项目的 12 项和新增淡水、海鱼各 12 项已接入鱼谱。锦鲤、溪鳟的生态观察仍在全图鉴。

独立无头测试已覆盖三种岛形、返港卸载与重访、五个岸钓入口、甲板船钓、旧档、横竖屏帮助、四档画质和临时鼠标。已通过类型检查、2,083 项测试和生产构建。岸船抛竿的软体蓄力与回弹、遇敌退出和返港均已实测。画面和搏鱼手感待用户在实体设备试玩。[验收报告与连续帧](../../tasks/reports/home-fishing-ground.md)

## 2026-11-28 · 航行海岛与海底礁群模型替换

海岛沿用存档海域种子和离岸判定，沙洲、岩岬、环礁的基础半径为 15–36 米。树丛、灌木、岩岬和靠船沙滩随岛变化。岸石碰撞从原模型的上表面采样，随岛加载和卸载。

- 原项目提供岛上棕榈、灌木、岸石、沙滩贴图和法线，以及七种海底石、海草、两种海藻和鱼的骨骼动画。海鸥使用游戏资源库的飞行动画，枝状珊瑚按程序生成。资源导入见 `scripts/import-marine-models.py`。
- 独立无头生产页面验证了岸上远岛为零、离岸加载、三类岛屿实景、回港卸载、同种子重访布局一致、岸石射线与碰撞、四档礁群密度、鱼和海鸥动画。截图和实测记录见 [沙洲](../../qa/evidence/marine-models-sandbar.jpg)、[环礁](../../qa/evidence/marine-models-island.jpg)、[岩岬](../../qa/evidence/marine-models-second-island.jpg)、[海底](../../qa/evidence/marine-models-reef.jpg) 和 [验收数据](../../qa/evidence/marine-models-results.json)。
- 独立航船回归也覆盖了甲板行走、船舵交互、加速和滑停、游泳爬船、Alt 鼠标、横竖屏 F1，以及上岸隐藏回船按钮和跳鱼。结果见 [航船记录](../../qa/evidence/marine-models-deck-checks.json)。
- `npm run check`、`npm test`（2,079 项）、`npm run build` 通过，海洋、碰撞与航次相关 31 项在末版复测通过。实体设备画面与航行手感待试玩确认。

## 2026-11-28 · 六属性史莱姆普攻连段与技能特效全面升级

- **六属性普攻连段独立化**（[slash-vfx.ts](../../src/slime/slash-vfx.ts)）：为水、风、火、雷、暗、物六属性分别重写 4 段连段轨迹、出刀速度曲线、留存时间、顶点形变、刀光材质、命中星芒、终结地面阵与 8 种粒子形态及物理（水：浪峰翻涌+下砸巨浪+三重涟漪+重力水滴；风：高透明真空双刃+十字剪+螺旋旋风+回旋叶片；火：向上舔舐火舌+熔火余烬+焦黑灼环；雷：瞬发高指数快切+30Hz 折线电弧双带+放电闪光；暗：浓重黑曜墨底+紫红次元裂隙+内缩黑洞光环+内吸虚空微尘；物：硬边香槟金剑气+高光扫面+纵劈下砸+径向地裂与飞溅碎石）。
- **六属性 18 技能与冲刺特效重构**（[skill-vfx.ts](../../src/slime/skill-vfx.ts)）：
  - 统一粒子池扩容至 2,800 并扩展为 9 种属性专属粒子廓形（水泡、水滴、风叶、火舌、电菱、虚空环、碎石等）及自旋/重力/引力物理；地面冲击波与持续法阵全部按属性拆分，彻底消除共用六芒星阵。
  - **水**：E 菲涅尔肥皂泡弹+卫星小泡、R 270° 3D 潮汐浪带、Q 柔和菲涅尔水穹+焦散池+上升破裂 3D 水泡。
  - **风**：E/Q 3D 透明风道+音爆压缩环（Q 终点追加 3D 十字风暴双刃）、R 双层反向螺旋龙卷风筒+环绕风刃。
  - **火**：E 龟裂熔岩火球+尾焰锥罩、R 灼烧地面火带+3 段喷发火柱、Q 焦黑火山底盘+岩浆裂纹+双层火舌焰柱。
  - **雷**：废弃 WebGL 1px `THREE.Line`，全面改为双交叉 3D 等离子电弧带；E 4 叉落雷、R 节点电球跳链、Q 插值折线特斯拉八角阵+落雷间桥接电弧。
  - **暗**：新增 Normal-blended 暗黑事件视界与深渊影池，强化黑紫对比；E 微型黑洞+倾斜吸积盘、R 悬停双环黑洞+蚀日法阵、Q 陨暗彗星锥+引力内爆。
  - **物**：E/Q 暗色地裂+平直着色玄武岩锥刺+抛物线翻滚碎石块、R 着色器月牙剑气波+犁地碎石尾迹。
- **验证与证据**：新增 [element-vfx-distinct.test.ts](../../tests/element-vfx-distinct.test.ts)；`npm run check`、`npm test`、`npm run build` 全部通过；独立无头 Chromium 零脚本/零着色器报错实拍对比拼图留存于 [普攻终结技六属性对照](../../qa/evidence/six-elements-slash.jpg) · [R/Q 核心技能六属性对照](../../qa/evidence/six-elements-skills.jpg) · [E 技能六属性对照](../../qa/evidence/six-elements-skill-e.jpg)。下一步待玩家本机试玩确认画面、光效强度与打击手感。

## 2026-11-28 · 史莱姆号自由甲板

码头启航、游泳登梯、潜水回船和航次读档均从甲板步行开始。WASD 或触屏方向键沿摇动的船体走动，船尾金色舵轮 1.05 米内按 F 掌舵，再按 F 留在舵轮后方。松舵后可继续走动，空船与有人乘坐的船均会收帆滑行。船钓按 R 抛竿，咬钩仍按 F，收竿后回甲板。

深水起步每秒增加 3.2 米/秒，约 7.5 秒达到 24 米/秒，满速收帆约 5 秒停稳，反向操纵先制动再倒航。独立无头浏览器复测松舵随船、船舷边界、重新掌舵、横竖屏航海手册、登岛回船、船钓、两波遇敌、读档与结算。类型检查、生产构建及 2,077 项测试通过。实体设备的操舵与启停手感待玩家确认。[船首步行](../../qa/evidence/free-deck-walk.jpg) · [船尾舵轮](../../qa/evidence/free-deck-approach.jpg) · [航速与随船实测](../../qa/evidence/free-deck-checks.json)

## 2026-11-28 · 登岸收起航海提示、游泳登梯与甲板随动

史莱姆登上家园或远岛陆地后恢复家园界面，走回海水显示回船方向，靠近船身中部两侧可直接朝绳梯游动登船。船壳剖面约束游泳接触，龙骨下方可潜过。岸上停止航次跳鱼与落水水花，海上的每次跳跃检查整段路径以及鱼身两侧的实际水深。Alt 按住显示指针，松开恢复环顾，航海帮助打开时仍能点击。

独立无头浏览器已复测横竖屏航海帮助、模拟指针锁、两波海战、读档、船钓、返港结算与空弹脱离。连续高速转向测试达到 23.85 米/秒，65 个高速样本中流体中心相对驾驶位的最大水平偏差为 3.2 厘米。固定种子的家园和程序化岛屿登岸时回船界面隐藏，跳鱼数为零。类型检查和生产构建通过，全量 2,076 项测试通过。实体设备操作与视觉手感待玩家确认。[登岸画面](../../qa/evidence/voyage-shore-ashore.jpg) · [甲板画面](../../qa/evidence/voyage-shore-deck.jpg) · [浏览器记录](../../qa/evidence/voyage-shore-checks.json)

## 2026-11-28 · 港口海洋配色与入水转向

航海操作提示出现时保持原鼠标视角，F1 航海手册和 F2 快捷菜单按各自开关释放及恢复指针。独立无头浏览器用模拟锁定事件复现了旧版游泳和潜水转角为零，新版在岸上、游泳和潜水三个姿态的转角一致。已复测菜单快速开关、水下暂停继续、竖屏触控帮助和四档画质。海面采用港口青绿和蓝影，调整浪面明暗、浪尖高光与岸沫，浸水薄雾同步改色。实体鼠标手感与画面由玩家试玩确认。[港口同机位对照](../../qa/evidence/harbor-sea-compare.jpg) · [水下浅滩](../../qa/evidence/harbor-sea-after-sand.jpg) · [回归记录](../../qa/evidence/harbor-sea-after.json)

## 2026-11-28 · 家园 HUD 精简、左下角 5 秒渐隐与 F1 / F2 / F3 快捷键

- **左下角提示 5 秒渐隐并收进 F1 帮助**：[game-ui.ts](../../src/ui/game-ui.ts) 与 [ui.css](../../src/ui/ui.css) 将左下角 `.keys` 改为开局 5 秒后平滑渐隐消失（`.fade-out`）并轻脉冲提示右上角 `F1 帮助`，关闭面板回游玩后不再重复弹出挡视线；同步修复 `.toast` 隐藏态顶边露出阴影线问题。
- **F1 帮助与玩法教程直达**：[guide-catalog.ts](../../src/ui/guide-catalog.ts) 新增首页章节 `quickstart`（操作速查与快捷菜单，收纳原左下角全部操作及 F1/F2/F3 快捷键），共 7 个教程章节。[game.ts](../../src/game/game.ts) 全局拦截 `F1` 默认行为避免触发浏览器帮助，游玩中按 `F1` 或点击右上角 `F1 帮助` 直接开关教程并返回游玩，无需再进 ESC 菜单。
- **右上角精简为 F1 / F2 / F3**：按钮栏收拢为 `F1 帮助`、`F2 菜单`（弹出下拉快捷菜单：V 建造家园 / 8 天气时间 / J 打开史书 / B 家园手账 / Esc 暂停菜单，展开时自动隐藏贝壳避让并临时释放鼠标指针）与 `F3 隐藏UI`（拦截浏览器查找框，切换隐藏全部常规 HUD 进入沉浸玩法，再按 `F3` 或悬停右上角恢复）。
- **验证与证据**：[guide-catalog.test.ts](../../tests/guide-catalog.test.ts) 更新；`npm run check`、`npm test`（2,076/2,076 PASS）、`npm run build` 通过；无头 Chromium（1280×720 与 390×844，0 报错）验收通过并留存 `qa/evidence/hud-clean-after-5s.jpg`、`hud-f1-help.jpg`、`hud-f2-quickmenu.jpg`、`hud-f3-immersive.jpg`。下一步待用户本机试玩确认画面与快捷键手感。

## 2026-11-28 · 港口入水、云层与海洋光照

已在旧构建复现解锁通知晚到导致继续后再暂停。新构建在横屏与竖屏均可继续潜水，传送门中心在开关背后海面时保持相同 HDR 像素。WaterShade 晴云与阴天全景叠加随家园天气推进的云体，海面与浸水镜头使用独立调色；水上与水下从同一焦散图集投光到实景沙床。后台生产回归通过四档画质、航海 F1、2,000 米触底和返港回收。实际屏幕上的浪面细节和操作手感由玩家试玩确认。[晴天](../../qa/evidence/ocean-optics-after-ultra-sky.jpg) · [浅滩](../../qa/evidence/ocean-optics-after-sand.jpg) · [专项实测](../../qa/evidence/ocean-optics-after.json) · [海域回归](../../qa/evidence/ocean-optics-regression.json)

## 2026-11-28 · 凝露港深海

WaterShade 的云体噪声、泡沫细节和水线光学已接入 r170 家园。海域按玩家位置加载，支持离船远游、下潜到 2,000 米、登岛回船和旧档搁浅恢复。已在后台生产构建验证深海触底、四档画质、键盘与触屏帮助和返港资源回收。下一步由玩家确认半浸水交界、风浪手感和实体设备表现。[专项记录](../../tasks/reports/home-deep-ocean.md)

## 2026-11-27 · 1 月 7 日三号门着陆修复

原收尾弹窗模块缺失时可复现按钮停在六轮完成。现由同一场景直接放绳、在加来一侧落地，落稳后领奖。正式鼠标和竖屏触控均已用缺失模块条件回归，F1 已同步。[验收与实景](../../tasks/reports/0106-0110-six.md)

## 2026-11-27 · 1 月 6 日一号门简化

译室改为左右金圈各校一次，前方合稿。五枚译笺作为可选收集。已验证两种先后、零收集通关、正式练习分账、触屏 F1 和原路回港。[验收与实景](../../tasks/reports/0106-0110-six.md#1-月-6-日一号门易读性调整)

## 2026-11-27（终·十一项场景体验精修）· 青蛙防抽搐、水岸泡沫与雨滴、跳床蘑菇材质法线、秋千亭子移位与可荡物理、传送门无缝涡流、四段二次元刀光、树林空气墙清除、礁石碰撞、野外遭遇直接提示与树根禁草

- **1. 青蛙待机/游动防抽搐**：[simpond-ai.ts](../../src/home/simpond-ai.ts) 为两栖类新增最短弧角插值 `stepAngle()`、锁存游动落点 `swimTx/swimTz`（`> 0.28 m` 停步区 + 步长夹紧）、平滑 `group.rotation.y` 转向与温和 `croak` 喉囊脉动；[critter-field.ts](../../src/zones/critter-field.ts) 为池蛙增加 `0.004 m` 移动死区与平滑朝向插值。
- **2. 湖泊/河道/近海有机近岸泡沫 & 7. 稀疏细腻雨滴涟漪**：[water-surface.ts](../../src/home/render/water-surface.ts) 重写 `bakeFoamTexture(512)` 为域扭曲柔云 + 微气泡（移除生硬 Voronoi 网格泡沫），并将雨滴波纹改为低密度双层 `rainRingLayer`；[fft-ocean.ts](../../src/home/render/fft-ocean.ts) 升级近海碎浪为双尺度滚动波峰与退潮薄纱；[rain-contact.ts](../../src/home/rain-contact.ts) 移除 14 边形线框环与刺状王冠，改为细雨丝 + 96 粒柔和雾滴 `Points`。
- **3. 跳床蘑菇与森林蘑菇反向法线修复 + 绘本材质升级**：[park.ts](../../src/zones/park.ts) 与 [forest.ts](../../src/zones/forest.ts) 将 `LatheGeometry` 轮廓改为严格自下而上（法线朝外，根治夜间透明/透底问题），新增 512² 五色釉面斑点菌盖、底面放射菌褶贴图、直绑 `emissiveMap`（仅斑点与菌褶夜间微亮）及带菌环弯曲菌柄。
- **4. 秋千与凉亭移至草地 + 模型升级 + 去空气墙与可荡物理**：[garden-regions.ts](../../src/home/garden-regions.ts) 将凉亭移至 `(-18.5, 65.0)`、紫藤架移至 `(-22.5, 63.5)`、银杏移至 `(-8, 74)`；[park.ts](../../src/zones/park.ts)、[types.ts](../../src/zones/types.ts)、[game.ts](../../src/game/game.ts)、[solver.ts](../../src/slime/solver.ts)、[surface.ts](../../src/slime/surface.ts)、[character.ts](../../src/slime/character.ts) 将秋千移至 `(-9.5, 70.0)` 并重建实木 A 字架、石墩、横撑、金属吊环、双绳与带装饰条座板，`skipHeightBake = true` 彻底消除 2.5D 高度场封堵；站上座板后自动锁定并稳住 1.0 秒起荡，通过随动倾斜 `ridePlane` 同步约束 PBF 384 粒子与 Marching Cubes 标量场底面裁切、跳过悬边下垂并同帧刷新渲染偏移，彻底杜绝穿模与滑落（无头 Chrome 实测跟踪误差 `0.000 m`，仅在玩家主动按 `WASD`/空格/右键冲刺时离开，起跳按真实切向甩飞）。
- **5. 传送门涡流去水平接缝**：[portal-vfx.ts](../../src/home/portal-vfx.ts) 用连续笛卡尔 `rot2()` 对数螺线旋转与周期单位向量替代传入 `fbm()` 的不连续 `atan(uv.y, uv.x)`，彻底消除中左侧 `-π/+π` 水平拼缝。
- **6. 鸣潮/异环风格四段连击二次元刀光**：[slash-vfx.ts](../../src/slime/slash-vfx.ts) 重构为双层刀带（Normal 混合高饱和暗墨底剪影 + Additive HDR 锐利刃脊）、UV 噪波侵蚀发光焦边与色散副缘，4 段差异化连段轨迹（1 段快斩、2 段残影上挑、3 段 X 交叉双斩、4 段 248° 螺旋终结技+外环斩波）及 4 角星芒受击闪光。
- **8. 清除松林树枝空气墙**：[bake.ts](../../src/world/bake.ts) 将 `branch` 加入 `NEVER_SOLID`，[forest.ts](../../src/zones/forest.ts) 为 `pine-branches` 标记 `walkThrough` 与 `skipHeightBake`。
- **9. 岸边礁石与湖畔石块碰撞**：[island-coast.ts](../../src/world/island-coast.ts) 抽离视觉与物理共用 `computeCoastalReefPoses()` 并导出 `buildCoastalReefBoxes()`（不可攀爬 OBB）接入 [home-world.ts](../../src/world/home-world.ts)；[lake.ts](../../src/zones/lake.ts) 为东岸平岩与全部湖畔礁石注册 `climbable: false` OBB。
- **10. 野外遭遇去 C 摊扁门槛，直接提示所需物品与来源**：[ranch.ts](../../src/life/ranch.ts) 与 [ranch-runtime.ts](../../src/home/ranch-runtime.ts) 新增 `describeItemSource()`，交互与提示直接显示所需偏好物品及获取方式，背包有 1 份即可直接 `F` 结识。
- **11. 树干树根全区域禁草防穿模**：[park.ts](../../src/zones/park.ts)、[forest.ts](../../src/zones/forest.ts)、[lake.ts](../../src/zones/lake.ts)、[harbor.ts](../../src/zones/harbor.ts)、[farm.ts](../../src/zones/farm.ts) 与 [builder.ts](../../src/home/builder.ts) 在静态草簇与动态 GPU 禁草遮罩中均排除全部程序化树、原生景观树及玩家种植树树干核心。
- **验证与证据**：新增 [home-eleven-fixes.test.ts](../../tests/home-eleven-fixes.test.ts)；`npm run check`、`npm run build` 全通过；家园/史莱姆/物理/PBF/生态/生活全部 28 个专项测试套件 **134 / 134 PASS**（注：共享工作区并行日常关卡的 `tests/january-match.test.ts` 存在 1 项非本任务失败）；独立无头 Chrome 连接 `http://127.0.0.1:5180/` 最新生产构建（0 控制台/页面报错），留存 9 张多角度及昼夜验收截图至 `qa/evidence/polish-11-*.jpg`。下一步待用户本机试玩确认画面、手感、秋千摇晃与四段刀光观感。

## 2026-11-27 · 1 月 6 日至 10 日六门

1 月 6–10 日的 30 扇门逐日登记完毕，台账累计 45 天。留存 150 张实机图、五张逐日拼图、30 份正式／练习回执、30 页 F1 回执。1 月 6 日海岸拼桌补验原失败种子，1 月 7 日车渡贴地复核接轨，1 月 10 日邮局在竖屏用纯触控通关。类型、目录、内容和生产构建通过。全量测试 2,073/2,073，关卡与 F1 专项 63/63。实体设备画面与手感待玩家定稿。[逐门试玩](../days/0106-0110-six.md) · [逐日验收](../../tasks/reports/0106-0110-six.md)

## 2026-11-27 · 1 月 2 日至 5 日六门

四天 24 扇门、25 个入口已逐日完成，台账累计 40 天。保留 1 月 2 日二号门两章。关卡与 F1 专项 31 项通过，类型、内容、目录及构建通过，五视图、正式与练习、旧档回港和触屏帮助均有记录。全库 2,020/2,021，唯一失败为并行角色的斩击角度，按用户意见留给角色任务。下一步由玩家在实体设备确认画面与手感。[试玩入口](../days/0102-0105-six.md) · [分门验收与项目检查](../../tasks/reports/0102-0105-six.md)

## 2026-11-27 · 柳岸钓台与史莱姆号

已接入家园远海航次、三类可登陆岛屿、船钓潜水、逐波舷炮战和一次性返港结算。对照 Pirate Ship Sunset 加入船形生浪、世界坐标泡沫历史、含气水与随浪反光；玩家船和敌船共用。后台生产浏览器已跑通两波、读档、钓鱼入包、登岛回船与返港。下一步由玩家确认扬帆转向、浪花观感、舷炮射界和触屏布局。[任务卡](../../tasks/cards/slime-voyage.md) · [实景与验收](../../tasks/reports/slime-voyage.md) · [本机试玩](http://127.0.0.1:5292/)

## 12 月 22 日至 31 日六门

已完成月底十天共 60 关，原史题、存档键和入口核对一致。12 月全部 31 天的六门已逐日登记，含既有 1 月 1 日与 11 月 27–30 日，台账累计 36 天。新批次每关留存五机位、正式与练习、40 种子、旧档回港及 F1 证据。竖屏纯轻点完成暗房两色套印；三消帮助附实盘示意。封版全量测试 1,961 项通过，类型、内容、目录和构建均通过。实体设备上的画面与手感待玩家试玩。[分门设计与入口](../days/1222-1231-six.md) · [验收结果](../../tasks/reports/1222-1231-six.md) · [台账](../six-gate-polish.md)


## 2026-11-27（夜·终）· 地形道路无缝拼接、田垄动态禁草、Meadow 风格草花树冠/花尘升级与 SimPond 夜间光照修复

- **1. 地形与道路拼接修复 + Meadow 地面笔触**：
  - [jiangnan.ts](../../src/home/jiangnan.ts)：移除叠在 `gardenRoads` 之上的 6 块生硬矩形 `nativeLane` 石板 `groundTile`；为玩家建造铺设的 `groundTile()` 增加基于世界坐标多尺度噪波边缘羽化与湿润过渡土边。
  - [garden-regions.ts](../../src/home/garden-regions.ts) & [terrain-mesh.ts](../../src/world/terrain-mesh.ts)：新增统一的 `sampleTerrainRoadWeight()`，使石埠北向支路平滑跨过 `harbor`/`park` 的 `z = 30` 分区边界并自然汇入公园主道；清除汇入路口横穿中线的 `path-stones-fx` 路缘石；为全部分区内部接缝统一计算连续 `inland()` 解析法线；地形片元着色器新增草地底层画笔笔触（brush dabs）、双频噪波路肩破边、潮湿深色过渡泥唇与碎石颗粒。
- **2. 实时 GPU 田垄/建筑禁草遮罩（零杂草穿模）**：
  - [grass-ism.ts](../../src/home/foliage/grass-ism.ts)：新增最多支持 48 个任意旋转朝向 OBB 的实时 GPU 禁草/禁花遮罩（`updateGrassExclusions`、`grassExclusionUniforms`、`isPointGrassExcluded`），种植床新建、移动或拆除下一帧即时生效，零几何重建开销。
  - [builder.ts](../../src/home/builder.ts)：在 `syncCollisionAndHabitats()` 与 `syncTiles()` 自动按优先级同步全部 `farmBed` 种植床、实心建筑、玩家铺装与原生建筑轮廓至禁草遮罩。
  - [farm.ts](../../src/zones/farm.ts)、[harbor.ts](../../src/zones/harbor.ts)、[park.ts](../../src/zones/park.ts)：加宽梯田菜地（`4.18 × 2.62`）、石埠花坛、临水凉亭与道路边缘静态安全裕量。
- **3. Meadow 风格草地、4 种 3D 野花簇、体积树冠与飘浮花尘**：
  - [grass-ism.ts](../../src/home/foliage/grass-ism.ts)：草地升级为 Voronoi 丛心双层分布（28% 高草丛 + 72% 贴地草毯）、俯视防薄化后仰增宽、折叶左右明暗微差与暖稻草金/冷翡翠杂化；野花升级为 4 种真 3D 物种花簇飘带（`daisy` 11 瓣雏菊、`poppy` 双层杯状虞美人、`lupin` 6 层螺旋羽扇豆、`buttercup` 5 瓣毛茛），共享风摇、史莱姆踩踏与 GPU 禁草遮罩。
  - [tree-ism.ts](../../src/home/foliage/tree-ism.ts)：升级阔叶树冠为 4 团块体积内芯（UV 落在 Q0 实心叶区，兼容 `forest.ts` `alphaTest`）+ 32 张球面传递法线外层叶簇，保留树干嵌入下冠射线不变量，并新增 4 板根树干与顶光暖绿/底冠冷影/逆光金边着色。
  - 新增 [atmosphere-motes.ts](../../src/home/foliage/atmosphere-motes.ts) 并接入 [garden-stage.ts](../../src/home/garden-stage.ts)：420 粒镜头环绕 GPU 飘浮花尘（日间暖金逆光微尘、夜间柔和萤火粉尘，雨雪天自动淡出隐藏）。
- **4. SimPond 生物夜间发黑根治**：
  - [simpond-assets.ts](../../src/home/simpond-assets.ts)：新增 `normalizeSimPondMaterial()` 与 `simpondLighting`（由 `garden-stage.ts` 每帧同步 `daylight`/`sunDir`），强制 `metalness = 0`、`metalnessMap = null`（根治 `common-frog.glb` / `smooth-newt.glb` 的 glTF 2.0 默认 `metallicFactor = 1.0` 金属黑化缺陷），约束粗糙度 `[0.46, 0.78]`、提亮 `envMapIntensity = 1.25` 与柔和色基，并为全部 22 种生物注入仅夜间生效的月光漫反射补底与菲涅尔轮廓光。
  - [ibl.ts](../../src/home/render/ibl.ts) & [pipeline.ts](../../src/home/render/pipeline.ts)：温和抬升夜间天空 IBL、下半球反弹底噪、`environmentIntensity` 与半球光暗部基线。
- **验证与证据**：新增 [meadow-upgrade-and-night.test.ts](../../tests/meadow-upgrade-and-night.test.ts)；`npm run check`、`npm run build`、全量 `npm test`（**1,961 / 1,961 PASS**）全部通过；独立无头 Chrome（生产构建，0 报错，实测 60 个 SimPond 模型 `hasMetalMap = 0`、`maxMetalness <= 0.02`）留存 8 张多角度与深夜证据截图至 `qa/evidence/meadow-*.jpg`。下一步待用户本机试玩确认画面、植物密度与昼夜观感。

## 12 月 17 日至 21 日六门

30 关均从原来的港口及史书入口进入。已验证正式、练习、局部补救、40 种子、旧存档回港，以及键盘和触屏 F1。三消的帮助能显示当前可解目标与可交换坐标。十个历史展台按手机画幅取景，12 月 19 日天平已在 390×844 下通过轻点去皮、左右托运样盒、封签全流程。全量测试 1,850 项通过，内容、目录、类型和生产构建检查通过。台账累计 26 天，下一批从 12 月 22 日起。画面与手感待玩家试玩。[逐日验收](../../tasks/reports/1217-1221-six.md) · [优化台账](../six-gate-polish.md)


## 2026-11-27（夜·续）· 引入 SimPond 生物模型、骨骼/顶点动画与多物种 AI 状态机

- **模型与贴图引入**（[public/models/simpond/](../../public/models/simpond/)，共 24 个资源 / 3.33 MB，含 [NOTICE.txt](../../public/models/simpond/NOTICE.txt) 许可声明）：
  - **带真实骨骼动画的两栖类**：`common-frog.glb`（5 段骨骼动画：`sit / croak / hop / swim / float`）、`smooth-newt.glb`（4 段骨骼动画：`rest / walk / swim / court`）。
  - **淡水与海洋鱼类（`_lo.glb`）**：红白锦鲤 `koi-kohaku`、昭和锦鲤 `koi-showa`、彗星金鱼 `goldfish-comet`、金雅罗鱼 `golden-orfe`、河鲈 `perch`、蓝鳃太阳鱼 `bluegill`；以及 CC0 Fish Kit 海洋鱼类 `madai`、`kurodai`、`aji`、`saba`、`kasago`、`suzuki`。
  - **水生/飞虫与甲壳/软体生物**：帝王蜻蜓 `dragonfly-emperor`、红蜻蜓 `dragonfly-darter`（配 `dragonfly-wings.webp` / `damselfly-wings.webp` 四翼透明翅脉）、水黾 `water-strider`、豉甲 `whirligig-beetle`、岸蟹 `shore-crab`、寄居蟹 `hermit-crab`、信号小龙虾 `crayfish-signal`、池塘蜗牛 `pond-snail`。
- **骨骼/顶点动画加载器与多物种 AI 状态机**：
  - [simpond-assets.ts](../../src/home/simpond-assets.ts)：`GLTFLoader` 异步流式缓存 + `SkeletonUtils.clone` 独立骨骼实例与 `AnimationMixer` 淡入淡出切换；为鱼类与甲壳类注入 GPU 顶点着色器波浪摆尾/足部划动变形；为 Fish Kit 鱼鳍修正 `alphaTest` 深度排序，为蜻蜓装配四翼透明翅脉扑动。
  - [simpond-ai.ts](../../src/home/simpond-ai.ts)：实现 5 套可单测 AI 有限状态机——两栖类水陆切换（受惊抛物线跃水→游泳→漂浮/求偶回岸）、鱼群 Boids 集群+水面觅食+遇敌冲刺逃逸（`flee_dart` 加速摆尾）、水黾/豉甲脉冲滑行与受惊散开、蜻蜓巡航/悬停/突刺/停栖、岸蟹横行/寄居蟹缩壳僵直/龙虾退水，并封装 `SimPondEcosystem` 接入镜湖、河道与东/南海岸沙滩。
- **全生态无缝融合**：升级 [water-fish.ts](../../src/home/water-fish.ts)（镜湖/河道/扩建荷塘接入锦鲤/河鱼 GLB + Boids 逃逸 FSM，100% 兼容既有图鉴与单测）、[ocean-life.ts](../../src/home/ocean-life.ts)（潜水礁区接入 CC0 Fish Kit GLB 与近距加速逃逸）、[critter-field.ts](../../src/zones/critter-field.ts)（青蛙与蜻蜓接入骨骼/翅脉模型）及 [game.ts](../../src/game/game.ts) 主循环挂载。
- **验证与证据**：新增 [simpond-ecology.test.ts](../../tests/simpond-ecology.test.ts)，`npm run check`、`npm run build` 与全量 `npm test` 全部通过；无头 Chrome 实机确认 0 报错、60 个 SimPond 模型实例（含 13 个骨骼蒙皮网格、23 种生物节点）正常加载与动画播放，留存截图至 `qa/evidence/simpond-*.jpg`。

## 2026-11-27（夜）· 凝露港七项体验精修与碰撞/性能治理

- **1. 去除冗余开始界面，进门/回港直接开玩**：[game.ts](../../src/game/game.ts) 启动及 `?from=` 回港直接进入可操控状态，单目标时光门跳过二次确认卡片；全部 20+ 关卡运行时（`explore`、`runner`、`lander`、`flyby`、`landmark`、`almanac`、`solstice`、`folio`、`ability`、`chronicle`、`atlas`、`mode-world`、`jan01-chapter`、`season-skirmish`、`january-skirmish`、`january-rpg`、`mode-match`、`battle-preview`、`january-defense`、`defense`）均在 `onReady` 后直接进入 `play`。
- **2. 禁用浏览器右键菜单 + 家园右键向前冲刺**：[character.ts](../../src/slime/character.ts) 全局拦截游戏区 `contextmenu`，在家园模式（`homeDash: true`）将右键改为 `17.5 m/s × 0.18 s` 短距离向前突进，采用 `<= 0.06 m` 细步长射线检测 + `moveCapsule` + `support` 贴地防穿模防掉地下；同步更新 [game-ui.ts](../../src/ui/game-ui.ts) 与 [guide-catalog.ts](../../src/ui/guide-catalog.ts) 按键说明。
- **3. Niagara 风格精细粒子技能与斩击特效**：重写 [skill-vfx.ts](../../src/slime/skill-vfx.ts)（2,600 粒子统一 HDR 加法 GPU 粒子系统、5 种程序化粒子贴片、旋涡/引力场与寿命色带渐变、细刃冲击波/旋转法阵/薄膜干涉泡罩/多分支折线闪电/螺旋火柱/冲刺尾迹）并升级 [slash-vfx.ts](../../src/slime/slash-vfx.ts)（360 粒子精细星芒火星替换粗糙八面体碎块）。
- **4. 解决月洞墙卡顿 + 零分配流体表面优化 + 树木不可攀爬 + 建筑屋顶防悬空**：
  - [surface.ts](../../src/slime/surface.ts) 复用 `blurred`/`vals` 类型数组，彻底消除 Marching Cubes 主循环每帧数万次临时数组分配，并在细边缘垂挂时自适应网格密度避免顶点溢出递归重建；[world.ts](../../src/slime/world.ts) 预计算 `CachedBox` 零分配 OBB 查询；[jiangnan.ts](../../src/home/jiangnan.ts) 将 3 面月洞粉墙合并为单 OBB（实测 Chrome WebGL 墙顶解算 `simAvgMs = 6.16 ms`、`meshAvgMs = 1.83 ms`）。
  - [types.ts](../../src/slime/types.ts)、[height-field.ts](../../src/slime/height-field.ts)、[world.ts](../../src/slime/world.ts)、[bake.ts](../../src/world/bake.ts)、[build-catalog.ts](../../src/home/build-catalog.ts)：新增 `Box.climbable` 与 `HeightField.noCling` 掩码，所有树木保持实心阻挡但不可贴墙攀爬，建筑全部保留可攀爬。
  - [prop-structures.ts](../../src/world/linqi/prop-structures.ts)、[builder.ts](../../src/home/builder.ts)、[farm.ts](../../src/zones/farm.ts)、[lake.ts](../../src/zones/lake.ts)：按 GLB 三角网格逐层截面标定全部坡屋顶/攒尖顶建筑为轻量 2 层阶梯碰撞（`build-thatch`、`pack-pavilion`、`build-teahall`、`build-huizhou`、`pack-greenhouse`、`watermill`、`pack-windmill`、`build-red-pagoda`、`waterside-stilt-house`、`pasture-shelter`、`build-covered-bridge`、`build-lighthouse`、`farm-barn`、`lake-pavilion`），去除 `builder.ts` 重复错比例凉亭盒，消除屋檐悬空。
- **5. 场景生物高精度建模**：重构 [critter-field.ts](../../src/zones/critter-field.ts) 全 10 种生物，补齐翅脉蝴蝶、七星鞘翅瓢虫、四翼蜻蜓、池蛙、绒兔、松鼠、刺猬、独角仙、萤火虫与猫头鹰的程序化纹理与多段关节模型。
- **6. 修复镜湖木桶等单面透视模型**：[lake.ts](../../src/zones/lake.ts) 木桶改为 20 段厚壁闭合 `LatheGeometry`；[plaza-life.ts](../../src/zones/plaza-life.ts) 铁锅与招牌改为厚壁/双面实体；[park.ts](../../src/zones/park.ts) 与 [forest.ts](../../src/zones/forest.ts) 蘑菇伞盖改为闭合厚底；[ocean-life.ts](../../src/home/ocean-life.ts) 水母钟罩补齐双面材质。
- **7. 梯田麦田可交互 GPU 倒伏与防穿模**：[farm.ts](../../src/zones/farm.ts) 将静态烘焙麦秆升级为 3 秆弯茎+麦叶+6 面金穗 `InstancedMesh`，接入 `uTime`/`uWind`/`uSlimePos` 实现随风麦浪与史莱姆拨开倒伏交互。
- **验证与证据**：`npm run check`、`npm test`（**1,791 / 1,791 PASS**，含新增 [home-experience-fixes.test.ts](../../tests/home-experience-fixes.test.ts)）、`npm run build` 全通过；无头 Chrome（0 报错）验证并留存多机位截图至 `qa/evidence/home-exp-*.jpg`。下一步待用户本机试玩确认画面、手感与特效观感。

## 12 月 12 日至 16 日 · 六门已逐日登记

三十关均完成三维主场、中段操作、可触发结尾和 F1。复测了每门的正式、练习及 40 个种子；纪念庭用手机画幅从护烛一直点按到纸鹤入水，领取原收藏并确认不计时。港口与史书均已核对原门位回港。本轮最终类型、内容、目录、构建检查及 1,792 项全量测试通过。后续日期从 12 月 17 日开始，实体设备上的画面与手感待玩家确认。[五日制作页](../days/1212-1216-six.md) · [台账](../six-gate-polish.md) · [验收记录](../../tasks/reports/1212-1216-six.md)

## 12 月 7 日至 11 日 · F1 与三十关

五天六门已逐日登记，30 关正式与练习、40 种子、60 次实体门或史书进出均已核对。台账内 16 天、98 个可玩页面均已用键盘和触屏打开帮助。下一项为实体设备试玩。共享工作区的全量测试另有家园月洞墙性能用例未达 25 毫秒，家园任务负责底层修复，本卡保留集成复测。[台账](../six-gate-polish.md) · [实机记录](../../tasks/reports/1207-1211-help.md)

## 12 月 2 日至 6 日 · 六门逐日验收

五天共 30 关已走通正式与练习模式。每关保存五个机位或阶段的截图，并按日核对从港口进门及返回的位置。六号门铝冠收尾改为向上取景，三号门和四号门的铁路双洞保留穿行与接缝回归。当前待玩家在实体设备确认画面与手感。[六门台账](../six-gate-polish.md) · [逐日记录](../../tasks/reports/1202-1206-six.md)

## 11 月 27 日至 12 月 1 日 · 每日六门精修

1 月 1 日及 11 月 27 日至 12 月 1 日共六天，在[六门优化台账](../six-gate-polish.md)均为 6/6。新五天的二至六号门各有可操作的三维主场、中段选择和原收尾；五个日期分别完成后台逐门验收。旧存档、原门位回港和正式／练习分账已复测。下一项是玩家在实体设备上确认画面与手感。[制作页](../days/1127-1201-worlds.md) · [逐日实机报告](../../tasks/reports/season-main-stages.md)

## 2026-11-27（晚）· 凝露港四项核心体验升级（精确 OBB 碰撞 / 海浪浮力摇晃 / 无船自由下潜 / UE 风格 HDR 传送门 VFX）

- **1. 家园建筑与立方体精确 3D/OBB 碰撞修复**：
  - [types.ts](../../src/slime/types.ts)、[world.ts](../../src/slime/world.ts)、[height-field.ts](../../src/slime/height-field.ts)、[bake.ts](../../src/world/bake.ts)：`Box` 原生支持 `yaw` 旋转 OBB（`support`、`projectPoint`、`moveCapsule`、`cast`、`wallHit` 全面支持局部 6 面碰撞）；`HeightField.pushOut` 消除 `0.38–0.45m` 顶部死区并将逃逸搜索半径由 `0.2m` 扩至 `0.5m`；新增 `userData.skipHeightBake` 防止 2.5D 高度场烘焙破坏空心/架空 3D OBB 结构。
  - [prop-structures.ts](../../src/world/linqi/prop-structures.ts)、[build-catalog.ts](../../src/home/build-catalog.ts)、[jiangnan.ts](../../src/home/jiangnan.ts)、[layout.ts](../../src/home/layout.ts)、[portals.ts](../../src/home/portals.ts)、[props.ts](../../src/home/props.ts)、[home-world.ts](../../src/world/home-world.ts) 及 [src/zones/](../../src/zones/)：实测全部 DreamWorld GLB 顶点包络并补齐所有实心建筑与 16 处程序化 POI 的精确多段结构碰撞，修复未列建筑 `0.36` 缩箱与 `0.88` 矮箱问题；为 3 面月洞粉墙（含可通行圆洞与 `y = 1.98` 压顶）、4 座石花坛、临水凉亭、6 扇时光门、史书台及各分区架空/遮檐建筑补齐精确 3D OBB 碰撞。
- **2. 史莱姆与海舟同步海浪起伏摇晃**：
  - [fft-ocean.ts](../../src/home/render/fft-ocean.ts)、[character.ts](../../src/slime/character.ts)、[solver.ts](../../src/slime/solver.ts)、[render.ts](../../src/slime/render.ts)、[pipeline.ts](../../src/home/render/pipeline.ts)、[postprocess.ts](../../src/home/render/postprocess.ts)：新增 CPU–GPU 共用 6 分量方向性 Gerstner 涌浪（含海岸 SDF 近岸衰减），史莱姆在开放海域通过平滑阻尼浮力弹簧紧跟浪峰/浪谷起伏、随浪坡产生微弱漂移，并在 PBF 求解器内按海面法线倾斜粒子晶格且跳过 `SEA_LEVEL - 0.14` 固定平面锁死；海舟改为 3 点波面采样同步纵倾横摇；水下后处理同步相机处实时动态浪高 `uSeaLevel`。同时修复 [pipeline.ts](../../src/home/render/pipeline.ts) 动态分辨率换档时 WebGL2 不可变 `DepthTexture` 未重建导致的 `GL_FRAMEBUFFER_INCOMPLETE_DIMENSIONS (1286)` 黑屏问题。
- **3. 无船自由上浮/下潜与 3D 游泳**：
  - [ocean-adventure.ts](../../src/home/ocean-adventure.ts)、[character.ts](../../src/slime/character.ts)、[game.ts](../../src/game/game.ts)：水深 `>= 0.85m` 时不召唤海舟也可直接按 `C` 潜入水下，松手自然中性悬停，`空格` 上浮、`C/Shift` 下潜，上浮至实时浪面自动无缝切回随浪漂浮（含 `0.28s` 防误跳锁）；水下与海面状态均禁用 `C` 摊开与空中化伞，HUD 提示与深度/海洋生物计数同步更新。
- **4. UE 风格多层 HDR 时光门 VFX 升级**：
  - 新增 [portal-vfx.ts](../../src/home/portal-vfx.ts) 并升级 [portals.ts](../../src/home/portals.ts)：3 层切线空间视差深空星云与双旋涡裂隙、沿精确石拱 SDF 展开的高对比 HDR 事件视界光边（接入真实 `HomePostProcess` 彩色 RGB Bloom 且限制夜曝过白）、外缘细微引力透镜折射、3D 拱内流光丝带（防 `pow` 负数 `NaN` 黑点）、台基星盘符文光池、全 6 门单次合批 264 粒子 GPU 粒子场，以及拱顶棱晶宝石、铜饰环、暖光屋檐灯笼与旋转金环模式徽章，零共面 Z-fighting。
- **验证与多机位视觉证据**：
  - 新增 [home-collision-ocean-portal.test.ts](../../tests/home-collision-ocean-portal.test.ts)，`npm run check`、`npm run build` 与全量 `npm test`（**1,561/1,561 PASS**）均通过；
  - 后台独立无头 Chrome（1280×720 High，0 控制台报错，动态分辨率 `1280→1152` 换档 `glErr: 0`）验证流体史莱姆（6,948 顶点）、月洞墙压顶（`y = 1.98`）常规与贴壁斜看双角度、开放海面随浪起伏、无船按 `C` 下潜至珊瑚中层（`-5.45m`）与 `空格` 自动浮出水面，以及正午/近景悬停/黄昏六门实景，留存 7 张证据至 `qa/evidence/home-upgrade-*.jpg`。
- **下一步**：待用户本机试玩确认建筑碰撞贴合度、海面摇晃与无船下潜手感、以及六扇时光门昼夜观感（预览命令：`npm run build; node scripts/serve.mjs --port=5180`）。

## 2026-11-27 · 1 月 1 日六门手工关卡

- 原入口已接入两章专用玩法和四门专属机关。六关任务卡以 `tasks/cards/jan01-` 为前缀，事实、演绎范围和试玩地址见[1 月 1 日设计页](../days/0101.md)。
- 本机生产预览在 [5190 端口](http://127.0.0.1:5190/?date=0101)。独立无头验收覆盖正式与练习记录、两条折页和放飞路线、两翼射门、旧收藏、首胜及回港位置。[验收报告](../../tasks/reports/jan01-worlds.md) · [实机总览](../../qa/evidence/jan01-six-worlds.jpg)
- 待玩家确认画面与手感。先看印匣试纸的缺角提示与揭纸停留，再看花车迁塔的时机、竖屏落币的可读性和门将的重心变化。

## 2026-11-27（下午）· 凝露港水体与渲染重整（任务卡 [home-water-render](../../tasks/cards/home-water-render.md)）

- **帧图重写**（[pipeline.ts](../../src/home/render/pipeline.ts)）：每帧全场景绘制从约 13 次降到 3 次，分别是云全景分帧切片、一张共享平面反射（斜裁近平面，`REFLECT_MASK` 只画 1、4 层）和主 HDR MSAA 通道。不透明颜色与深度在第一块水体的 `onBeforeRender` 内拷贝；GTAO 改从深度重建法线；PMREM 复用并限频；着色器预热；静态合批；动态分辨率（EMA 0.035）。新增逐帧细节剔除：屏幕上小于 2.5 px 的物体隐藏，回到 3.2 px 再显示。镜像通道跳过整体位于水面下的物体、仅在 1 层的细小实例和镜像分辨率下小于 3.5 px 的物体。[graphics.ts](../../src/game/graphics.ts) 的反射档位已接回新通道。
- **史莱姆倒影修复**：镜像相机只开反射层，史莱姆所在的默认 0 层原先一像素都不画。现在调用 `reflectActor` 前临时开全部层。镜像目标是线性 HDR，史莱姆按显示范围着色，所以经 `actorRT` 做 Reinhard 往返：先映射到显示范围画史莱姆，再写回线性。已在镜像目标中逐像素确认：游泳时露出水面的部分会画出来，水下部分被裁掉。
- **统一水体**（[water-surface.ts](../../src/home/render/water-surface.ts)、[lake-water.ts](../../src/zones/lake-water.ts)、[fft-ocean.ts](../../src/home/render/fft-ocean.ts)）：海、湖、河、塘、水洼共用一套 `WaterShared` 着色，含深度色带、泡沫、闪烁和平面反射，平面反射缺失时回落屏幕空间反射，再回落天空。水洼改为噪声积水，边缘解析淡出，`uWet` 随天气湿度缓变，干燥时只剩湿石，不再是蓝色圆片。海岸接触泡沫改为 fbm 团块；焦散改用双采样旋转并加 mip 偏置，去掉了浅礁上的龟甲网纹。
- **海岸、湖岸与草地**（[island-coast.ts](../../src/world/island-coast.ts)、[terrain-mesh.ts](../../src/world/terrain-mesh.ts)、[grass-ism.ts](../../src/home/foliage/grass-ism.ts)）：去掉静态正弦焦散（网格感的来源）；沙滩加随时间进退的冲刷湿线，湖岸加拍岸湿带。草色降饱和、降荧光。草按距离分层：用 `aRank` 属性加分块 `mesh.count`，14–62 m 内密度降到 30%，超过 104 m 整块不画；草三角形从 4.3M 降到 1.8M。
- **调色**（[calibrated-params.ts](../../src/home/render/calibrated-params.ts)、[postprocess.ts](../../src/home/render/postprocess.ts)）：天空散射重新校准，GTAO 0.5，饱和度 1.08，起雾距离 42 m 改为 180 m，朝“清透绘本海岛”收敛。
- **性能（4K High，无头 RTX 4090）**：基线船上海面 p50 52 ms、p99 133 ms。空闲复测 `qa/evidence/home-perf-after.json` 为 14.4 / 18.2 ms（有一帧 34 ms）。同日再复测 `qa/evidence/home-perf-retest.json`：船上海面 p50 13.9、p99 17.4、最大 19.6、0 次超过 33 ms；出生广场 8.2 / 12、湖边 6.4 / 10、东岸 4.7 / 8.5、飞越 8.2 / 12.1；五处都是 3/3 全场景绘制，零报错。船上海面 p99 仍略高于 16.7 ms。1080p 低档、中档和手机视口的同轮结果在 `home-perf-1080p-low.json`、`home-perf-1080p-medium.json`、`home-perf-phone-low.json`。
- **验证**：`npm run check`、`npm test`（1549/1549，含新增 [home-water-render.test.ts](../../tests/home-water-render.test.ts)）、`npm run build` 通过。截图在 `qa/evidence/home-water-after-*`（干燥）、`home-water-wet-puddles-*`（湿水洼）、`home-water-after-slime-mirror-*`（湖中史莱姆），每处都有常规与贴地斜看两个角度。截图与性能脚本为 [qa-home-water.py](../../scripts/qa-home-water.py) 和 [qa-home-perf.py](../../scripts/qa-home-perf.py)。
- **卡点与注意**：
  - 船上海面受 CPU 和 draw call 限制（主通道约 1033 次、镜像约 390 次），p99 18.2 ms 略超 16.7 ms 目标，30 秒里有一帧 34 ms。下一步可以合批海舟与海洋生物，或把镜像改为隔帧更新。
  - 动态分辨率换档时会重建渲染目标，产生约 35 ms 的卡顿；目前只用慢 EMA 缓解，彻底解决要改成固定大小目标加视口。
  - 无头 GPU 有快慢两种状态，绝对值相差约 2 倍；机器上有其他程序占用 4090 时，测量也会大幅波动（傍晚复测时旧版与新版同样出现 p99 40–100 ms）。只看同一轮内的 A/B 对比。
  - `jiangnan.ts` 往着色器注入 `#include <tonemapping_fragment>`，现在已不起作用；该文件不在本卡范围内，未改。
- **下一步**：等用户本机试玩，确认水色、浪花、水洼和草色的观感，以及 4K 下是否还有掉帧。

## 2026-11-27 · 凝露港家园体验与渲染精修（时光门/雾效/海岸入海/海底后处理与海洋生物/海舟垂钓下潜/蘑菇跳床/建筑与风车地形）

- **1. 时光门防闪烁、移除顶部浮牌、下调交互提示高度 + 轻量风格化雾效**：
  - [pipeline.ts](../../src/home/render/pipeline.ts)：在半分辨率 GTAO 法线通道中自动剔除 `Sprite`、透明/无深度写入材质与 `alphaTest` 植被片，根治时光碎片深色方形黑框、时光门 GTAO 闪烁与远景树叶发脏问题；渲染前钳制 `camera.near >= 0.14` 恢复 3.5× 深度缓冲精度。
  - [portals.ts](../../src/home/portals.ts)：消除拱心石与横梁（`z = ±0.25`）及柱础/台座间的共面重叠，去除门面 8 Hz 噪点，并移除 6 扇门顶部受雾遮挡的 3D 浮牌。
  - [game.ts](../../src/game/game.ts)：将时光门接近时的 `[F]` 提示锚点从 `3.05m` 下调至 `1.25m`（史书台 `1.45m`、一般交互点 `+0.95m`），贴合低矮史莱姆自然视线。
  - [postprocess.ts](../../src/home/render/postprocess.ts)、[garden-stage.ts](../../src/home/garden-stage.ts)、[calibrated-params.ts](../../src/home/render/calibrated-params.ts)：新增 `42m` 起雾距离与陆地远树雾上限，显著减轻晴/雨/雾天雾效与 GTAO 脏感，保持清新明快的风格化通透画面。
- **2. 平滑海岸斜坡入海、海底碰撞、水上水下后处理、预设海洋生物与深海海舟（垂钓 + 按深度下潜）**：
  - [island-coast.ts](../../src/world/island-coast.ts)、[terrain-mesh.ts](../../src/world/terrain-mesh.ts)、[home-world.ts](../../src/world/home-world.ts)、[expansion.ts](../../src/world/expansion.ts)：统一内陆与海岸边界草色、微纹理及解析连续法线，消除硬直海岸接缝；构建平滑 C1 入海斜坡与 4 条外围海岸/海底碰撞带（`buildCoastalCollisionSurfaces`）及外海浮力域（`buildOceanFluidVolumes`），扩充可行走/下潜边界至 `±72m`、`y ∈ [-24, 65]`，走入深海不掉出不重置。
  - [postprocess.ts](../../src/home/render/postprocess.ts) & [fft-ocean.ts](../../src/home/render/fft-ocean.ts)：新增水下 HDR 后处理（光谱吸收、动态海底焦散、水下丁达尔光束、微浮游光点与水波折射）以及双面海面水下斯涅尔之窗（Snell's Window）与全内反射。
  - 新增 [ocean-life.ts](../../src/home/ocean-life.ts) 与 [ocean-adventure.ts](../../src/home/ocean-adventure.ts)（样式见 [ui.css](../../src/ui/ui.css)）：在近海礁台预设海带、珊瑚与 28 只常驻海洋生物（小丑鱼、蓝倒吊、绿海龟、海月水母、蝠鲼、深海灯笼鱼）；游至深海弹出召唤海舟提示，登船后支持 `WASD` 划行、`F` 星露谷式海上垂钓、`C` 潜入海底（`空格` 上浮 / `C`/`Shift` 下潜），下潜时根据距水面实时深度在史莱姆周围程序化生成阳光浅海/珊瑚中层/幽蓝深海对应海洋生物。
- **3. 蘑菇跳床 5 倍冲天弹跳 + 修复“拆开”建筑与压平风车底座山丘**：
  - [park.ts](../../src/zones/park.ts)：蘑菇弹跳竖直初速由 `9.5` 提升至 `23.5 m/s`（约 5.5× 腾空高度）并放宽触发窗口与挤压弹性动画；为风车前平台补齐落地石砌台基。
  - [map.ts](../../src/world/map.ts)：将风车公园 `(20, 64)` 尖顶土丘改为 `r ≤ 4.6m` 水平平顶台地，使风车与前甲板严丝合缝坐落在平地上。
  - [model-pack.ts](../../src/home/model-pack.ts) & [garden-regions.ts](../../src/home/garden-regions.ts)：修补 `build-teahall` 墙顶与屋檐间 `0.21m` 镂空缝及 `pack-pavilion` 檐口接缝，并为全部实体建筑 GLB 自动补齐内缩石砌落地基础裙边防止斜坡悬空；微调风车旁茶舍坐标避让石阶。
- **4. 原神/鸣潮式明亮通透风格化渲染升级**：
  - [postprocess.ts](../../src/home/render/postprocess.ts)：替换为保留明快蓝天与翠绿饱和度的风格化 Filmic 色调映射曲线，新增软阈值 RGB HDR Bloom（太阳/云缘/水光/碎片光晕）、暖阳冷影色温分离、智能鲜明度（Vibrance）与微对比清晰度；调整自动曝光测光权重避免亮天空拉暗地面。
  - [atmosphere.ts](../../src/home/render/atmosphere.ts)、[clouds.ts](../../src/home/render/clouds.ts)、[pipeline.ts](../../src/home/render/pipeline.ts)、[calibrated-params.ts](../../src/home/render/calibrated-params.ts)：提升天蓝冷色半球补光（`hemiIntensity: 0.64`）、海面天光反弹与 IBL 环境反射，调清天顶蔚蓝渐变并提亮体积云白度对比。
  - [terrain-mesh.ts](../../src/world/terrain-mesh.ts)、[grass-ism.ts](../../src/home/foliage/grass-ism.ts)、[climate-material.ts](../../src/home/climate-material.ts)、[park.ts](../../src/zones/park.ts)、[bamboo-ism.ts](../../src/home/foliage/bamboo-ism.ts)、[pbr-materials.ts](../../src/home/render/pbr-materials.ts)：将草坪、草叶、树冠与竹林从偏灰橄榄色升级为明快清透的阳光翠绿/暖金高光，抬高草根 AO 避免暗沉。
- **5. 参考 `crazytoolsteam/ThreeJSAI` 开源案例的草地、三层地形、海岸过渡、实时倒影与垂钓精修**：
  - **调研核实**：`@zavrenn` 的 `Stillwater`（`stillwater.zavrenn.chatgpt.site` 返回 401）与 `Pine & Parcel` 未公开源码；重点拆解了 `ThreeJSAI/showcases` 中直接相关的开源项目 **`dedekpo/stylized-scene`**（WebGPU/TSL 三层 UE 风格路肩过渡、不翻转天空法线草、草地冠层 AO）与 **`Humpalumps/Ultra-Water`**（mipmap 平面反射、沙滩波纹法线、3D 岩壁噪声）。
  - **修复出生点广场异常融合**（[jiangnan.ts](../../src/home/jiangnan.ts)、[terrain-mesh.ts](../../src/world/terrain-mesh.ts)）：根治 `buildQuay` 着色注入顺序早于地形贴图叠加导致的“方形广场被染绿 + X 形石板路穿插”问题；广场改为在 `// __TERRAIN_SPLAT_END__` 后独立绘制暖色灰岩条石，并清零半径 `9.55m` 内的交叉道路权重。
  - **三层 UE 风格 PBR 地形与 3D 法线倒角**（[terrain-splat.ts](../../src/home/render/terrain-splat.ts)、[terrain-mesh.ts](../../src/world/terrain-mesh.ts)）：所有道路采用「草地+冠层 AO → 踩踏暖土/苔藓路肩 → 高度混合 Voronoi 石板+缝隙 AO」三层过渡，接入 `uTurfNorm` / `uFlagNorm` / `uSandNorm` 世界空间法线扰动。
  - **风格化草地重构**（[grass-ism.ts](../../src/home/foliage/grass-ism.ts)）：9 叶弧形草簇、`normal` 与 `nonPerturbedNormal` 同步定向朝上（彻底消除双面黑草）、根部精确采样内陆地形顶点色并叠加冠层 AO、行进风浪高光与视角防锯齿增宽；野花改用正面朝上花瓣避免黑面。
  - **海岸零接缝 + 实时海面角色倒影 + 垂钓细节**（[island-coast.ts](../../src/world/island-coast.ts)、[harbor.ts](../../src/zones/harbor.ts)、[pipeline.ts](../../src/home/render/pipeline.ts)、[fft-ocean.ts](../../src/home/render/fft-ocean.ts)、[ocean-life.ts](../../src/home/ocean-life.ts)、[fishing-spot.ts](../../src/zones/fishing-spot.ts)、[ocean-adventure.ts](../../src/home/ocean-adventure.ts)）：使用逐顶点 `aCoastSand` 保证 `x=31` 边界与内陆着色逐位一致，叠加沙滩波纹法线、620 枚圆润鹅卵石、240 株香蒲芦苇与自然越界草皮，并限制海带高度防止穿出水面；新增半分辨率 mipmap 实时平面反射通道（含 `reflectActor` 映射流体史莱姆、海舟与岛屿）；码头与海舟垂钓补齐 3D 竹竿与浮漂双环涟漪。
- **验证与证据**：`npm run check`、`npm test`（**全量通过**）、`npm run build` 全通过；后台独立无头 Chrome 0 报错验证并留存 `qa/evidence/home-stylized-upgrade.jpg`、`qa/evidence/home-ocean-reflection-shore.jpg`、`qa/evidence/home-bright-stylized.jpg`、`qa/evidence/home-polish-*.jpg`。下一步待用户本机试玩确认画面、手感与是否借助本地 Blender/MCP 替换核心地标与码头资产。

## 2026-11-26 · 凝露港升级为“无限海域岛屿”（AAA 物理渲染管线 / 双级联 GPU FFT 海洋 / ISM 植被 / OKLCH 数学校准）

- **Phase 1（家园独立物理渲染底座，零侵入 `src/slime/`、`src/game/game.ts`、`src/level/stage.ts`）**：新增 [params.ts](../../src/home/render/params.ts)、[calibrated-params.ts](../../src/home/render/calibrated-params.ts)、[atmosphere.ts](../../src/home/render/atmosphere.ts)（Hillaire 2020 Transmittance / Multi-Scattering / Sky-View LUT）、[ibl.ts](../../src/home/render/ibl.ts)（实时天空 PMREM IBL + 海面/地表反弹 GI）、[pbr-materials.ts](../../src/home/render/pbr-materials.ts) 与 [pipeline.ts](../../src/home/render/pipeline.ts)，接入 [garden-stage.ts](../../src/home/garden-stage.ts) 与 [climate-material.ts](../../src/home/climate-material.ts) 雨雪粗糙度联动；`resolvedTarget` 以线性显示空间输出给 `SlimeCharacter.render()`，流体史莱姆零改动完美适配。
- **Phase 2（动态海岸 SDF + 双级联 GPU Stockham FFT 无限海洋）**：新增 [island-coast.ts](../../src/world/island-coast.ts)（动态 `256×256` 岛屿 SDF 与海底深度场 + 分层灰白岩崖/南港东湾沙滩/水下礁石群，随 `FrontierRenderer.sync()` 无限扩建实时外扩，零共面 Z-fighting）与 [fft-ocean.ts](../../src/home/render/fft-ocean.ts)（WebGL2 Ping-Pong Stockham Radix-2 IFFT 双级联 `180m / 31m` JONSWAP 频谱 + 径向 `2800m` CDLOD 网格 + Beer-Lambert 透底碧蓝吸收 + 浪峰 SSS + 贴岸碎浪与日光闪烁路径）；移除旧版硬直 `inland-skirt` 与 2D 远山环；修复 [lake-water.ts](../../src/zones/lake-water.ts) 镜湖倒影隐藏外海网格与切机位即时刷新。
- **Phase 3（AAA 级 ISM 植被系统）**：新增 [foliage-atlas.ts](../../src/home/foliage/foliage-atlas.ts)（`1024×1024` 四象限防黑边 Alpha 植被图集）、[grass-ism.ts](../../src/home/foliage/grass-ism.ts)（`24m×24m` 视锥剔除分块弧形 7 叶草簇 ISM，含行进风浪、史莱姆踩压弯折、距离淡出与逆光金边 SSS）、[tree-ism.ts](../../src/home/foliage/tree-ism.ts)（球面转移软法线 26 跨片阔叶冠与分层松针羽枝 ISM，100% 兼容 `tests/home-waterside.test.ts` 射线单测）与 [bamboo-ism.ts](../../src/home/foliage/bamboo-ism.ts)（常绿海岸竹林与崖缘蕨类 ISM），替换 [kit.ts](../../src/zones/kit.ts)、[forest.ts](../../src/zones/forest.ts) 并为 [harbor.ts](../../src/zones/harbor.ts) 补齐草坡与竹林。
- **Phase 4（体积云与电影级 HDR 后处理）**：新增 [clouds.ts](../../src/home/render/clouds.ts)（半分辨率 20 步 Beer-Powder + 双瓣 HG 光线步进体积云）、[gtao.ts](../../src/home/render/gtao.ts)（Jimenez 2016 半分辨率 GTAO + 深度双边降噪）、[postprocess.ts](../../src/home/render/postprocess.ts)（Multi-Bounce AO + 高度指数体积雾/大气透视/太阳散射 + GPU Log-Luminance 自动曝光 + UE Local Exposure 局部色调映射 + AgX Filmic）；扩展 [graphics.ts](../../src/game/graphics.ts) 四档画质分级，并支持 `?tune=1` 实时物理调参浮层。
- **Phase 5（Steps 4–8 数学驱动 OKLCH 最小二乘校准闭环）**：新增 [oklch.ts](../../src/home/render/oklch.ts)、[targets.json](../../qa/calibration/targets.json) 与 [calibrate-home.py](../../scripts/calibrate-home.py)，实机跑通 2 轮完整雅可比 Levenberg-Marquardt 拟合（`RMSE_OKLCH: 0.2024 → 0.1880`），参数自动写回 `calibrated-params.ts`，并支持日后向 `qa/references/` 放入自定义参考帧一键重拟合。
- **验证与证据**：`npm run check`、`npm test`（**1,542 / 1,542 PASS**，含新增 [home-ocean-pipeline.test.ts](../../tests/home-ocean-pipeline.test.ts) SDF/Stockham IFFT/ISM 几何/OKLCH 与 LM 求解器单测）、`npm run build`、`npm run catalog:check` 全通过；后台独立无头 Chrome（RTX 4090，1280×720 High 档，0 报错）测得均值 **12.77 ms/帧（~78 FPS）**，流体史莱姆网格正常生成（6,972 顶点）且动态扩建海岸重算通过。多机位与校准证据已存至 `qa/evidence/home-ocean-overview.jpg`、`qa/evidence/home-ocean-calibration.jpg`、`qa/evidence/home-ocean-expanded-coast.jpg`。下一步待用户本机试玩确认画面、海浪节奏与手感（可运行 `npm run build && node scripts/serve.mjs --port=5180` 打开 `http://127.0.0.1:5180/` 或加 `?tune=1` 实时微调）。

## 2026-11-25 · 家园长线玩法重构（活的 POI 加工链 / 绘本轻体素建造 / 稀兽遭遇与牧场 / 星露谷进阶垂钓 / 时光博物苑）

- **Phase 1（活的 POI、手工加工链与时光博物苑）**：新增 [artisan.ts](../../src/life/artisan.ts)、[museum.ts](../../src/life/museum.ts)、[poi-visuals.ts](../../src/home/poi-visuals.ts)，扩充 [catalog.ts](../../src/life/catalog.ts)、[cooking.ts](../../src/life/cooking.ts) 与 [build-catalog.ts](../../src/home/build-catalog.ts)。水磨坊、炒茶坊、酿造桶、窑烤面包房、蜂箱（周边 9m 花卉定蜜种）、腌渍缸、织布机支持 20 套 2.5–4× 价值手工加工与元素挥砍/按 F 主动加速出金标；新增露天温泉、观星授时台、乘风热气球台、传送风铃柱、时光博物苑展台；食谱扩至 24 道并接入 15 分钟生活 Buff；新增「凝露港·时光博物苑」6 大展厅捐献与永久港湾增益。
- **Phase 2（绘本风轻体素 / 榫卯积木建造）**：新增 [voxel-catalog.ts](../../src/home/voxel-catalog.ts)（24 款江南绘本与历史主题积木、8 色染色、3 套内置蓝图）、[voxel-mesher.ts](../../src/home/voxel-mesher.ts)（Chunk 面剔除 + 2D Greedy Meshing 零共面 Z-fighting + 3D AABB 碰撞盒自动合并 + 闭合木栅栏牧场自动识别）与 [voxel-engine.ts](../../src/home/voxel-engine.ts)（贴面叠高、Shift 直线拉墙、Alt 吸管、撤销重做、自定义蓝图保存与四季雨雪着色），挂载至 `V` 键「🧱积木」工坊，零改动 `src/slime/`。
- **Phase 3（稀有动物生态遭遇与牧场养殖）**：新增 [ranch.ts](../../src/life/ranch.ts) 与 [ranch-runtime.ts](../../src/home/ranch-runtime.ts)，按季节/天气/时段/历史日生成野外发光稀兽遭遇，支持按 C 潜行/元素共鸣/投喂驯服解锁收养；牧场容量结合牧舍/鹿苑与玩家自建体素围栏牧场自动叠加，支持每日轻抚喂食、亲密度成长、每日产奶/蛋/绒/松露/温泉露及宠物跟随散步；[critter-field.ts](../../src/zones/critter-field.ts) 野外小动物升级为多部件绘本造型。
- **Phase 4（星露谷进阶垂钓、生态鱼塘与每日史事联动）**：升级 [fishing.ts](../../src/life/fishing.ts) 与 [fishing-spot.ts](../../src/zones/fishing-spot.ts) 至 4 大水域、28 种鱼类（含 4 条四季鱼王）、3 阶钓竿、4 种鱼饵、5 种鱼类游动 AI 动态追鱼滑块与水中打捞宝箱（100% 兼容原有经典张力单测）；新增 [fishpond.ts](../../src/life/fishpond.ts)（活鱼繁育、心愿扩容、鱼籽与河珠产出）与 [daily-history-link.ts](../../src/life/daily-history-link.ts)（每日史事风物祝福 + 灯塔潮汐历史漂流瓶）。[life-ui.ts](../../src/ui/life-ui.ts) 升级为 5 页签手账（手账/博物苑/稀兽牧场/工坊集市/全图鉴）。
- **验证与多机位视觉证据**：`npm run check`、`npm test`（**1,538 / 1,538 PASS**，含新增 [home-longterm-systems.test.ts](../../tests/home-longterm-systems.test.ts) 全四期测试与零共面重叠几何断言）、`npm run build`、`npm run catalog:check` 全通过；后台独立无头 Chrome 0 报错验证流体角色、66 块轻体素、1 座自动识别围栏牧场与 8 座活的 POI，留存俯瞰、贴地斜看特写及三套 UI 实景图至 `qa/evidence/home-longterm-*.jpg`。待用户实机试玩确认画面、手感与节奏。

## 2026-11-25 · 镜湖、河道与家园结构修整

- 家园水面接入 Three.js 的 Water2 着色器，使用自制法线、折射场景和包含角色的镜像。镜湖、河道与江南扩建荷塘使用同一材质。入水按速度激起薄水冠、透明飞滴和局部波前，移动才产生尾波。
- 锦鲤在镜湖与荷塘活动，溪鳟在河道游动。首次身体接触登记农鱼图鉴，独立存档重进已核对两种鱼。扩建荷塘的水位、游鱼和圆形物理水域一起随地块增减。
- 晴日保留蓝天、远山和秋日金绿分色。树干伸入主冠，围栏横杆连接两端实际地面高度。月洞门侧墙、廊桥分段桥板、开放建筑和树干采用结构碰撞。实景射线核对了门洞、侧墙和树干旁的空地，廊桥三处桥面支撑高度与可见网格误差均小于 1 毫米。
- 独立版本 `codex/waterside-polish` 通过类型检查、1,533 项测试与生产构建。在独立 Chrome、RTX 4090、800×480 高画质下，同一栈桥机位预热后 21 帧的中位耗时从 8.2 ms 到 8.3 ms。固定相机与时间切换角色倒影，308 个像素的 RGB 最大通道差超过 8。最终画面与手感待玩家试玩。
- [水面同机位对照](../../qa/evidence/home-waterside-dock-comparison.jpg) · [实际入水动图](../../qa/evidence/home-waterside-entry.webp) · [树干近景](../../qa/evidence/home-waterside-after-trunk.jpg) · [侧视](../../qa/evidence/home-waterside-after-side.jpg) · [扩建荷塘](../../qa/evidence/home-waterside-expanded-pond.jpg) · [任务卡](../../tasks/cards/home-waterside.md)

## 2026-11-25 · 软体化伞与全套表情

- 主体与高空自然返回的分身使用已有流体粒子舒展为六瓣伞面，外缘下垂，内侧拱起。现有属性折射、颜色、高光、表情及共享几何的阴影和倒影沿用同一身体。连续开合保留原有输入、回收和下降限速。
- 14 种神态共用圆润眼形、柔和脸颊与渐变嘴形，加入滑翔和鱼咬钩时的惊喜。二段跳、微笑眯眼、安静闭眼、委屈泪珠与单眼俏皮均已在生产构建中取样。事件优先级决定何时打断或恢复日常神态。
- 类型检查、1,529 项自动测试和生产构建均通过。常规与高画质测试比较了软体连通性、展开宽度、中心厚度与收拢状态。独立无头 Chrome 实际按空格开合、空中换属性并落地，核对全部 14 种神态与六属性。美术效果待玩家试玩。[任务卡](../../tasks/cards/slime-glide-form.md) · [空中实录](../../qa/evidence/slime-face-glide.webp) · [表情一览](../../qa/evidence/slime-face-expressions.jpg) · [展开过程](../../qa/evidence/slime-glide-form.jpg)

## 2026-11-25 · 家园接触效果与每日探索

- 火属性使用有上升、摆动和消散过程的独立粒子，雷属性按实时脚底接触生成分支电弧。两者均跳过湿痕图集和墙面留痕。其余元素贴墙攀爬时，可在墙面看到随时间消退的接触痕迹。
- 雨丝、水圈和溅起的水珠共用落点。镜湖、河面和积水引用实时流体网格绘制倒影。房屋按可见表面深度遮挡背景轮廓。水属性改为蓝色，风属性使用原水属性的淡绿色透光参数。旧档圆球转换为钟型，8 键进入天气时间面板。
- 六扇门每门每日首胜 8 贝壳，12 枚碎片各 3 贝壳。独立浏览器验证了实际购买扩建、在新地块拾取、重进保留账目与点位。日期使用北京时间，修改天空时刻不影响奖励刷新。
- 类型检查、1,526 项自动测试与生产构建通过。
- 后台实景验证了火、雷在移动时均为零地面留痕，起跳后电弧消失。房屋遮挡对照中，墙后测试物没有改变墙面采样区的像素，隐藏墙体后同区出现 458 个明显变化像素。镜湖同机位切换角色倒影后，脸和身体下缘均有可辨差异。常规与侧面机位均已留存。最终美术与手感待玩家试玩。[任务卡](../../tasks/cards/home-contact-rewards.md) · [雷电实景](../../qa/evidence/home-feedback-volt.jpg) · [火焰实景](../../qa/evidence/home-feedback-fire.jpg) · [雨滴落点](../../qa/evidence/home-feedback-rain-water.jpg) · [贴墙](../../qa/evidence/home-feedback-wall.jpg) · [贴墙侧视](../../qa/evidence/home-feedback-wall-side.jpg)

## 2026-11-25 · 北京时间四季与动态天气

- 在独立家园场景内新增四季、江南纬度的近似日照、昼夜天空、双层云、雾、雨雪、彩虹、湿润与积雪着色。原生建筑、建造预览和玩家放置的同款模型共用材质响应。
- 标题页与暂停菜单可切换自动天气或六种手动天气。自动天气由北京时间确定，历史日期参数用于展出章节。自制天空与气象渲染继续使用项目原有 Three.js 引擎。
- 类型检查、生产构建与 1,523 项测试通过。生产版无头回归通过六门往返、五处钓点、扩建、建造与旧档迁移。
- 季界测试覆盖北京时间零点、闰日、跨时区模拟；无头 Chrome 在美国西海岸时区验证 11 月 30 日到 12 月 1 日在线换季、设置重进与菜单切换。美术与手感待用户试玩。[任务卡](../../tasks/cards/home-climate.md) · [四季实景](../../qa/evidence/home-climate-seasons.jpg) · [雨后彩虹](../../qa/evidence/home-climate-rainbow.jpg) · [夜景](../../qa/evidence/home-climate-night.jpg)

## 2026-11-25 · 凝露港家园独立重建试玩版

- 原版工作区已备份至 GitHub，分支和标签均指向 `146c05d4042f61242fa811468a7e9aa11af5930f`。[可回退标签](https://github.com/Mahongzuo/SlimeFableWeb/tree/backup-before-jiangnan-20261125)
- 新版分支为 `codex/jiangnan-home`。家园从独立河谷场景启动，使用《林栖》自制模型、区域布局和道路数据。出生书埠、水巷钓场、风车公园、梯田农场、镜湖、松果林已接回原有玩法。
- 按 V 进入建造。可接铺原生岸路、选取和移动农床、整组预览并放置小院，也可在本次会话中撤销和重做。旧存档随新版地形首次就位，收藏、作物和设施继续引用原 ID。
- 当前等待用户试玩定稿，重点看出生视线、分区间的步行体验、建筑密度、晴雨和彩虹效果。[玩法与验收记录](../../tasks/reports/jiangnan-home.md) · [家园六处实景](../../qa/evidence/jiangnan-home-regions.jpg)

## 2026-11-24 · 第二阶段 Q1（1–3 月）1/2 号门「岁月拾光」130 关焕新收官！（1–3 月 91/91 天清除 125 关凑数条目，累计 183/366 天达成 1 号门中国 · 2 号门海外）

- **1–3 月全量焕新（移除 125 个凑数关 + 新增 130 个 `chronicle` 关，保留全部既有非凑数原关）**：
  - [chronicle-january.ts](../../content/chronicle-january.ts)（**39 关**：26 中 + 13 外，移除 1 月 37 个凑数关，`17.34 KB gzip`）；
  - [chronicle-february.ts](../../content/chronicle-february.ts)（**49 关**：28 中 + 21 外，含闰日 `0229-2008` 首都机场 T3，移除 2 月 47 个凑数关，`23.33 KB gzip`）；
  - [chronicle-march.ts](../../content/chronicle-march.ts)（**42 关**：26 中 + 16 外，移除 3 月 41 个凑数关，`20.64 KB gzip`）；
  - [registry.ts](../../content/registry.ts) 支持将既有中国史原关（`0104-1951` 史铁生、`0116-1885` 周作人、`0308-1958` 陈锦城、`0310-1924` 金庸、`0319-1939` 东方白、`0320-1881` 章士钊）无损提位至 1 号门，保留全部原链接与存档键；
  - 130 关史料与直达目录归档至 [q1-chronicle-gates.md](../days/q1-chronicle-gates.md)。
- **全量指标与验收**：
  - 全项目达 **366 天、740 个 Web 历史章节、747 条历史记录、1,471 项固定模式挑战**，岁月拾光累计 **221 关**；
  - `npm run check`、`npm run catalog`、`npm run catalog:check`、`npm run build`（所有月度分包 13–23 KB gzip ≤ 60 KB）、`lint-content.mjs`（`lint: 通过`）全通过；
  - [chronicle.test.ts](../../tests/chronicle.test.ts)（221 关 × 40 种子 = 8,840 局仿真）与 [depth-surfaces.test.ts](../../tests/depth-surfaces.test.ts)（221 关顶视+斜视双角度单面共面检测）及全套 `npm test` 全部通过；
  - 无头 Chrome 抽验 6 个代表新关（`0107-2003`、`0116-1605`、`0201-1944`、`0213-1633`、`0301-138`、`0313-1084`）均 `fluid: True`、`done: True`、`errors: []`，多角度证据归档至 `qa/evidence/chronicle-*.jpg`。
- **下一步**：继续推进 **第二阶段 Q2（4–6 月，清理 131 个凑数关：4 月 43 + 5 月 48 + 6 月 40）**，随后收官 **Q3（7–9 月，清理 135 个凑数关，完整保留 `0815-1920` 等手工关）**。

## 2026-11-24 · 10–12 月 1/2 号门「岁月拾光（chronicle）」全量 91 关收官！（全年 366 天双历史门全覆盖，Q4 92/92 天 1 号门中国 · 2 号门海外）

- **全量 91 关补齐（85 关中国史插入 1 号门 + 6 关海外史补入 2 号门）**：
  - [chronicle-october.ts](../../content/chronicle-october.ts)（**31 关**：30 中 + 1 外，`13.46 KB gzip`）；
  - [chronicle-november.ts](../../content/chronicle-november.ts)（**29 关**：28 中 + 1 外，保留 `1112` 原 1 中 4 外不动，`1116-1974` 阿雷西博与 `1123-1963` 神秘博士自动顺移 2 号门原链接/存档零改动，`13.09 KB gzip`）；
  - [chronicle-december.ts](../../content/chronicle-december.ts)（**31 关**：27 中 + 4 外，`14.75 KB gzip`）；
  - 核心模板、8 主题、12 座可动地标与运行时 `chronicle` 分包仅 **`15.78 KB gzip`**，完整 91 关史料表归档至 [q4-chronicle-gates.md](../days/q4-chronicle-gates.md)。
- **全量指标与验收**：
  - 全项目达 **366 天、735 个 Web 历史章节、742 条历史记录、1,471 项固定模式挑战**！
  - `npm run check`、`npm run catalog`、`npm run catalog:check`、`npm run build`、`lint-content.mjs`（`lint: 通过`）全通过；
  - [chronicle.test.ts](../../tests/chronicle.test.ts)（91 关 × 40 种子 = 3,640 局全模式仿真 + 92/92 天门位中外与零重复校验）与 [depth-surfaces.test.ts](../../tests/depth-surfaces.test.ts)（全部 91 关顶视+斜视双角度共面检测）及全套 1,575 项单测全绿；
  - 无头 Chrome 累计实机抽检 12 个代表关（含 `1001/1010/1015/1022/1105/1116/1123/1129/1204/1205/1213/1231`）与 `1015` 凝露港均 `fluid: True`、`done: True`、`errors: []`，证据归档于 `qa/evidence/chronicle-*.jpg`。
- **下一步（按用户选定的选项 2 继续推进）**：1–9 月中已统计出 **391 个公开数据集凑数关**（1 号门 198 关 + 2 号门 193 关，来自纽约爱乐/MoMA 入藏/F1 圈数/NASA 日月食）。待用户确认节奏后按月（1 月 → 9 月）逐步升级替换为「1 号门中国历史 · 2 号门海外经典历史」（保留 `0815-1920` 等手工关与优质原关）。

## 2026-11-24 · 10–12 月 1/2 号门「岁月拾光（chronicle）」Phase 1 底座与 4 个代表样板关完成（1 号门中国 · 2 号门海外）

- **架构与底座**：
  - 新增纯数据轻量程序化模板 [chronicle.ts](../../src/templates/chronicle.ts)（支持 `parkour` 轻跑酷、`gather` 庭院搜集、`relay` 分身连线、`glide` 乘风滑翔巡礼 4 种模式，严格非重叠地面分片防闪烁，内建 `validateChronicle` 40 种子校验）；
  - 新增 8 套程序化场景主题 [chronicle.ts](../../src/themes/chronicle.ts) 与 12 座参数化可动地标 [chronicle-landmarks.ts](../../src/themes/chronicle-landmarks.ts)（`InstancedMesh` 批处理 + Canvas 时代匾额，完整运行时含全部 8 主题 12 地标仅 **`15.76 KB gzip`**）；
  - 新增统一运行时 [chronicle.ts](../../src/level/chronicle.ts) + [chronicle.css](../../src/level/chronicle.css)，沿用凝露港原版 `SlimeCharacter` 流体表面与元素 HUD，途中按进度浮现 3 条「史事微笺」让玩家边玩边了解历史。
- **Phase 1 首批 4 个代表样板关**（[q4-chronicle-gates.md](../days/q4-chronicle-gates.md)）：
  - `1001-1890`（2 号门 · 海外 · `relay` · 优胜美地国家公园设立，原 `design` 升级为 `web`，保留 `1001-1949` 1 号门）；
  - `1015-2003`（1 号门 · 中国 · `parkour` · 神舟五号首次载人飞行，既有 `1015-1997` 自动顺移 2 号门）；
  - `1129-2022`（1 号门 · 中国 · `gather` · 中国传统制茶技艺列入非遗，既有 `1129-1972` 自动顺移 2 号门）；
  - `1213-1642`（2 号门 · 海外 · `glide` 严肃静谧无计时 · 塔斯曼首望新西兰南岛海岸，保留 `1213-1937` 1 号门）。
- **全量验证与多机位证据**：
  - `npm run check`、`npm run catalog`、`npm run catalog:check`（366 天、648 个 Web 章节、655 条历史记录、1,471 项固定模式）、`npm run build`、`lint-content.mjs`（`lint: 通过`）全部通过；
  - `npm test` **1,575 / 1,575 PASS**（含新增 [chronicle.test.ts](../../tests/chronicle.test.ts) 40 种子全模式仿真与 [depth-surfaces.test.ts](../../tests/depth-surfaces.test.ts) 顶视/斜视双角度单面共面回归）；
  - 独立无头 Chrome（[qa-chronicle.py](../../scripts/qa-chronicle.py)）对 4 关 + `1015` 凝露港完成消幕后常规/贴地斜看/终场三机位截图并全部 0 报错通过（`qa/evidence/chronicle-*.jpg`）。
- **下一步**：待用户试玩 4 个样板关并确认画面、手感与节奏；确认后按 Phase 2（10 月 29 关）→ Phase 3（11 月 28 关）→ Phase 4（12 月 30 关）铺满全部剩余 87 关，达成 10–12 月 92/92 天「1 号门中国 · 2 号门海外」。

## 2026-11-24 · 全年 366 天四扇门大满贯收官！（十一月 120 关 + 十二月 124 关全部补齐，中国：海外 = 3：1）

- **十一月全月补齐（30 天 / 120 关）**：新增 [november-four-gates.md](../days/november-four-gates.md)、[november-pilots.ts](../../content/november-pilots.ts)（`42.16 KB gzip`）及 [november-defense.ts](../../src/templates/november-defense.ts)、[november-match.ts](../../src/templates/november-match.ts)、[november-skirmish.ts](../../src/templates/november-skirmish.ts)、[november-rpg.ts](../../src/templates/november-rpg.ts)（新增 118 关，完整保留 `1116` 三号门阿雷西博塔防与 `1123` 四号门神秘博士三消及二号门往期投射/试炼原存档键；全月 90 中国 + 30 海外 = 3 : 1，保留原 34 个十一月 Web 章节）。
- **十二月全月补齐（31 天 / 124 关）**：新增 [december-four-gates.md](../days/december-four-gates.md)、[december-pilots.ts](../../content/december-pilots.ts)（`48.23 KB gzip`）及 [december-defense.ts](../../src/templates/december-defense.ts)、[december-match.ts](../../src/templates/december-match.ts)、[december-skirmish.ts](../../src/templates/december-skirmish.ts)、[december-rpg.ts](../../src/templates/december-rpg.ts)（全月 93 中国 + 31 海外 = 3 : 1，保留原 31 个十二月 Web 章节）。
- **全年大满贯总指标**：全年 **366 天（含闰日 0229）、644 个 Web 历史章节、652 条历史记录、1,471 个固定模式挑战**全部贯通！全部非豁免分包均严格 ≤ 60 KB gzip（各月单模板 `2.2–6.7 KB gzip`）。
- **全量验证与消幕后视觉证据**：
  - `npm run catalog`、`npm run catalog:check`、`npm run check`、`npm run build`、`lint-content.mjs`（`lint: 通过`）全部通过；
  - `npm test` **1,572 / 1,572 PASS**（0 失败，覆盖全年 366 天 × 40 种子全模式仿真、全 644 章节与全部特例回港门校验）；
  - 无头 Chrome 在消幕后（`stage.time >= 2.0`，`uFade = 1.0`）完成 11 月 8 关 + `1116`/`1123` 港口验证（`qa/evidence/nov-full-*.jpg`）与 12 月 8 关 + `1231` 除夕港口验证（`qa/evidence/dec-full-*.jpg`），全部 0 报错、清晰无白幕。
- **下一步（进入“后优化”阶段）**：按用户规划，全 366 天基础闭环已完成，后续可集中发力**场景视觉差异化与关卡玩法特色升级**（例如按题材动态生成标志性 3D 剪影地标、差异化场地材质/天空盒/天气粒子、扩充塔防/交火/RPG 机关与敌人变体等）。

## 2026-11-24 · 九月全月 30 天四扇门补齐（新增 120 关，中国：海外 = 3：1）

- **九月设计总表与注册**：新增 [september-four-gates.md](../days/september-four-gates.md) 与 [september-pilots.ts](../../content/september-pilots.ts)（含 9 月 1 日至 30 日全部 **120 关**，严格按每日 3 关中国历史 + 1 关海外历史编排，总计 **90 关中国 + 30 关海外 = 3 : 1**；全带权威 `https://` 史料，且与九月既有 60 个历史章节及全年其他月份零重复）。连同工作区中同步合入的十月，**一至十月连续 305 天**固定模式门已全部贯通，全项目现含 **366 天、644 个 Web 章节、1,229 个固定模式挑战**。
- **四套九月模板与自动分包**：新增 [september-defense.ts](../../src/templates/september-defense.ts)（5.35 KB gzip）、[september-match.ts](../../src/templates/september-match.ts)（6.15 KB gzip）、[september-skirmish.ts](../../src/templates/september-skirmish.ts)（6.01 KB gzip）、[september-rpg.ts](../../src/templates/september-rpg.ts)（3.98 KB gzip），`september-pilots` 为 40.51 KB gzip，全部非豁免 chunk 均严格 ≤ 60 KB gzip。
- **全量验证与消幕清晰版实机证据**：`npm run catalog`、`npm run catalog:check`、`npm run check`、`npm test`（**1,391 / 1,391 PASS**，含 1–10 月全量 40 种子模拟）、`npm run build`、`lint-content.mjs`（`lint: 通过`）全通过；无头 Chrome 在进场淡入完全结束后（`stage.time >= 2.0`，`uFade = 1.0`）抽验 8 个九月代表关（`0901` 京九铁路、`0925` 北京大兴国际机场、`0914` 中国首封电子邮件、`0925` 中国天眼启用、`0923` 广深港高铁动感号、`0930` 杭州亚运百金、`0905` 旅行者 1 号、`0923` 笔尖上的海王星）及 `0925` 凝露港六门 0 报错，清晰无白幕截图已归档至 `qa/evidence/sept-full-*.jpg` 与 `qa/evidence/sept-full-spotcheck.json`。全年剩余最后两个月：**11 月**（需注意保留 `1116` 塔防与 `1123` 三消及旧存档键）与 **12 月**。

## 2026-11-24 · 十月四门

10 月 31 天的 124 个主关已经接入港口、史书和收藏，逐日为三件中国史事和一件海外史事。新增 123 关。10 月 21 日五号门保留《风帆之间》，六号门默认进入《大渡河的蓄水刻度》，也能选择沿用原链接与收藏的《关原雾阵》。该日六号门两项挑战均返回本门。[逐日事实卡和试玩入口](../days/october-four-gates.md) · [验收与证据](../../tasks/reports/october-four-gates.md)

待用户试玩确认画面和手感。11 月和 12 月已有 34 和 31 个可玩历史章节，固定四门仍分别为 2/120 和 0/124。

## 2026-11-24 · 七月全月 31 天四扇门补齐（新增 124 关，中国：海外 = 3：1）

- **七月设计总表与注册**：新增 [july-four-gates.md](../days/july-four-gates.md) 与 [july-pilots.ts](../../content/july-pilots.ts)（含 7 月 1 日至 31 日全部 **124 关**，严格按每日 3 关中国历史 + 1 关海外历史编排，总计 **93 关中国 + 31 关海外 = 3 : 1**；全带权威 `https://` 史料，且与七月既有 62 个历史章节及全年其他月份零重复）。连同工作区中并行合入的六月与八月，**一至八月全 244 天**固定模式门已全部贯通，全项目现含 **366 天、644 个 Web 章节、986 个固定模式挑战**。
- **四套七月模板与自动分包**：新增 [july-defense.ts](../../src/templates/july-defense.ts)（5.45 KB gzip）、[july-match.ts](../../src/templates/july-match.ts)（6.71 KB gzip）、[july-skirmish.ts](../../src/templates/july-skirmish.ts)（6.08 KB gzip）、[july-rpg.ts](../../src/templates/july-rpg.ts)（4.35 KB gzip），`july-pilots` 为 43.25 KB gzip，全部非豁免 chunk 均严格 ≤ 60 KB gzip。
- **全量验证与消幕清晰版实机证据**：`npm run catalog`、`npm run catalog:check`、`npm run check`、`npm test`（**1,207 / 1,207 PASS**，含 1–8 月全量 40 种子模拟）、`npm run build`、`lint-content.mjs`（`lint: 通过`）全通过；无头 Chrome 在进场淡入完全结束后（`stage.time >= 2.0`，`uFade = 1.0`）抽验 8 个七月代表关（`0701` 香港回归、`0727` 北京中轴线、`0703` 中国天眼 FAST、`0707` 福建土楼、`0712` 刘翔洛桑 12.88、`0731` 潘展乐 46.40、`0721` 阿波罗 11 号登月、`0731` 阿波罗 15 号月球车）及 `0731` 凝露港六门 0 报错，清晰无白幕截图已归档至 `qa/evidence/july-full-*.jpg` 与 `qa/evidence/july-full-spotcheck.json`。下一步可继续推进 **9 月份**（或由用户实机试玩确认七、八月画面与手感）。

## 2026-11-24 · 八月全月四扇门

8 月 1–31 日的固定门位均已接通，共 124 关，每天三件中国史事和一件海外史事。新增 123 关；8 月 15 日保留安康号三消、旧存档键，以及二号门的往期投射与试炼。原有 62 个八月 Web 章节可继续从左侧两扇门进入。[逐日事实与试玩](../days/august-four-gates.md)

独立无头浏览器已逐一打开 124 个关卡页面，四种模式各抽一关操作至结算。八月三消有 30 组新编三幕棋盘，运河继续使用逐闸开放的棋盘。下一步由用户在实际设备确认画面、操作和复玩手感。[验收记录](../../tasks/reports/august-four-gates.md) · [8 月 15 日港口](http://127.0.0.1:5190/?date=0815)

## 2026-11-24 · 五月全月 31 天四扇门补齐（新增 124 关，中国：海外 = 3：1）与按月分包、塔防淡入步长修复

- **五月设计总表与注册**：新增 [may-four-gates.md](../days/may-four-gates.md) 与 [may-pilots.ts](../../content/may-pilots.ts)（含 5 月 1 日至 31 日全部 **124 关**，严格按每日 3 关中国历史 + 1 关海外历史编排，总计 **93 关中国 + 31 关海外 = 3 : 1**；全带权威 `https://` 史料且与五月既有 62 个历史章节及六月零重复）。连同工作区同步合入的六月，**一至六月全半年 182 天（728 扇模板门）**均已贯通，全项目现含 **366 天、644 个 Web 章节、739 个固定模式挑战**。
- **按月模板自动分包与塔防渲染修复**：
  - [vite.config.ts](../../vite.config.ts) 升级 `manualChunks` 规则，自动按月拆分 `*-pilots` 与 `(february..december)-(defense|match|skirmish|rpg)` 模板数据，`mode-match` 回落至 **29.55 KB gzip**、各月单模板仅 **2.3–6.6 KB gzip**，为下半年 7–12 月铺平体积上限；
  - [january-defense.ts](../../src/level/january-defense.ts) 将 `scene.stage.render(.016, ...)` 改为传入真实 `dt`，修复低帧率设备下进场 1.2 秒淡入被拉长的问题。
- **四套五月模板接入**：新增 [may-defense.ts](../../src/templates/may-defense.ts)、[may-match.ts](../../src/templates/may-match.ts)、[may-skirmish.ts](../../src/templates/may-skirmish.ts)、[may-rpg.ts](../../src/templates/may-rpg.ts) 并并入对应注册表；修复 `0512` 塔防 `station` 主题匹配 `alternate` 拓扑。
- **验证与清晰版实机证据**：`npm run catalog`、`npm run catalog:check`、`npm run check`、`npm test`（**1,019/1,019 PASS**，含 1–6 月 182 天 × 40 种子全模式仿真）、`npm run build`、`lint-content.mjs`（`lint: 通过`）全通过；无头 Chrome 在进场淡入完全结束后（`stage.time >= 2.0`，`uFade = 1.0`）抽验 8 个五月代表关（`0505` C919、`0515` 天问一号落火、`0511` 咸通九年敦煌雕版、`0522` 禾下乘凉梦、`0504` 武汉长江大桥、`0512` 银心黑洞、`0527` 金门大桥、`0531` 伦敦大本钟）与 `0515` 凝露港六门 0 报错，清晰截图归档至 `qa/evidence/may-full-*.jpg` 与 `qa/evidence/may-full-spotcheck.json`。下一步可无缝推进 **7 月份**（上半年 1–6 月已全部完成）。

## 2026-11-24 · 六月 30 天的四扇门已可试玩

六月共 120 个挑战。6 月 1 日至 30 日逐日校验，每天三件中国史事、一件海外史事。各关有独立来源、目标、收藏与存档键。港口按 3 号塔防、4 号三消、5 号分身交火、6 号战斗 RPG 排列。[六月完整试玩目录](../days/june-four-gates.md) · [6 月 4 日港口](http://127.0.0.1:5190/?date=0604)

独立无头 Chrome 已逐一加载 120 关并检查原版流体角色。6 月 1 日塔防和三消、6 月 4 日分身交火、6 月 30 日 RPG 各完成一次以上通关。下一步由用户在实际设备确认画面与手感。[任务卡](../../tasks/cards/june-four-gates.md) · [技术验收和截图](../../tasks/reports/june-four-gates.md)

## 2026-11-24 · 四月全月 30 天四扇门补齐（新增 120 关，中国：海外 = 3：1）

- **四月设计总表与注册**：新增 [april-four-gates.md](../days/april-four-gates.md) 与 [april-pilots.ts](../../content/april-pilots.ts)（含 4 月 1 日至 30 日全部 **120 关**，严格按每日 3 关中国历史 + 1 关海外历史编排，总计 **90 关中国 + 30 关海外 = 3 : 1**；全带权威 `https://` 史料且与四月既有 60 个历史章节零重复）。`vite.config.ts` 将 `april-pilots` 独立拆包（**35.76 KB** gzip），所有非豁免 chunk 均低于 60 KB gzip。全项目现含 **366 天、644 个 Web 章节、495 个固定模式挑战**。
- **四套四月模板接入**：新增 [april-defense.ts](../../src/templates/april-defense.ts)、[april-match.ts](../../src/templates/april-match.ts)、[april-skirmish.ts](../../src/templates/april-skirmish.ts)、[april-rpg.ts](../../src/templates/april-rpg.ts) 并并入对应月度模板注册表；全部通过 1–4 月共 121 天 × 40 种子全模式仿真验证。
- **验证与证据**：`npm run catalog`、`npm run catalog:check`、`npm run check`、`npm test`（**835/835 PASS**）、`npm run build`、`lint-content.mjs`（`lint: 通过`）全部通过；无头 Chrome 抽验 8 个四月代表关（`0401` 雄安新区、`0429` 天和核心舱、`0417` 法门寺秘色青瓷、`0420` 联合国中文日、`0425` 神舟十八号斑马鱼、`0430` 东海海上发射、`0423` 莎士比亚环球剧场、`0430` 高斯正十七边形）与 `0424` 凝露港六门 0 报错，截图归档至 `qa/evidence/april-full-*.jpg` 与 `qa/evidence/april-full-spotcheck.json`。下一步可按同样结构继续推进五月份（注意后续月份 `mode-match` 已达 44.07 KB gzip，五月起可将月度模板数据按月拆 chunk 或动态加载以持续稳控 ≤ 60 KB）。

## 2026-11-24 · 三月全月 31 天四扇门补齐（新增 124 关，中国：海外 = 3：1）

- **三月设计总表与注册**：新增 [march-four-gates.md](../days/march-four-gates.md) 与 [march-pilots.ts](../../content/march-pilots.ts)（含 3 月 1 日至 31 日全部 **124 关**，严格按每日 3 关中国历史 + 1 关海外历史编排，总计 **93 关中国 + 31 关海外 = 3 : 1**；全部带权威 `https://` 史料且与三月既有 62 个历史章节互不重复）。`vite.config.ts` 将 `march-pilots` 独立拆包（**34.41 KB** gzip），所有非豁免 chunk 均低于 60 KB gzip。全项目现含 **366 天、644 个 Web 章节、375 个固定模式挑战**。
- **四套三月模板接入**：新增 [march-defense.ts](../../src/templates/march-defense.ts)、[march-match.ts](../../src/templates/march-match.ts)、[march-skirmish.ts](../../src/templates/march-skirmish.ts)、[march-rpg.ts](../../src/templates/march-rpg.ts) 并并入对应月度模板注册表；全部通过 1–3 月共 91 天 × 40 种子全模式仿真验证。
- **验证与证据**：`npm run catalog`、`npm run catalog:check`、`npm run check`、`npm test`（**745/745 PASS**）、`npm run build`、`lint-content.mjs`（`lint: 通过`）全部通过；无头 Chrome 抽验 8 个三月代表关（`0301` 国博新馆、`0320` 鹊桥二号、`0314` 割圆木盘、`0320` 三星堆黄金面具、`0312` 海南一箭十八星、`0331` 北京奥运祥云圣火、`0307` 精武木人桩、`0331` 埃菲尔铁塔）与 `0320` 凝露港六门 0 报错，截图归档至 `qa/evidence/march-full-*.jpg` 与 `qa/evidence/march-full-spotcheck.json`。下一步可按同样结构继续推进四月份（维持中 3 : 外 1 配比）或根据用户试玩反馈精修特定日期。

## 2026-11-24 · 二月全月 29 天（含闰日）四扇门补齐（新增 116 关）

- **二月设计总表与注册**：新增 [february-four-gates.md](../days/february-four-gates.md) 与 [february-pilots.ts](../../content/february-pilots.ts)（含 2 月 1 日至 29 日全部 **116 关**，与二月既有 58 个历史章节互不重复、全带权威 `https://` 史料）；`vite.config.ts` 将 `february-pilots` 独立拆包（**29.6 KB** gzip）。全项目现含 **366 天、644 个 Web 章节、251 个固定模式挑战**。
- **多月日期适配**：将 `january-defense.ts`、`january-skirmish.ts`、`january-rpg.ts`、`january-match.ts` 中的抬头月日与纪念印样罗马月份改为按 `spec.day` 动态渲染，完整支持跨月份展示。
- **四套二月模板接入**：新增 [february-defense.ts](../../src/templates/february-defense.ts)、[february-match.ts](../../src/templates/february-match.ts)、[february-skirmish.ts](../../src/templates/february-skirmish.ts)、[february-rpg.ts](../../src/templates/february-rpg.ts) 并分别并入对应月度模板注册表，全部通过 60 天 × 40 种子自动模拟验证。
- **验证与证据**：`npm run check`、`npm test`、`npm run build`、`npm run catalog`、`npm run catalog:check`、`lint-content.mjs` 全通过；无头 Chrome 抽验 8 个二月代表关（含 `0203` 月球 9 号、`0204` 北京冬奥、`0211` LIGO 引力波、`0214` 暗淡蓝点、`0218` 毅力号、`0226` WorldWideWeb、`0210` 深蓝、`0229` 东京晴空塔）与闰日 `0229` 港口 6 扇时光门 0 报错，截图归档至 `qa/evidence/february-full-*.jpg`。下一步可按同样结构继续推进三月份或根据用户试玩反馈精修特定日期。

## 2026-11-24 · 一月全月 31 天四扇门（3/4/5/6 号门）全量补齐

- **内容与注册**：[january-pilots.ts](../../content/january-pilots.ts) 已按 [一月四扇门设计卡](../days/january-four-gates.md) 补齐 0102–0113、0115–0130 共 28 天 × 4 门 = **112 关**，连同 0101、0114、0131 原有 12 关，一月全月 31 天 **124 扇模板门** 全部可玩；全项目共 **366 天、644 个 Web 章节、135 个固定模式挑战**。
- **3 号门 · 塔防**（`src/templates/january-defense.ts`、`src/themes/january-defense.ts`、`src/level/january-defense.ts`）：在原 `parade` / `station` / `eclipse` 基础上扩展 `harbor` / `lunar` / `workshop` / `ice` / `airship` / `rail` / `orbital` / `ocean` 八类程序化主题与 6 套数学验证路线拓扑，31 天 × 40 种子全零损通关、无人布防必败。
- **4 号门 · 三消**（`src/templates/january-match.ts`、`src/themes/january-match.ts`、`src/level/january-match.ts`、`src/templates/mode-match.ts`、`src/level/mode-match.ts`）：补齐 0102–0130 全部 30 关异形三幕棋盘（支持清除与纵横压印双机制）、8 类 3D 展示台与程序化纪念印样，31 天 × 40 种子（1,240 局）真实交换与加演全通。
- **5 号门 · 分身交火**（`src/templates/january-skirmish.ts`、`src/themes/january-skirmish.ts`、`src/level/january-skirmish.ts`）：补齐 31 天双路交火地图与 7 类主题场景（`air`/`sport`/`facade`/`space`/`workshop`/`maritime`/`court`），全部通过 40 种子拼缝平滑度与靶点高度验证。
- **6 号门 · 战斗 RPG**（`src/templates/january-rpg.ts`、`src/themes/january-rpg.ts`、`src/level/january-rpg.ts`）：补齐 31 天战斗配置与 7 类主题场馆（`ice`/`stage`/`field`/`cosmos`/`atelier`/`expedition`/`court`），31 天 × 双路线 × 40 种子全通，原有 `ice`/`stage`/`field` 完全兼容。
- **体积与验证**：`vite.config.ts` 将 `january-pilots` 独立拆包（29.9 KB gzip），所有非豁免 chunk 均满足 ≤ 60 KB gzip；`npm run check`、`npm test`（**565/565 PASS**）、`npm run build`、`npm run catalog`、`npm run catalog:check`、`lint-content.mjs` 全部通过；无头 Chrome 抽验多日新主题关卡与 0102 港口六扇门 0 报错，截图归档至 `qa/evidence/january-full-*.jpg`。下一步待用户实机试玩一月新增日期并确认画面与手感。

## 2026-11-23 · 一月四门收工

3 塔防、4 三消、5 分身交火、6 战斗 RPG 是每日固定门位。《冰场最后一轮》为元旦六号门冰球主题的动作 RPG。港口、史书和一月 RPG 关内均展示模式名。[三个代表日的试玩入口](../progress.md#一月四扇门)

一月 124 张设计卡、逐日草图、来源及模型清单已齐。0101、0114、0131 的 12 关开放（11 个新增、1 个保留）。其余 28 天 112 关已有设计，留待后续逐日制作。一月原有 62 个历史章节保留。下次先听玩家对三个代表日，特别是体育题材六号门的画面与操作反馈，再取 0102 四张卡。后续批次依次为 02–08、09–13 加 15–16、17–23、24–30 日。[设计总表](../days/january-four-gates.md) · [技术验收与已知限制](../../tasks/reports/january-four-gates.md)

11 月 16 日阿雷西博塔防占三号门；既有章节与旧投射、试炼分别由一、二号门接待。五号门命中活敌人的分身会爆裂，原生第三人称镜头已增加接地高度平滑。下次试玩先看[本轮验收与证据](../../tasks/reports/1116-defense.md)，由玩家确认货舱楼梯舒适度、纸带抉择和手动发信的体验。

10 月 21 日两关现以鼠标右键闪避，Alt 备用。两场战斗已在出发页、门前、史书及纪念品加入同源的「事件始末」，介绍国家与阵营、人物、当日经过和后续。用户决定先玩这两关，再决定其他日期的推广。

10 月 21 日五、六号门已从短遭遇扩为完整任务。继续时先看[双船与关原报告](../../tasks/reports/1021-campaign.md)、[任务卡](../../tasks/cards/1021-campaign.md)和逐日总表的 1021。实机复测用 qa-battle-fleet-play.py、qa-battle-rpg-campaign.py 和 qa-battle-lock-live.py。请记录玩家首次航行用时、是否自行找到铺位捷径，以及能否从动作读出守将追击，再决定怎样调节节奏。

三消通关自动入册，可携余步再加 3 步继续冲分。冲分有效交换有 10% 机会在空闲棋面标出沙漏，消除该格加 2 步，每局最多出现两枚。「近十局」按得分排列本日期最近十次有过有效交换的对局，正式与练习分别保存在本机。


三消棋盘显示目标完成数、得分、本日期正式或练习最佳分与已入册通关次数。最佳分每次有效交换即时写入本机存档。

> 每次收工更新。下次开工先读这里，再读最近的 `tasks/reports/`。

## 2026-11-23 · 塔防 / 分身交火射击 / 战斗 RPG 三模式全方位体验与趣味性升级

- **共享视听与打击感底座（零侵入 `src/slime/` 与 `src/game/game.ts`）**：
  - [combat-audio.ts](../../src/level/combat-audio.ts)：基于 WebAudio 的零依赖程序化合成音效引擎（含并发节流与持久静音开关），覆盖塔防建塔/升级/反应/Boss 号角、射击开炮/Hitmarker/爆桶/铜钟、RPG 挥砍/闪光预警/完美闪避/破韧处决/战鼓全套音效；
  - [combat-juice.ts](../../src/level/combat-juice.ts)：对象池化 3D 伤害飘字与元素反应徽章、Trauma 镜头微震与打击顿帧（尊重 `prefers-reduced-motion`），以及零 Z-fighting 的 3D 地面攻击预警贴花池（扇形横扫/长条直刺/扩散震波红毯）。
- **3 号门 · 史莱姆塔防（`1116-defense`，`src/templates/defense.ts`、`src/themes/defense.ts`、`src/level/defense.ts`、`defense.css`）**：
  - 兼容原版全部 11 项旧单测（`enhanced` 可选开关，实战默认开启）；新增 3 类战术地形格（⚡信号增幅格/❄液冷散热槽/✧聚露泉眼，绘入单张棋盘纹理零闪烁）、Lv.1→Lv.3 塔升级觉醒与 3D 进化外观、修理与 60% 拆解返露、全 6 元素反应闭环（蒸发/感电/扩散/超载/侵蚀/破甲）、主角「史莱姆指挥官」3×3 共鸣支援炮、1×/2× 倍速、整备期提前迎敌奖露、掉落凝露结晶磁吸拾取、右侧 3D 刷怪预警光柱、第 4 波谐振盾体与第 8 波关底 Boss「失谐母体」及顶部 Boss 血条/护盾条与结算 MVP 战报。
- **5 号门 · 分身交火射击（`1021-skirmish`，`src/level/skirmish-fx.ts`、`battle-enemies.ts`、`battle-preview.ts`、`battle-preview.css`）**：
  - 升级动态四向十字准星（后坐力扩缩 + 5 格青色分身弹药槽 + 命中/暴击 Hitmarker + 空弹回收提醒）、6 元素分身差异射击（水洼减速/火溅射/雷水洼闪电链/风凌空截弹反伤/暗黑雾易伤/岩破盾）、头部与外露帆结弱点暴击（×1.45）、双船 11 处可射击战术道具（火药桶连环爆/船舷铜钟震晕/凝露补给桶回血回能）、3D 航海航点光柱与距离指针、船首像守卫二阶段「五连扇射 + 可击爆追踪炽焰弹」与顶部 Boss 血条、战绩评分卡。
- **6 号门 · 关原战斗 RPG（`1021-rpg`，`src/templates/rpg-build.ts`、`src/themes/battle-field.ts`、`src/level/battle-enemies.ts`、`battle-preview.ts`）**：
  - 新增敌人可视化金色韧性条（Poise）与破韧失衡 `F · ⚔ 处决重击`、3D 地面红毯预警与 0.25s 武器闪光提醒音、动态 Style Rank 连击评级（D→SS，含回能与全伤加成）、雾口与山道两次三选一「6 大关原战意印记」构筑体系、随身「凝露葫芦」补给（`H` 键）、可敲响破护旗庇护的 2 座战地大鼓、风系可卷起烈焰扩散的 3 座火盆、西路补给箱与东路高坡先手旗台、阵旗守将二阶段「松尾山变阵」与地面旗阵震波及顶部 Boss 双条。
- **验证与证据**：`npm run check`、`npm test`（**463/463 PASS**，含新增 `tests/defense-enhanced.test.ts` 与 `tests/rpg-build.test.ts`）、`npm run build`、`npm run catalog:check` 全通过；无头 Chrome 0 报错验证并留存 7 张证据图至 `qa/evidence/upgrade-*.jpg`。下一步交由用户实机试玩确认画面与手感。

## 2026-11-23 · 可扩展「玩法教程」手册（开始界面 & ESC 暂停菜单）

- **数据驱动可扩展教程目录**（`src/ui/guide-catalog.ts`）：按 `GuideSection` 结构化收录全项目 6 大玩法模块（移动/形态/滑翔伞、六属性 ARPG 战斗与反应、农田种植与 32 种作物、家园建造与无限领土扩建、生态来客/钓鱼与手账、历史上的今天与六扇时光门）。提供 `BUILTIN_GUIDE_SECTIONS` 与运行时动态注册接口 `registerGuideSection(section)`，未来新增 ARPG 副本、Boss 或其他玩法无需修改任何 UI 代码即可自动纳入目录并按 `order` 排序。
- **双入口教程弹窗与状态闭环**（`src/ui/game-ui.ts`、`src/ui/ui.css`、`src/game/game.ts`）：在游戏开始标题界面和 ESC 暂停菜单均增加 **「📖 玩法教程」** 入口，采用绘本双栏布局（左侧模块目录 + 右侧按键条/功能卡/技巧提示 + 上下章翻页），关闭或按 `Esc` 精准返回进入前界面（标题页或暂停菜单）。
- **验证与证据**：`npm run check`、`npm test`（**427/427 PASS**，含新增 `tests/guide-catalog.test.ts`）、`npm run build` 全通过；无头浏览器验证标题页/暂停菜单双入口开关与 `Esc` 状态回退 0 报错，截图已归档至 `qa/evidence/guide-modal-combat.jpg`。

## 2026-11-23 · 农田防穿模 × 6属性 ARPG（E/R/Q 技能与11种元素反应）× 1秒切换冷却与HUD美化 × DreamWorld 无限扩建

- **修复自建农田碰撞穿模**（`src/home/build-catalog.ts`）：将 3 款自建农田（木框/石砌/大型田垄）设为 `solid: true`，生成与外框 1:1 严丝合缝的实体碰撞盒（高度 `0.36–0.38m` 高于 `0.32m` 自动踏步阈值），平地走近外墙严格阻挡穿模，轻跳可站上田面。
- **二次元 ARPG 战斗体系与 HUD 升级**（`src/slime/skills.ts`、`skill-vfx.ts`、`combat.ts`、`character.ts`、`src/ui/game-ui.ts`、`ui.css`、`src/game/game.ts`）：
  - 6 属性职业定位 × 18 套 E/R/Q 技能（水·控场法师 / 风·高速刺客 / 火·爆破法师 / 雷·链式雷法 / 暗·领域召唤 / 物·重装破韧）及全套 3D 特效（投射物、水穹顶、龙卷旋风、天雷柱、闪电链、火柱阵、黑洞领域、高空陨石、剑气波、地震碎石）；
  - 完整 11 种 UE 元素反应（蒸发/感电/超载/扩散/余烬/虚空震/墨潮/破韧），风车公园边缘新增 3 座带血条与元素附着标签的练功木靶，技能同样联动农田交互；
  - 新增 **1.0 秒全局属性切换冷却** 防止秒切连发技能；重构底部属性栏彻底修复文字溢出边框问题，并加入冷却遮罩倒计时与右下角 E/R/Q 技能快捷栏（Q 键带元素能量充能环）。
- **DreamWorld 风格无限自由领土扩建**（`src/world/expansion.ts`、`src/home/frontier.ts`、`builder.ts`、`src/ui/build-ui.ts`、`src/life/state.ts`）：
  - 取消 12 块上限，升级为无限整数晶格 `tileKey(gx, gz)` + 焦点动态边疆（实时预览镜头周边 8 块，平移镜头自动刷新）+ 2m 轻量网格；
  - 首块免费，后续封顶 `50 🐚/块`，并提供 **「🏖️ 自由沙盒模式（免费无限扩建）」** 一键开关。
- **验证与证据**：`npm run check`、`npm test`（**413/413 PASS**，含新增 `tests/slime-arpg-and-infinite-expand.test.ts` 4 项单测）、`npm run build`、`npm run catalog:check` 全通过；后台无头 Chrome 0 报错验证并归档 4 张证据图至 `qa/evidence/v3-*.jpg`。已更新 `dist/`，下一步待用户实机试玩验收。

## 2026-11-23 · UE 6属性刀光 × 作物元素摧毁与32种作物 × 可摆农田 × DreamWorld 领土扩建

- **UE 6 属性刀光特效**（`src/slime/slash-vfx.ts`、`combat.ts`、`character.ts`）：按 `USlimePathSwordComponent` 参数实现 4 段连击挥砍弧面丝带（水平双扫 + 斜砍 + 1.30× 终结挑斩与冲击波环）及水/风/火/雷/暗/物 6 套专属 GLSL 纹路与碎屑粒子池，命中窗口通过 `onElementAttack` 广播元素范围判定。
- **元素攻击交互作物 + 32 种 UE 作物 + 可摆放农田**（`src/life/catalog.ts`、`cultivation.ts`、`src/zones/farm-registry.ts`、`src/home/build-catalog.ts`、`builder.ts`、`src/ui/build-ui.ts`）：
  - 扩充至 **32 种 UE 作物**与 6 大差异化 3D 植株造型（叶菜/高秆/藤蔓瓜/灌木果/花穗/根茎菌），按 `F` 对空田弹出 UE 同款「选种面板」（支持一键再种同款），种子铺支持分类筛选与 1/5 包购入；
  - 建造模式新增 **🌱 农田**页签（木框高架农田、石砌防草花床、大型高产田垄）与「田园自耕小菜园」一键景组，建造卡片附带 `🐾 吸引动物` 提示徽章；
  - 攻击挥砍直连全部农田：火砍非喜火作物 1 刀烧毁、水砍怕涝/湿润作物或终结水浪冲毁、雷劈干田、水+火触发「♨️ 蒸汽温室」、水+雷触发「⚡ 雷击催熟 ✨」、风授粉、暗/物增肥清枯，均带 3D 飘字与元素粒子爆发。
- **DreamWorld 风格家园领土扩建**（`src/world/expansion.ts`、`src/home/frontier.ts`、`src/slime/sim.worker.ts`、`character.ts`、`game.ts`）：
  - 在北境、西境与东岬规划 12 块无缝拼接领土（支持二级向外蔓延），首块免费体验、后续逐级消耗贝壳；
  - 建造模式新增 **🗺️ 扩建领土** 页签，提供 3D 绿色虚线边疆预览与连接光环，支持 4 种主题地貌（沃土农庄/江南水乡/林缘牧场/潮汐花岬）与天然生态风物（自动助力吸引动物来客）；
  - 开垦即时动态拼接无闪烁地形与 6m 边缘草色融合，并同步热更新主线程与 `sim.worker.ts` 碰撞面和边界。
- **验证与证据**：`npm run check`、`npm test`（**409/409 PASS**，含新增 `tests/slime-slash-and-farm.test.ts` 10 项测试）、`npm run build`、`npm run catalog:check` 全通过；后台无头 Chrome 0 报错验证并留存 5 张验收截图至 `qa/evidence/`（`v2-slash-fire-water.jpg`、`v2-placed-farm-beds.jpg`、`v2-crop-burn-destroy.jpg`、`v2-expansion-frontier.jpg`、`v2-expansion-seam-closeup.jpg`）。已更新 `dist/`，下一步待用户实机试玩验收。

## 2026-11-23 · 三消特效和按住拖动

三个试玩日的 4 号门支持鼠标和单指拖动，也保留两次轻点与键盘操作。横纹、竖纹、爆芯、虹彩有各自的生成、互换和连锁范围，提示只标出建议的两格。固定练习种子 `prism-26` 能在第一步做出五连。后续复测可用第 6 行第 6 列向下拖，再将虹彩左拖到雷凝露。手势和小屏检查在独立无头 Chrome 中运行，实体手机手感待试玩。[固定练习](http://127.0.0.1:5190/level.html?id=0101-match&practice=prism-26) · [规则、来源和验收](../../tasks/reports/1123-match-rules.md)

## 2026-11-23 · UE 角色手感/钟型/滑翔伞/准星对齐 & 史莱姆家园升级（DreamWorld 预设/自由建造/种植培养/栖地来访）

- **UE 角色 3C 与形态对齐**（`src/slime/`、`src/ui/`）：重构移动与跳跃手感（0.12s 土狼时间、跳跃缓冲、轻跳截断、非对称重力、高速质心弹簧与惯性拉伸）；完整还原 UE `Dome` 钟型裙摆（`ApplyBellFlare` EDT 距离场与圆角收口，按 `8` 键与圆球切换）；复刻 UE `SlimeUmbrellaComponent`（二段跳后按空格撑 6 元素 3D 滑翔伞，0.28s 刹降至 `1.8 m/s`，回程高空分身自动撑迷你伞）；修复过肩瞄准镜头并接入 40m 解析低弧炮弹、`G`/右键双瞄准与 UE 中心四段极简十字准星。
- **史莱姆家园大升级**（`public/models/dreamworld/`、`src/home/model-pack.ts`、`build-catalog.ts`、`builder.ts`、`src/ui/build-ui.ts`、`src/life/cultivation.ts`、`habitat.ts`、`unlocks.ts`）：引入 35 个 DreamWorld 轻量化 GLB 与缩略图；新增 `V` 键家园自由建造模式（贴地预览、旋转/缩放/退壳拆除、3 套一键景组预设与实时动态碰撞同步）；升级梯田可视化种子铺、每日特供稀缺苗、四元素深度培育（水双倍/火暖阳+35%/风授粉金色变异/雷充能洒水泉 12h 保水）、10 种栖地来访动画动物、今日家园手账与 Lv.1–Lv.10 解锁成长树。
- **验证与证据**：`npm run check`、`npm test`（390/390 PASS）、`npm run build`、`npm run catalog:check` 全通过；后台无头 Chrome 0 报错验证并归档 5 张证据图至 `qa/evidence/`（`ue-dome-shape.jpg`、`ue-umbrella-glide.jpg`、`ue-aim-crosshair.jpg`、`home-build-mode.jpg`、`home-journal-habitat.jpg`）。下一步待用户实机试玩确认画面、手感与家园建造体验。

## 2026-11-23 · 三种模式各讲一件史事，修复一月几何闪烁

三个试玩日有九件独立史事。按每个模式的 `storyId`、`source` 和 `saveId` 查表。原试玩地址继续有效。更换题材的六关各用新的通关记录，初版纪念品仍展示原史实。三消加入消除与真实下落动画、反馈音效和持久静音。1 月 1 日三处已知重面用两种角度和实际网格复验，规则已入 AGENTS.md。两个端口均已更新。完整测试 390 项通过；九关可从两种入口出发并通过生产版通关、收藏与回港检查。[新报告](../../tasks/reports/1123-mode-revision.md) · [1 月 1 日港口](http://127.0.0.1:5190/?date=0101)

发布使用 10:31 生成并通过验证的生产构建，之后另一位 Agent 的角色源码仍在变动。后续角色集成可用同种子重放新星图、双馈源和印刷机低道，分别核对移动中投射、实际落点与摊开连击。下一步收集玩家对三消的听感、学习记忆和闪烁修复的实机反馈。

## 2026-11-23 · 三日固定模式与角色并行升级

366 天、644 个历史章节，加 3 个日期共 9 个固定模式。已跑完双入口和九关通关，三天试玩与复述待用户确认。本次到此为止。[11 月 23 日港口](http://127.0.0.1:5190/?date=1123) · [逐项结果及截图](../../tasks/reports/1123-pilot.md)

另一位 Agent 正在改史莱姆形态、射击与移动手感。关卡依赖原生分身位置及阶段、摊开、贴壁、连击命中。发生变化时先用同一正式种子比较稳定版和升级版。当前测试已结束；本机用户反馈自动试玩时光标会跳到左上角。测试脚本已在独立无头页面中禁用指针锁，本轮后续只做命令行检查。下次集成建议先复跑庭院落灯和演播室两条道。

已留存本机生产快照 `C:\Users\admin\AppData\Local\Temp\SlimeFable-pilot-3add6764`，资源指纹 `f04b88f7e6d4744f595f3d202d2f11954b424ed5452c4400eb07dbfbae06e14d`。临时目录可由系统清理；跨机器接手以仓库报告和固定种子为准。

## 2026-11-22 · 全年双入口与 1–9 月每日第二关

当前版本有 366 天、644 个 Web 关。5180 和 5190 的首页、关卡页及资源都来自同一个 dist，旧端口的浏览器存档仍以原键读取。[8 月 4 日港口](http://127.0.0.1:5190/?date=0804) · [能力关逐日设计](../days/second-calendar.md) · [逐关验收](../../tasks/reports/1122-second-calendar.md)。

**收工位置**。总表已提交到本地 main，提交号为 `e820b87`，本轮代码和截图保存在这个共享工作区。明天先读 [逐关结果](../../tasks/reports/1122-second-calendar-results.json) 的 `remaining`，以及 [技术报告](../../tasks/reports/1122-second-calendar.md)。类型检查、361 项测试、生产构建和内容检查均通过。274/274 个第二关已完成浏览器正反例、存档与回港检查，待跑清单为空。凤凰号双门及回港已实机复验。下一次从凤凰号、和平钟的用户试玩反馈接续，再整理关卡实现的版本提交。今晚停在每日两关。

接手时查 [逐日总表](../level-catalog.json) 的 `days[MMDD].chapters`，按数组顺序对应港口。修改章节后运行 `npm run catalog` 和 `npm run catalog:check`。下一批按每天 3–5 关的目标补第三扇门，先查当天已有史事、年份与必需能力。视觉和手感由用户试玩确认。

## 2026-11-22 · 十月秋夜长卷

10 月 2–31 日 30 关已接入 `folio`，10 月 1 日原章未动。桥面、仪式台和台阶的共面闪烁已分开。`npm test` 85 项、`npm run build` 和内容检查通过。试玩在 5191： [10 月 24 日](http://127.0.0.1:5191/level.html?id=1024-2003)。[验收](../../tasks/reports/1122-october.md) · [截图](../../qa/evidence/october-1122.jpg)。下一步等用户看画面和手感。

## 2026-11-22 · 全年日历与一至九月关卡

全年版在 5180 端口。1–9 月新增 273 个历史航道，8 月 15 日继续使用原探索关。第四季度 92 个日期、96 个可玩章节已经接入当前构建，原先缺失的十月 folio 运行时也已就位。全项目共 366 个日期、370 个 Web 关。

新关共用凝露港的原版 SlimeCharacter。关卡资料从 [逐日事实卡](../days/atlas-calendar.md) 接续；模板、玩法和美术分别位于 src/level/atlas.ts、src/templates/atlas.ts、src/themes/atlas.ts。下一步由用户试玩确认画面与手感。[试玩目录](../progress.md) · [验收记录](../../tasks/reports/1122-calendar-atlas.md)

## 2026-11-22 · 十二月全月补齐（冬至奇境）

十二月全部 31 天（`1201`–`1231`）已完成并接入 `solstice`（冬至奇境）模板，沿用凝露港原生 `SlimeCharacter` 流体表面与六属性/分身/摊开/跳跃操作，含 6 大主题生态、11 座可动 3D 宏伟地标、自定义 GLSL 极光与动态星海着色器、4 种立体玩法和 3D 烟花/祈愿天灯高光演出。[制作报告与试玩入口](../../tasks/reports/1122-december.md) · 实机截图已归档至 `qa/evidence/december-1225.png`、`december-1224.png`、`december-1217.png`。注：因并发 Agent 正在 `src/level/main.ts` 新增 `./folio`（尚未落盘 `src/level/folio.ts`），待其完成后可统一复跑一次 `npm run build` 更新 `dist/`。

## 2026-11-22 · 十一月主角修正

时光剧场 28 关共用凝露港的 SlimeCharacter，原地址 5190 已更新。后续 Agent 制作关卡时按 AGENTS.md 第 7 条接入并检查流体表面。当前等用户试玩确认跟随镜头与动作手感。[11 月 24 日试玩](http://127.0.0.1:5190/level.html?id=1124-1859) · [验收与截图](../../tasks/reports/1122-fluid-player.md)

## 2026-11-22 · 十一月全月试玩

十一月已覆盖 30 天、34 个 Web 章节。28 个新增关共享时光剧场，三站操作采用 11 种玩法和按日期配置的立体布景。Chrome 已逐关通关这 28 关，核对存档并复查其余 6 关启动。当前等用户试玩反馈。[整月试玩与验证记录](../../tasks/reports/1122-november.md)

## 2026-11-16


- **最新交付**　阿雷西博卡 1111-15 已接入 11 月 16 日的 1 号时光门。[直接试玩](http://127.0.0.1:5180/level.html?id=1116-1974) · [制作报告与验收](../../tasks/reports/1111-15-landmark-arecibo.md)。目前为 8 个 Web 关、4 个展出日期。浏览器通关与自动检查通过，接下来收用户试玩反馈。

- [项目进度与试玩目录](../progress.md)列出了 7 个已接入的 Web 关卡、9 个仅有章节条目的内容和 5 张待制作的每日关卡卡片。浏览器已逐关核对直达入口，68 项测试、类型检查、生产构建和内容检查通过。
- 用户指定 Codex 全权负责每日关卡，从选题、定稿到制作和技术验收。用户负责试玩及最终画面、手感验收。以下日期的记录保留当时分工。
- 当前可续做旅行者美术卡 1111-21，工作区有 3 个相关文件含未提交改动。11 月 13–17 日的新关可按目录接卡。本次仅整理交接和验证入口，尚未逐关通关。

## 2026-11-11（下午）

**完成**
- skill `.agents/skills/slimefable-level`：流程、设计标准和自评表、美术规范、模板说明、史实和分寸，以及 `lint-content` 和 `new-day` 两个脚本。
- 设计页 `docs/days/1112.md`～`1117.md`：Opus 重新设计了 7 关。
- 1112 · 2014 菲莱：lander 模板 + space 套件 + 一轮美术返工，已完成。
- 1112 · 1980 旅行者：flyby 模板，玩法完成。美术返工卡 `1111-21` 跑到一半，`src/templates/flyby.ts` 和 `src/themes/space.ts` 有未提交的部分改动，下次在 Codex 里接着跑这张卡。
- `agent-run` 支持 `images:`：返工卡会附上截图，智能体能看到画面。

**分工（从今天起）**：用户在 Codex 里执行任务卡（没有时间限制，可以并行）；Opus 写设计页和返工卡，用截图验收。

**待执行的卡**：1111-21（旅行者返工）、1111-12（1113）、1111-13（1114）、1111-14（1115）、1111-15（1116）、1111-16（1117）。

## 2026-11-11

**完成**
- 画质分档（`src/game/graphics.ts`）：自动 / 低 / 中 / 高 / 极致。实测下来，主要开销在场景：每帧要重画 5～6 遍（阴影、海面倒影、水洼倒影、湖面倒影、描边、主画面）。各档调的是：渲染分辨率、抗锯齿、阴影尺寸和刷新频率、倒影的分辨率和刷新频率、哪些物体进倒影（按尺寸）、新区域的可见距离加雾、草的密度、史莱姆的模拟频率。草、花、作物、小动物和特效不参与阴影、倒影和描边。自动档先按 GPU 猜一档，帧率低于约 40 时降一档。港口补丁新增了渲染分辨率、MSAA、阴影刷新三个接口。关卡页面用同样的设置。
- 11/12 试点日（`content/days/1112.ts`），三关可玩：
  - 1866 翠亨村（探索任务 + 岭南套件，Codex 做）
  - 1936 海湾大桥（跑酷；新增收费站 / 桥面 / 隧道 / 桥头四种路段，加上 sf1936 套件）
  - 1954 埃利斯岛（探索任务 + 埃利斯套件，Codex 做）
  - 1980 和 2014 两关标为“设计完成”。
- Grok 停用。之后由 Codex（astra medium）和 Opus 分工。

**下一步**
- 新模板：着陆（2014 菲莱，低重力弹跳）和引力弹弓（1980 旅行者 1 号）。
- 1108-21 北平套件精修，sf1936 精修。
- 去弱一点的设备上验证自动档。

## 2026-11-08

**完成**
- 派卡脚本：Codex 续跑时固定模型和强度（之前续跑会退回到 gpt-6.1-sol）。运行开始前就把状态标成可续跑。报告里写明实际模型、token 数和周额度。
- 港口改名凝露港：`scripts/localize-harbor.mjs` 从 `vendor/sunharbor/harbor.ja.js` 生成 `public/harbor.js`。114 条日文改成中文，字体换成简体中文字体，船旗全部去掉。
- 山坡四栋房子改成浙闽渔村民居（`src/home/chinese-houses.ts`）：马头墙石屋三栋，燕尾脊红砖古厝一栋。原来的地块、挡土墙、电线保留。
- 镜湖：沿用港口海水着色器，加一个独立的平面反射，110 m 以内才渲染。
- 美术基准：`docs/art/zone-style.md`。kit 里的草改成会随风摆的草叶，树冠改成多团、抬高到镜头以上；地面加色块斑驳，路边加石块。
- Codex（gpt-6-astra，medium 强度）把四个区域按规范各精修了一遍，报告里确认实际模型都是 astra。

**下午追加**
- 凝露小厨：切到火属性才能做料理。委托板：每天 3 个委托，交货换贝壳。港口码头和浮码头都能钓鱼。
- M0 收尾：runner 模板（带可达性校验）和 1001 · 1949《奔向天安门》都能玩了：胡同 → 屋脊 → 长安街 → 金水桥，沿途收集 28 面小红旗，到旗台后旗子升起，会计时并记录最好成绩。
- 卡 1108-21（北平 1949 主题精修）连续超时 3 次，没有产生任何改动；现在用的是 Opus 写的第一版北平主题。下次开工先续跑这张卡，或者拆成城楼、胡同两张小卡。

**注意**
- 全图视角约 300 万三角面、约 700 次 draw call。低配机器可能需要做距离剔除，草地也要按距离做 LOD。
- 森林里的石灯笼要留意，别做成日式石灯笼的样子。

**下一步**
- 料理锅、委托板、港口码头钓点。
- 1108-21 北平主题精修；11/12 的 5 关试点卡。

## 2026-11-07（下午）

**完成**
- 静态网格碰撞：高度场改成奇偶实体规则，柱子从地面起算；船体、消波块按实心算（鱼箱、售货机都挡住了）。
- 爬墙 / 贴墙（参考 UE SlimeClingComponent）：`src/slime/cling.ts`。0.6 m 以上的墙会贴住；内角、外角都能转过去；到顶会翻上去，矮墙可以翻越；空格蹬墙跳，T 松手。求解器用贴附平面代替地面。侧面蹭到角不再卡住。
- Home 扩图约 6 倍：`src/world/`（地图、地形网格、按区域烘焙）+ `src/zones/`（公园、镜湖、梯田农场、松果林，一个区域一个文件）。HeightAtlas 每个区域一张 0.1 m 瓦片。阴影相机跟着史莱姆走。
- 常驻玩法：`src/life/`（物品目录、种田、钓鱼、小动物，纯逻辑，有测试）+ `zones/*-loop|spot|field.ts`（接线）。贝壳货币、收购站、种子铺；B 键打开图鉴。
- 派卡：Codex 做了公园（风车、弹跳蘑菇、8 环计时跑酷）、镜湖、农场、松果林的场景。Grok 种田那张卡单轮推理超过 150 s，连续超时 4 次，后来改由 Opus 自己写。

**经验**
- Grok 卡要小，规格要写死，不能留“自己设计”的空间；否则单轮推理会超过 150 s，续跑也接不上。
- device_bash 单次 180 s，agent-run 必须单独一次调用，不能和 verify 串在一起。

**下一步**
- 草丛还是锥体，比较粗糙，需要一张统一的草和花的卡。林子里树冠偏低，镜头会钻进树冠。
- 料理锅（RECIPES 已经有数据）、委托板（`life.requests`）、港口码头钓点、夜间萤火虫效果。
- M0 收尾：跑酷模板 + 1001 · 1949；11/12 的 5 关试点卡。

## 2026-11-07

**完成**
- 修复：移动抽帧抖动（网格按帧锚点平移）、贴墙穿模（7 cm 表面皮层，高度场 0.1 m，盒子同样生效）。
- M0：`level.html` 关卡页、Stage（港口同画风）、explore-quest 模板 + 可达性校验、任务系统、主题套件接口、0815 · 1920 可从时光门进入并回到门前。
- 派卡流水线跑通：Grok 写 1920 台词（133 s）、Codex 做民国上海套件（150 s），均通过验收并提交。

**待验证（需要 5180 服务 + 浏览器面板）**
- 切出浏览器再回来后拖尾 / 透视消失：数据层正常，显卡上下文丢失后恢复的情况还没在画面上确认。
- 碰撞形变的实际观感、1920 关整关流程、民国套件画面。

**下一步**
- 跑酷模板 + 1001 · 1949（M0 最后一项，11/8）。
- 11/12 试点 5 关的任务卡（孙中山诞辰、海湾大桥、埃利斯岛、旅行者 1 号、菲莱）。
