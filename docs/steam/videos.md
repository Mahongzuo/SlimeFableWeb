# 史莱姆寓言 · 预告片选片单

打开 `release/steam/store/index.html`，或解压资料包后打开 `store/index.html`。点击「跳到指定镜头」可从选中段落播放。地图篇每一卷有八个按钮。播放器自动暂停其他片子。

## 商店推荐顺序

Steam 支持多条预告片。截图前展示前两条有效预告，其他视频在截图之后。第一条还会用于自动生成微预告。详见 [Steamworks 预告片指南](https://partner.steamgames.com/doc/store/trailer?l=schinese)。以下顺序按内容覆盖与玩法深度安排，编号用于识别文件。

|顺序|文件名（store/trailers）|时长|建议标题与审片重点|
|---|---|---|---|
|1|00-Voyage.mp4|1:09.6|一只史莱姆的旅程 · A Slime’s Journey。火箭升空开场，串起探索、创造、运动和历史人物。|
|2|02-Home.mp4|1:01.1|造一栋小屋，种一畦番茄 · A House and a Tomato Patch。选址、增层、外观、家具、存蓝图、落成、进屋看两层，再播种和采收。|
|3|01-Stars.mp4|1:25.1|从凝露港飞向星球 · From the Harbour to the Stars。看星图、降落、不同地表与星环。|
|4|04-Islands.mp4|1:08.0|从码头到外海 · Beyond the Harbour。水晶宫、四津岛、沧阙岛、亚特兰蒂斯、悬崖城堡和水下珊瑚。|
|5|03-Atlas.mp4|1:43.3|五卷地图，四十个目的地 · Five Volumes, Forty Stops。从地图册进入上海后按卷展现游戏场景。|
|6|05-Sports.mp4|1:07.9|运动场和动物伙伴 · Game Day and Animal Friends。篮球、足球、网球、羽毛球、游泳及小动物。|
|7|06-Tales.mp4|1:06.6|港口奇遇与时光门 · Encounters and Time Gates。邂逅爱因斯坦、齐白石画桌、软体动作、分身、元素和多种挑战。|

想突出星际探索可以把 01 调到第二位。第一轮先审前两条，专题可分批启用。另保留 `store/SlimeFable-Gameplay.mp4` 的 59.5 秒旧剪，不建议和新综合片同时占用前两个位置。

## 四十处目的地

每一处都有 2.4 秒的独立游戏内运镜和中英地名。时间为各卷首帧附近。

|卷|起点|依次经过|
|---|---|---|
|一|00:07.3|日本、埃及、冰岛、巴西、美国、印度、澳大利亚、肯尼亚|
|二|00:26.5|中国、法国、意大利、秘鲁、瑞士、希腊、土耳其、墨西哥|
|三|00:45.7|北京、上海、广州、南京、济南、杭州、重庆、深圳|
|四|01:04.9|英国、西班牙、摩洛哥、挪威、阿联酋、泰国、印度尼西亚、新西兰|
|五|01:24.1|纽约、芝加哥、迈阿密、新奥尔良、拉斯维加斯、洛杉矶、旧金山、西雅图|

## 上传前逐条复核

- 在 Steamworks 商店页编辑器的预告片页单独上传选中的 MP4，每条可配同名 JPG。不要上传内部 ZIP 或 JSON。新片为 1920×1080、30 fps、H.264、BT.709、AAC 48 kHz 双声道。封面从对应成片截取。英文和中文片名可按上表录入。
- 片内提示中英同屏，部分游戏 UI 为简体中文。按后台可选语言和实际目标区域检查显示。第一条选玩法类，地图篇以游戏内运镜为主，按后台对应实机展示类别填写。上传转码后复查首帧、音量、顺序、缩略图、微预告和公开范围，再决定发布。
- 新录来自项目 Web 构建的隔离测试档，包含游戏界面和自由机位，地图使用实际场景预设。录制时按帧控制，部分镜头从指定地点和进度开始。番茄从发芽到成熟通过推进游戏状态展示，片内标明延时。没有演示自然等待时长。建造保留实际预览、确认和成屋镜头，楼层间有剪辑。
- 另用项目既有实录，含港口遇见爱因斯坦的原始片段、齐白石画桌及挑战等。未添加人物对白。项目配乐与效果音后期混合，非同期录音。环境声取自两版共用的新声音，运动篇使用本轮重录的柳岸钓鱼。结合[权利清单](rights.md)核查镜头中模型、人物表现、字体、音画、AI 披露及其宣传使用范围。七片均已重新合成。部分实录早于本次重制，定版后逐镜核对，尤其关注动物及水下素材。旧综合短片限内部对照。
- 每条 JSON 含来源、首帧、裁入帧、长度、文案和声音提示，以 30 fps 计。原始录像和中间文件只在本机。审片时留意静态菜单和固定机位。星图、地图选择、画桌、棋盘等低变化画面会触发自动静帧检测。

## 本地复现

在仓库根目录运行。依赖现有 qa/promo 实录及字体、项目构建和 QA 点位、已准备的 Steam 音频副本、Python 的 Playwright、NumPy、SciPy 与 SoundFile、本机 Chrome 和能使用 NVENC、libass 的 FFmpeg。已有片段会复用。需重新采集某段时先将对应缓存另存备份，再运行相应录制脚本。

```powershell
npm run build
python scripts/steam/record.py
python scripts/steam/homereel.py
python scripts/steam/discs.py
python scripts/steam/seareel.py
python scripts/steam/playreel.py
python scripts/steam/reels.py
python scripts/steam/kit.py
python scripts/steam/check-reels.py
```

单独重剪可运行 `python scripts/steam/reels.py 02`。单独检验视频用 `python scripts/steam/check-reels.py 02`，检验页面用 `python scripts/steam/check-reels.py gallery`。证据输出到 `qa/evidence/steam/trailers`。
