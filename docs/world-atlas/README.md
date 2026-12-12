# 世界地图册开发指南

从凝露群岛按 M，选「世界地图册」，进入云海圆盘分卷。每区主锚初始可用。支锚可追踪，落地靠近点亮。B 打开手账，F2 菜单起降，空格上升，C 下降，Shift 加速。V 建造，F 交互，F1 查看帮助。失足可从地图返回安全位置或主锚。

要选择其他岛屿或星球，点地图册页顶「群岛与星球」。在五卷地区使用时会返回凝露岛并直接打开群岛地图。从群岛地图进入地图册浏览时，也可按 M、Esc 或点关闭返回上一层。

[中国八城玩法](china-cities.md) · [美国八城玩法](us-cities.md) · [地区清单](regions.md) · [主岛功能对照](features.md) · [验收记录](verification.md)

## 传送落点维护

每个地区的 `anchors.ts` 保存基座候选位置和进入方向。可选的 `approach` 是从基座指向落脚点的弧度角，零指向局部 +X，正向转向 +Z。`pitch` 控制落地俯仰。主锚留出 4 米落脚距离和后方 10 米取景空间，支锚分别留 2.3 米、6 米。星环面向来向。尽量从路旁、广场边缘、滨水步道或地标前庭进入，避开车道、屋内、密林和行人集中处。

1. 用 `python scripts/qa-atlas-sites.py http://127.0.0.1:5190/ 1` 为第一卷勘察候选。脚本检查水位、坡度、树木、几何高度、间距和接近方向。只在明确要写入尚无方向的条目时运行 `--apply`。
2. 用 `python scripts/qa-atlas-views.py http://127.0.0.1:5190/ 101` 对比第一卷、第 0 区、第 1 个支锚的 12 个候选。编号从左向右、从上到下为 0 至 11。用 `--select 101=2` 写入所选位置，再重新构建。保留原键，避免收藏和点亮状态丢失。
3. 用 `python scripts/qa-world-atlas.py http://127.0.0.1:5190/ --sites` 重测，随后运行 `python scripts/qa-atlas-sites.py --gallery`。查看[全部落地视角](../../qa/evidence/world-atlas/sites/index.html)。检查镜头到角色之间的遮挡、地标辨识度和离开路线。动态行人仍可能短暂挡住视线。审核落点变化后再刷新基线。
4. 用 `python scripts/qa-atlas-water.py http://127.0.0.1:5190/` 检查日本草地、北京铺地、杭州水面和潜水。水域判定依赖当地水位，水下处理根据镜头近裁面与水面的位置切换。修改渲染管线后应检查跨卷和回港时湿膜资源的切换。

## 位置与职责

所有新增地图代码位于 `src/world-atlas`。注册数据随菜单加载。原景只在进入该卷时加载。

|位置|维护内容|
|---|---|
|core/catalog.ts|稳定 ID、双语名称、扇区边界和跨区坐标|
|series/world-slices|系列索引、五份 manifest、40 个独立地区、只读 upstream|
|rendering|r180 原景合成、流体深度采样、跟随镜头与飞行轨迹|
|collision|地形窗口、永久网格、树干、水域、可还原地基|
|travel|切卷、复位、输入、导览、发现和救援|
|anchors|造型、材质、点亮和粒子。修改地域样式先看 art.ts|
|gameplay|建造、种养、果园、交互、采集和选址|
|ui|地图册、搜索、地图绘制与触屏操作|
|persistence|小型进度、IndexedDB 地区分区、便携备份|

## 中国八城活动

[杭州主锚](http://127.0.0.1:5180/?city=hangzhou) · [重庆主锚](http://127.0.0.1:5180/?city=chongqing)。直达入口与地图册共用同一个存档和传送流程。地图适配层根据本地扇区生成活动，几何体、机关和临时碰撞在离开地区时释放。支锚和建筑仍沿用原地区 ID。活动进度使用 `worldAtlas.cities[region.id]`，加载旧档时按城市初始化。

地图册的 `shelfNumber` 只用于展示。资源路径、迁移、原景、存档和自动探针继续使用 manifest 的 `n`、`i`。触屏摇杆负责移动，按住「摊开」或「下潜」执行对应动作，交互统一点凝露岛原有的 F 提示。

## 地区模板

复制同卷相近地区的目录。参照 `vol03-china/regions/beijing`。目录名用小写英文短横线。以下配置共同组成一个地区。

* `region.ts` 导出 id、n、i、zh、en、eye、target、points、art、boxes。n 从 1 起，i 是原景扇区序号，从 0 起。调整展示顺序时保持 i 和 id 不变。
* `anchors.ts` 登记主锚与支锚，`pois.ts` 登记普通景点。region.ts 按此顺序合并。第一个必须为 gate。地点键一经发版保持稳定。每项包含 key、kind、zh、en、x、z。kind 取 main、beacon、poi。主锚和支锚的 x、z 是搜索中心。运行时会避开边缘、树林、水面和大幅高差。普通点使用原位置。不要直接把观景相机高度当作地面。
* `art.ts` 填 glow、stone、sides 和可选 crest。当前可用 palace、lantern、lotus、sakura、sun、ice、neon、meander。省略使用星冠。新增轮廓时同步几何缓存键。材质以线性颜色输出，由原景统一处理泛光。
* `collision/overrides.ts` 导出本区附加碰撞盒。以米为单位，使用扇区局部坐标，标清 name、min、max 和 camera。道路、台阶、桥洞要同时测上下两层。

地区默认沿用共享规则。需要专属配置时，在地区目录添加以下文件，由 region.ts 导入并挂在同名字段。

* `building.ts` 的 plots 按优先级列出 `{x,z,size}`，运行时复核后再推荐。参见瑞士的三处实测山谷地块。protected 接受 `{x,z,radius,reason:{zh,en}}`，适合保护视线和道路。
* `water.ts` 用 `{minX,maxX,minZ,maxZ,level}` 数组修正玩法水位，首个匹配生效。null 表示干地。原景水面另由上游维护。
* `ecology.ts` 的 forage 是非空采集物 ID 列表。`activities.ts` 的 spar 选择对练角色。使用既有物品和形态 ID。
* 固定验收机位记在 region.ts 的 eye 和 target。落点基线集中在 `docs/world-atlas/landing-baseline.json`。复杂路线可另写地区 qa.ts 并由对应验收脚本读取。

跨区时用当帧偏移换算位置，存档、碰撞和建筑始终保存局部坐标。

## 更新原景

在仓库根目录执行。源项目应含原生成目录及其已安装的 Three 0.180.0。

```powershell
node scripts/atlas-import.mjs --source=../Gamedemo/world-slices-xl --dry-run
node scripts/atlas-import.mjs --volume=3 --dry-run
node scripts/atlas-import.mjs --volume=3
node scripts/atlas-survey.mjs
npm run build
```

全量更新省略 --volume。共享文件改变时单卷写入会停止。导入只更新 upstream 与授权副本，保留地区编辑。snapshot.json 记录原文件 SHA-256 和依赖版本。脚本固定生成目录，切换上游分支或生成代次时核对该路径。不要格式化 upstream。渲染入口的源码替换集中于 scripts/atlas-build.mjs，匹配失败应复核上游接口。游戏运行无需源目录或 CDN。

新增同类分卷要注册 manifest、系列索引、对应原景生成器和封面，同时扩展导入卷号、打包枚举、尺寸和测试。当前相机、八扇区拓扑、第五卷昼夜及部分样式依赖该系列。加入其他类型地图前需提供相应的坐标、相机与地形适配。

## 验收流程

先构建并用本机静态服务提供 dist。以下脚本使用独立无头 Chrome、一次性存档并禁用指针锁。单卷回归可在地址后加卷号。重做封面加 --covers，随后重新构建。

```powershell
python scripts/qa-world-atlas.py http://127.0.0.1:5190/
# 只复测落点时加 --probe，结果保存在独立子目录
python scripts/qa-atlas-art.py http://127.0.0.1:5180/ 3-0 5-4
python scripts/qa-atlas-life.py http://127.0.0.1:5180/
python scripts/qa-atlas-help.py http://127.0.0.1:5180/
python scripts/qa-atlas-surfaces.py http://127.0.0.1:5180/
python scripts/qa-atlas-performance.py http://127.0.0.1:5180/
python scripts/qa-atlas-route.py http://127.0.0.1:5180/
python scripts/qa-atlas-play.py http://127.0.0.1:5180/
python scripts/qa-atlas-reference.py http://127.0.0.1:5180/
node scripts/atlas-gallery.mjs
npx tsx scripts/atlas-audit.ts
```

独立原版对照脚本额外需要源工程自带的五份 HTML。选址困难时可用 `python scripts/qa-atlas-land.py http://127.0.0.1:5180/ 2 4` 搜索第二卷第五区的候选地块。更新后先检查基座和落点变化，复核通过再执行 `npx tsx scripts/atlas-audit.ts --record` 刷新基线。

审计比对当前 dist 分卷哈希、地点数量、落地、净空、地块、流体顶点、扇区变换误差和图像文件，生成清单与本地截图索引。修改共用玩法、地区数据或角色后也要重跑，分卷哈希不能覆盖主包改动。已有建筑需用备份副本检查地形更新后的重叠。不要直接迁移玩家地块。

逐区检查常规、低角度和远景，沿桥洞、楼梯、岸线、屋顶和裂隙移动，记录穿透和闪烁。检查只飞过不点亮、导览恢复、跨卷释放、返回主岛及星球、旧档和导出恢复。最后由玩家确认画面、操控和手机体验。截图目录 qa/evidence 默认被 Git 忽略，移交时需单独携带。
