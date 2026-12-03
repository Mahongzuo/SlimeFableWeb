# 凝露岛三人挑战与幻形 · 2026-12-03

[从凝露岛开始试玩](http://127.0.0.1:5278/) · [任务卡](../cards/island-forms.md) · [原工程和岛景画面对照](../../qa/evidence/island-forms-visual-comparison.jpg)

## 冬日 07:40 · 小院门前招式演示

完整版（本地视频 `island-forms-winter-0740-snow.mp4`） · [实拍九宫格](../../qa/evidence/island-forms-winter-0740-snow.jpg) · [逐招记录](../../qa/evidence/island-forms-winter-0740-snow.json)

在生产包 `home-BjHpP6qs.js` 的经典画风中使用独立无头 Chrome，禁用指针锁。临时存档固定北京时间 2026-12-03 07:40，冬季落雪，积雪参数为 1，逐段核对天气和时间。三人分别在月洞门前演示，隐藏操作界面，按动作切换机位。全程单画面，起手看人物，范围技拉远看落点，收招再拉近。左上角保留名字和招式，未叠加小窗。声音按出招时刻用游戏音效合成，未加配乐。空地演示没有对手，不展示需要受击或命中才能触发的战斗反馈。

完整版 150 秒、4500 帧、51 个章节。湫比从 0 秒开始，妮儿从 50.37 秒开始，糯糯从 100.70 秒开始。每人有正面近景、四段普攻、重击、闪避、原生 E/R、十招习得技能和原生 Q。30 招习得技能使用与对手相同的招式定义和演出，由玩家形态施放。成片为 1920×1080、30 fps、H.264/AAC，已完整解码并核对帧数、音轨时长和章节数。逐招检查了施放记录和画面抽帧，最终观感待玩家确认。

复录时在仓库根目录启动 5278 端口的生产预览，准备 Chrome、Python Playwright、NumPy、FFmpeg 和 ffprobe。依次运行下列 PowerShell 命令。中间素材默认缓存在系统临时目录的 `ninglu-snow-single-capture`，换构建时可将环境变量 `NINGLU_CAPTURE` 指向空目录。

```powershell
$src = 'qa/evidence/island-forms-winter-0740-source'
$env:PYTHONUTF8 = '1'
foreach ($id in 'phoebe','guardian','florolo') { python "$src/film.py" $id run }
python "$src/join.py"
```

## 松果林追踪到人

旧地图把松果林地标当作所有松果林线索的终点。12 月 3 日的复现存档中，地标与糯糯所在空地直线相距 59.64 米。现在选中线索会标出当天空地的搜寻圈，亮黄色箭头沿可走地面连续指向前方。发现本人时路线切换到头像，靠近后按 F 邀战。三人共用这套逻辑，当天已存的站位与解锁记录继续沿用。

独立无头浏览器从旧地标选「糯糯 · 今日线索」并点击「追踪」，用正常移动和碰撞跟随地面箭头，在可交互距离按 F 并开始了糯糯挑战。[桌面草地路线](../../qa/evidence/island-forms-forest-trail-desktop.jpg) · [手机雪地路线](../../qa/evidence/island-forms-forest-trail-phone.jpg) · [步行与邀战记录](../../qa/evidence/island-forms-forest-search.json) · [模型延迟加载回归](../../qa/evidence/island-forms-forest-search-loading.json) · [抵达画面](../../qa/evidence/island-forms-forest-search-found.jpg)

## 玩家大招时停与收招位移

**贴身破盾复测。** 在雪天 07:50 的同一站点向妮儿跑近，在她第一次闪避的起步帧按 Q。旧生产包 `home-CN_regpo.js` 里，时停中她的根节点和骨盆皆无漂移，最后一击打碎钟盾，解冻后旧闪避却继续推进，0.25 秒滑出 2.935 米。修复后 `home-CBy01rk8.js` 在同一帧解冻，2.45 秒破盾期内脚下位移为 0 米。第 10.57 秒她重新开始蓄力，第 11.10 秒正常释放落钟印。另用贴身重叠回归确认，逼近破盾中的妮儿时由玩家沿地形让位。[复现记录](../../qa/evidence/island-forms-guardian-break-before.json) · [复测记录](../../qa/evidence/island-forms-guardian-break.json) · [实战与定点侧视](../../qa/evidence/island-forms-guardian-break.mp4)

贴身破盾修复通过 `npm run check`、`npm test`（2,273 项）及 `npm run build`。同一生产包已通过旧档三人首胜、键盘 F1 与手机横竖屏帮助、外岛移动出招回归。专项复录命令为 `python scripts/record-island-forms.py --guard-break`。

三种人形都可以用键盘 Q 或触屏大招键定住当前对手。按战斗时钟计，湫比持续 8.10 秒，妮儿 3.54 秒，糯糯 3.90 秒。期间敌方移动、骨骼、出招、已发射的钟弹和落印停在触发帧。玩家各段攻击照常命中；致胜一击也会播完演出才进入结算。敌人施放 Q 时玩家仍可主动躲避。

湫比的四道剑痕和碎钟棱片、妮儿的半钟和三轮声波、糯糯的绯月和五拍花谱，都跟随技能自身的时钟绘制。开菜单会停在当前帧，降低动态效果设置会减小运动。人形技能入口与史莱姆元素技能互斥，避免同一次 Q 在花阵里额外放出本体的风系大招。[屏幕演出与手机采样](../../qa/evidence/island-forms-ultimate-screen.json)

旧录像里，湫比收招第一帧相机平移 2.003 米并转过 21.02 度，妮儿的脚实际只移动了 0.042 米。结算那帧，妮儿又从战斗位置跳回 10.656 米外的每日站位。现在镜头从最后一帧平滑回交，湫比演出替身的骨盆与脚底对齐实战角色。结算时保留对手的位置，关闭结果面板后，对手沿地面步行回去，途中可以再次邀战。[逐帧复现与修复对照](../../qa/evidence/island-forms-ultimate-comparison.json) · [三场录制与冻结测量](../../qa/evidence/island-forms-ultimate-stop.json)

修正版在生产包 `home-CN_regpo.js` 录制。凝露岛冬季北京时间 07:50，三场均从邀战录到胜负结算，再跟到对手走回每日站位。湫比在 00:00 出场，妮儿在 00:17，糯糯在 00:33。三场时停内对手脚下、模型根节点和头部漂移均为 0 米，解冻帧与结算帧位置跳变也均为 0 米。湫比收招第一帧镜头平移 0.023 米，三场返位录像的最大水平单帧步长均为 0.06 米。

成片 49.26 秒，H.264 1920×1080、30 fps、1,477 帧；音轨由实际触发的 189 个游戏音效事件按时刻回放，AAC 峰值 −2.4 dBFS。已整片解码并检查代表帧。同一构建通过 TypeScript 检查、2,272 项测试和生产构建，已复测旧档三人首胜、手机横竖屏换形、F1 帮助、外岛走跳出招、挑战退出与重试。播放修正版录像（本地视频 `island-forms-ultimate-stop.mp4`）

## 跳跃、实战镜头和生命条

三人的 GLB 分别保留原版战斗剪辑，并内嵌重定向后的待机、走、跑和跳跃。三套模型分别为 3,942,332、5,330,004、4,370,572 字节。走跑按实际速度过渡，腾空按垂直速度和地面接触在起跳、上升、顶点、下落和落地之间切换。从台阶走下直接进入下落；变身、闪避、出招、格挡和受击沿用各自优先级。跳跃使用 three.ws 标明由 Adobe 账号导出的 Mixamo「Jumping」，走跑与待机取自 Three.js r170 的 Xbot 示例。[跳跃来源登记](https://github.com/nirholas/three.ws/blob/1a013b1c1003f7e53872ea1d3b6651f9a310ad9a/public/animations/LICENSES.md) · [Xbot 示例](https://threejs.org/examples/webgl_animation_skinning_additive_blending.html)

湫比 Q 按原 VFX 的时间轴从召钟切到拔刀近景，随后跟踪四刀和碎钟。妮儿 Q 从肩后带到落钟目标，跟完第三钟。糯糯 Q 围绕施法者拉远，给绯月与花阵留出空间。玩家和对手都能触发对应的演出，镜头根据场地避障，结束后恢复原机位、视角与视野。

玩家生命显示在屏幕底部，对手生命和妮儿的钟盾随实际头骨投影。当敌人离开画面或转到相机背后，头顶信息随之隐藏。手机横竖屏分别为技能栏与摇杆留出操作空间。[桌面血条](../../qa/evidence/island-forms-hud-desktop-phoebe.jpg) · [手机横屏](../../qa/evidence/island-forms-hud-landscape-phoebe.jpg) · [手机竖屏](../../qa/evidence/island-forms-hud-portrait-phoebe.jpg)

**冬晨实战录像。** 生产包 `home-BuZ8rYFJ.js`，凝露岛 12 月 2 日北京时间 07:50，雪天。使用隔离的三人已解锁存档，逐场从游戏邀战面板录到胜负结算。录制脚本负责操作和切换场次，场内沿用正常 AI、伤害、碰撞、生命条和战斗相机。音轨按画面时间重放游戏实际发出的 211 个战斗音效事件。全片 38.33 秒、1,150 帧，H.264 1920×1080、30 fps，AAC 音轨峰值 −1.9 dBFS，已整片解码。播放 MP4（本地视频 `island-forms-winter-0750.mp4`） · [相机、动作、命中时刻与结算记录](../../qa/evidence/island-forms-winter-0750.json) · [三人十态分解](../../qa/evidence/island-forms-mixamo-poses.jpg)

| 从片头起 | 操作角色与对手 | 已核实的大招事件 |
|---|---|---|
| 00:00 | 湫比对妮儿 | 四次刀光、破钟和终式冲击 |
| 00:13.33 | 妮儿对糯糯 | 三处落钟逐次着地 |
| 00:29.33 | 糯糯对湫比 | 绯月花阵五拍完整结算 |

最终生产构建已通过类型检查、全量 2,264 项测试和构建。用同一构建重跑旧档三人首胜、战中换形、三个外岛走跳出招、跨日与手机横竖屏触摸操作。9 个桌面及手机血条采样的头顶投影误差均小于 0.02 CSS 像素，已测生命条和操作按钮的交叠数为零。[血条验收数据](../../qa/evidence/island-forms-hud.json)

## 玩家路线

按 M 看三个地标线索。找到本人，按 F 邀战。旧档和新档都可以用原版六属性史莱姆打第一场。首次获胜解锁该角色，每人每天首次获胜发 15 贝壳。长按 Tab 0.25 秒选形态，松开后约 0.6 秒完成变身。手机按住「幻形」，朝头像方向拖动并松手。战中轮盘降到四分之一速度，共享当前生命，各形态保留冷却和花音。史莱姆在这三场挑战中的伤害倍率为 3，用于让玩家能自由选择首个对手。

玩家和 AI 使用同一套角色招式。湫比保留四次拖斩、折光回锋和约 8.1 秒的钟裂终式；妮儿保留正面钟盾、破架势、落钟和环震；糯糯保留花音、按施法落点结算的多拍花阵和命中返奏回血。三个原角色 GLB 合计 13,392,940 字节，连同钟壳、贴图、头像与刀痕数据共 21 个文件、16,330,614 字节。模型与演出按需加载。

## 三人挑战首版验收（动作升级前）

- 生产目录入口为 `/`，构建文件为 `home-CidzCDuS.js`、`visual-BvWDJngl.js`。类型检查、2,254 项全量测试、生产构建以及 `npm run catalog:check` 通过。12 项幻形专项覆盖九种人形对阵、四刀判定、留场落钟、返奏治疗、木靶、旧档、跨午夜结算及重复领奖。
- 独立无头浏览器从无幻形字段的旧档出发，按正常技能和移动逻辑分别击败三人，永久解锁并各获 15 贝壳。用已解锁角色再邀战，打开轮盘后换形并核对生命，随后认输并进入建造，退出建造后恢复人形。三座外岛都测到人形移动、跳跃和重击。脚本缩短寻路，并以固定步长运行战斗，记录的胜利时间不代表真人难度。[桌面及移动验收数据](../../qa/evidence/island-forms-results.json)
- 用固定存档种子先测同日刷新读档，再把北京时间从 12 月 2 日推进到 12 月 3 日。当天点位和发现状态可恢复，次日日程重排、发现状态重置，三人胜场、解锁、上一日领奖和所选湫比均保留。单个片区或点位允许连续两日抽中。
- 420×840 和 852×393 两个触屏视口都通过了地图线索、长按轮盘、现场邀战、打开和滚动帮助后返回。两个方向均载入桌面首胜所得存档，再从湫比用触摸拖选糯糯、点按 E，验证实际技能进入冷却。[竖屏轮盘](../../qa/evidence/island-forms-wheel-portrait.jpg) · [横屏轮盘](../../qa/evidence/island-forms-wheel-landscape.jpg) · [手机帮助](../../qa/evidence/island-forms-help-portrait.jpg)
- 从一号门进入《印匣里的一尾虾》后，关内的原版史莱姆能响应空格腾空，软体表面随动作变形；从暂停面板回港后，在门前恢复持剑湫比。挑战中按 W 走出边界后可以重试，落水后回到场中央，场地光圈和敌人碰撞清除，败北没有发奖。[活动实测记录](../../qa/evidence/island-forms-activities.json) · [关内史莱姆](../../qa/evidence/island-forms-activities-history-slime.jpg) · [返港湫比](../../qa/evidence/island-forms-activities-return-form.jpg)
- 用湫比进入羽毛球场后，以原版史莱姆完成发球，退出比赛恢复湫比。柳岸码头出航、上甲板、重新掌舵、按 W 加速均使用本体，靠港上岸后恢复湫比。两组正常入口均未记录页面运行异常。[活动分项复测](../../qa/evidence/island-forms-activities-sports-boat.json) · [羽毛球场](../../qa/evidence/island-forms-activities-badminton.jpg) · [掌舵](../../qa/evidence/island-forms-activities-helm.jpg)

## 画面与性能

[四格轮盘](../../qa/evidence/island-forms-wheel.jpg) · [湫比变身](../../qa/evidence/island-forms-morph-phoebe.jpg) · [妮儿变身](../../qa/evidence/island-forms-morph-guardian.jpg) · [糯糯变身](../../qa/evidence/island-forms-morph-florolo.jpg) · [钟裂终式](../../qa/evidence/island-forms-skill-phoebe.jpg) · [三叠钟鸣](../../qa/evidence/island-forms-skill-guardian.jpg) · [彼岸终曲](../../qa/evidence/island-forms-skill-florolo.jpg)

独立的 800×540 软件渲染场景曾测得三人模型就绪约 1.38 秒。整套场景释放后，渲染器中的几何体从 250 降到 1，纹理从 39 降到 0。

在最终生产页记录了四个 GLB 各一次网络请求，从发起到收完分别为湫比 162 毫秒、妮儿 342 毫秒、糯糯 3,738 毫秒、钟壳 6 毫秒。数据来自本机 5278 端口，包含请求排队，不含解析建模。该轮岛景终式八次同步采样依次为 160、50、58、20、20、73、25、33 毫秒。

在 1024×680 的无头 Chrome 主岛实景，以固定步长推进并用 WebGL 同步读数。钟裂终式原有四盏演出灯会触发全岛材质重新编译，首次采样 18,483 毫秒。将四路动画光源按原位移、颜色和亮度曲线在钟壳及碎片材质内计算，第一次复测为 449 毫秒，其余七次采样为 26–420 毫秒。完整数据见主流程 JSON，冷启动仍可能有可感知的停顿。试玩时请重点确认刀痕与半钟在日照下的亮度、糯糯花阵是否容易读拍，以及战中松开 Tab 后接招的手感。实机帧率和最终视觉验收由用户确认。

## 2026-12-03 · 原地跳、移动跳、越障、加速跑和闪避

三人分别烘焙 Unarmed Jump、Forward Jump、Jumping Over Into Combat、Sprint 和 Standing Dodge Forward。动作来自固定版本的 Mixamo GLB 导出库。起跳时按速度和前方矮障碍锁定剪辑，落地按实际接触混回地面。冲刺源片每 0.5 秒推进约 3.07 米，播放速度按游戏速度换算。闪避用各自战斗动作的时间和方向采样，后撤取反向步。[Mixamo 导出库](https://github.com/MisterYI/deevid-mixamo-assets/tree/13066bbd431c855fdc154d1e32d7a37c0b8ee013)

生产包 `home-VQa_KgJ-.js` 已在独立无头 Chrome 逐人检查原地跳、6.4 米/秒加速跑、闪避及翻越。三名角色从同一路线跑跳越过临时设置的 0.70 米碰撞栏，经历下落、着地、重新跑动。另在既有建筑边缘测到越障动作和落地，前方结构阻挡了继续移动。场景通行以实际碰撞为准。类型检查、2,273 项测试和生产构建通过。[三人动作图](../../qa/evidence/island-forms-air-sprint-dodge.jpg)
