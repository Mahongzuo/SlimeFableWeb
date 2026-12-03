# 凝露岛三人握姿与随身道具

[本机试玩](http://127.0.0.1:5278/)刷新后，长按 Tab 切换已解锁形态，移动时按住 Shift 加速。[岛上合照](../../qa/evidence/island-grips-island.jpg)使用生产场景和实际角色，验收脚本临时安排站位、动作和镜头。

- [菲比](../../qa/evidence/island-grips-Phoebe.jpg)保留原剑、剑光采样点和终式。右手换成露指手套，四指绕柄，拇指压在侧面。移动时右肘留在体侧，剑尖向前外侧。
- [糯糯](../../qa/evidence/island-grips-Florolo.jpg)持玫瑰指挥棒，象牙色细杆、红瓣和金色收边。
- [妮儿](../../qa/evidence/island-grips-Qgirl.jpg)持「霜弦月」，蓝金月弧围住六芒冰晶，两侧有小晶片。冰晶与杖体保持固定间距。

三套原骨架都只到手腕。右手改为固定握型，袖口末端收进腕饰，手与道具共用右腕坐标。左手不变。逐轨对比修改前的岛上资源，每人仅七段移动动画各三条旋转轨变化，分别为右上臂、前臂和手腕。战斗轨、腿部、根位移和动作时长保留。未改技能、输入、存档、独立 VFX 工程或桌面安装包。

## 重建和检查

在项目根目录运行以下命令。首次烘焙需要 NumPy、SciPy 和原动作缓存或网络。浏览器检查使用独立无头 Chrome、Playwright 和 Pillow，禁用指针锁。

```powershell
python src/home/forms/locomotion-bake.py ..\..\VFX\Characters\GameReady
npm run build
python scripts/qa-island-grips.py --base http://127.0.0.1:5278
```

[网格记录](../../qa/evidence/island-grips-clearance.json)按每段 96 个时刻，将菲比身体、服饰和头发的蒙皮三角面变换到剑的局部空间，检测覆盖护手和剑身的两个包围盒。旧版行走 61 帧、奔跑 96 帧相交，新版待机、走、跑、原地跳、前跳、越障和闪避共 672 个时刻均为零。包围盒会高估实际接触，旧版也包含原手指。新版独立握型和剑柄的接触是有意保留的。

生产环境另用隔离存档切换三种幻形，各检查 320 帧待机、走、跑和减速过渡的握点与朝向。未穷举战斗连招和所有混合瞬间。画面与手感待玩家试玩。

类型检查、2298 项测试、生产构建和目录检查通过。构建沿用 `home-BaCiVyyZ.js`。本次变化在三个独立 GLB，SHA-256 前 16 位分别为 Phoebe `b7c2c52263c95b5e`、Florolo `0f9007abd3a16729`、Qgirl `311c79c7c1bbde67`。
