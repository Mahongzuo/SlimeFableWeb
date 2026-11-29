# 沧阙岛地图

地图使用米制局部坐标。宫城中心为原点，南港位于正 Z 方向。放入凝露港世界时，X 保持原值，Z 加上 `placement.json` 中的偏移，Y 加上海平面高度。世界位置与航海种子无关。

## 修改地图

- `source/layout.js` 定义山体、岸线、田地和水口。`source/court-map.js` 定义城区水网和铺地。
- `source/palace.js` 摆放全城建筑。`source/architecture.js`、`housing.js`、`tide-terrace.js`、`south-harbor.js` 分别定义古建、住区、潮仪台和码头。新增可行走构件时，在生成模型的位置同时登记实体。
- `bake.mjs` 的 `cover` 函数决定草地边界；它读取铺装、农田、水域、坡度和建筑占地。`graphics.ts` 负责港区材质映射，近景草叶由凝露港的草甸系统绘制。
- 在项目根目录运行 `node --import tsx src/home/islands/cangque/bake.mjs`。转换器只使用本项目中的地图源码，生成航海资源和岸距校准结果。模型与分区包位于 `public/ocean/cangque/`。
- 移动建筑、重做山体或改变种植后，再运行 `python scripts/qa-cangque-textures.py`。它从同目录的地图源码和离线 WebGPU 模板烘焙树冠、山体颜色与法线、带状水波和三个范围的日照深度图。需要支持 WebGPU 的 Chrome、Python、Playwright 和 Pillow。两个生成步骤均可在这个项目内完成。
- 在家园一号门旁的「外海航图」按 F 或点提示，选「沧阙岛 · 南港」。落点西侧的「凝露港」门可返程。入口模型与落点在 `portal.ts`。
- 运行 `node scripts/qa-cangque-map.mjs` 检查分块边界、远近地形交接和距离。运行 `npm run build` 后，用 `python scripts/qa-cangque.py` 检查实际航行、建筑通行和资源释放。宫门同机位比较使用 `python scripts/qa-cangque-render.py`，需要原项目的开发页和已启动的本机预览。

## 渲染与署名

远山瀑流沿用原始水线，烘焙到有 mipmap 的山体表面纹理。楼房窗玻璃与古建筑门扇玻璃共用场景环境反射，分别设置介电粗糙度。纹理参数由各窗面顶点提供，窗内层次用视差表现。

游戏共用凝露港的相机、海面和动态昼夜管线。进入北侧海岛时，天空散射、日光光谱和日间曝光平滑过渡到原作参数；回港恢复原参数。`surfaces.ts` 按源材质编号还原屋瓦、漆木、石材及树冠覆盖率，近景建筑和树木随当前太阳投影。`shadows.ts` 按当前太阳生成城区（半宽 480 米）、山麓（1,400 米）及远山（6,800 米）的缓存阴影，与跟随角色的精细阴影平滑交接。`shadow-casters.gz` 独立保存投影模型，视觉分区卸载不会带走建筑远影；太阳变化才重画缓存。旧固定日照深度图仅保留为离线参考。石板和家园广场共用矿物色、粗糙度、高度三个纹理通道。护城河复用港区的折射、反射和昼夜照明。高画质会在玩家附近切换为更密的叶簇与实时树影。源目录保留你制作的地图布局，复用的 Atlantis 软件保留随附的 MIT 声明。重建时会将该声明复制到发布资源中。


调整码头或建筑后运行 `node scripts/qa-cangque-support.mjs`，按发布资源中的实际底面顶点核查支撑。

`mountain-material.ts` 移植原作五尺度地形噪声与石灰岩层理。`terrain-noise.png` 和 `terrain-slopes.png` 保留源 GPU 生成器的四通道数据，可用 `python scripts/qa-cangque-textures.py --noise-only` 重建。`forest.ts` 按树种合批原作叶簇，近景替换时互斥隐藏，并同步燃烧和冰冻状态，避免恢复成几何树冠。

渲染回归：`python scripts/qa-cangque-render-alignment.py original` 采集原项目；`after --quality=high --match-sun` 以相同太阳方向比较；`after --quality=medium --exercise` 检查真实阴影纹理在近远范围交接时的采样、四种时刻/天气、植被状态及卸载。画面由用户确认。
