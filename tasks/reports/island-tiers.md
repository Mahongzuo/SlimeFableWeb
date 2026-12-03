# 凝露岛四档邀战与六系接力

本轮仅改凝露岛三位来客邀战。VFX 源工程保持原样。原有存档中的解锁、最快时间和每日首胜继续按来客共用，结算标明各难度最佳。六系生命只存在于本场挑战。

| 难度 | 对手生命 | 招式 |
| --- | ---: | --- |
| 普通 | 1000 | 旧版对练 |
| 中等 | 1800 | 每人三招，穿插原招 |
| 困难 | 2600 | 同三招，更快绕行、更短间隔、更频繁追击 |
| 噩梦 | 3600 | 每人另外七招，保留追击 |

VFX 的 medium 和 hard 两组分别用作三招和七招。按射程从本轮尚未用过的招式中选取，轮完再循环。湫比有快突进、蓄力直刺和折返，妮儿有冰锥和冰阵，糯糯有飞羽、召花和潮汐。沿用原作动作、粒子、音程、命中时刻和同拍去重。移动走岛上碰撞，地面预警按岛上高度采样，使用岛上光照。人形 Q 冻结对手时间，破盾打断未出手的部分。

## 六系分工

六系总生命保持 6000。下表为同一生产包的单体实测扣血。使用 `--profiles` 固定噩梦湫比的位置，逐招重置站位、能量、冷却和元素附着。四段普攻合计，多段技能记录该次实际命中的总和。火 R 两次分别命中一段和三段，落点会影响结果。移动、格挡或元素反应也会改变实际伤害。

| 属性 | 生命 | 四段普攻 | E | R | Q |
| --- | ---: | ---: | ---: | ---: | ---: |
| 风 | 950 | 204 | 168 | 66 | 142 |
| 火 | 800 | 158 | 112 | 56 或 116 | 315 |
| 水 | 1150 | 169 | 66 | 101 | 146 |
| 雷 | 900 | 205 | 108 | 130 | 270 |
| 物 | 1500 | 239 | 97 | 92 | 178 |
| 暗 | 700 | 147 | 66 | 131 | 点按 211，长按 355 |

[数值配置](../../src/home/forms/element-profiles.ts) · [最后一轮逐击统计](../../qa/evidence/island-tiers-profiles.json)。只给邀战对手配置倍率。先按攻击发出时的元素和招式调整基础伤害，再结算反应、原有邀战倍率与钟盾。反应固定附伤、分身和幻形招式均不追加六系倍率。

换系保留余量，幻形借用当前系，回血只计当前系。阵亡按键位顺序循环接力，跳过已倒下者，保护 1.2 秒。全倒、认输、离圈超时或入水结束挑战。重试沿用难度，六系恢复。技能冷却仍遵循原规则。

## 头像与操作

内置 imagegen 生成一张六格透明图集，参考本项目纸船史莱姆图标。运行时使用 [WebP 图集](../../public/forms/slime-party.webp)。左侧头像可点，桌面角标对应 1–6，金边指示出场属性，低血变红，阵亡变灰并打叉。手机横屏排成两列。底部只显示出场者的数值。

<details><summary>生成提示词</summary>

Create ONE game UI sprite atlas, landscape 3:2, exactly SIX isolated character head icons in an evenly spaced 3-column by 2-row grid of equal square cells, true transparent background. Reference is the actual game's mascot. Match its charming hand-painted watercolor and gouache jelly, big dark glossy oval eyes with white highlights, soft blush, little expressive mouth, deep colored thick readable outline. Each icon is a whole rounded plump slime, no limbs. Replace the paper boat with a single bold elemental crest on top of its head. Make each instantly readable at 42 pixels, with a slightly different playful expression. Top row left to right: mint green WIND slime wearing a sweeping pale mint feather with a curling wind tip; bright vermilion orange FIRE slime with a yellow flame tuft and determined grin; clear azure blue WATER slime with a big curling splash and droplet crest. Bottom row left to right: bright lavender purple LIGHTNING slime with a bold yellow lightning bolt crest; honey gold and ochre PHYSICAL stone slime with a chunky faceted amber and sandstone rock crown; deep midnight indigo DARK slime with glowing lilac eyes and a pale crescent moon crest. Keep identical scale, clear dark outlines and large faces; center each full silhouette with padding within its own square, no clipping or touching. No frames, no UI bars, no lettering, no numbers, no words, no labels, no shadows outside the icons.

</details>

## 验收

独立无头 Chrome 禁用指针锁，使用不含幻形记录的旧格式测试存档。脚本缩短寻路并加速模拟，按实际邀战入口选择难度，检查键盘和触屏帮助、战中返回、结算、重试、换系、出招和页面错误。截图供玩家确认画面与手感，未测实体手机性能。

- [回归脚本](../../scripts/qa-island-tiers.py) · [轮换记录](../../qa/evidence/island-tiers-results.json)
- [极夜冰牢](../../qa/evidence/island-tiers-guardian-cage-1280.jpg) · [回照穿云](../../qa/evidence/island-tiers-phoebe-comet-1280.jpg) · [黑莲终章](../../qa/evidence/island-tiers-florolo-lotus-1280.jpg)
- [手机竖屏](../../qa/evidence/island-tiers-guardian-ridge-390.jpg) · [手机横屏](../../qa/evidence/island-tiers-phoebe-lance-852.jpg)

生产包 `home-gE9UE3rM.js`。用 `--win` 运行同一脚本，通过本体普攻、技能和换系完成三场首胜。中等妮儿 7.8 秒、困难湫比 12.6 秒、噩梦糯糯 18.8 秒，均解锁并各获 15 贝壳。[首胜记录](../../qa/evidence/island-tiers-wins.json)中的时间是脚本操作的游戏内计时，不代表玩家平均用时。

最终检查通过 `npm run check`、`npm test`（2290 项全部通过）、`npm run build` 和 `npm run catalog:check`。已重新生成目录，内容未变。构建仍有大分包与场景分包循环引用提示。八组生产浏览器记录覆盖 30 个不同招式，桌面 1280×720、触屏 390×844 和 852×393 均检查帮助、接力栏与重试。全灭、接力后击杀、破盾取消未发冰锥和人形时停另有自动测试。未打包新的桌面安装程序。

## 12 月 3 日 · 探索界面同步

此前头像栏跟随邀战面板一起隐藏，港口仍由底部属性栏负责切换。现在凝露岛本体探索和邀战共用头像、金边选中标记和换系冷却。探索时短条显示下场开局的满血状态，邀战时显示六系各自的实时比例，底部只显示当前生命。特殊玩法继续使用各自界面。触屏收起临时键盘说明，分开排列右下角操作，短横屏将地图移到贝壳旁。

生产包 `home-BaCiVyyZ.js` 与本机 5278 返回的脚本、样式和图集逐字节一致。独立无头 Chrome 禁用指针锁，用隔离旧档运行 `python scripts/qa-island-tiers-explore.py`。六个尺寸均检查头像切火、按 3 切水、选中状态、旧栏隐藏和按钮点击区域。1280、390、852 另测邀战帮助滚到底、关闭返回、开战、认输和回岛。

[同截图比例](../../qa/evidence/island-tiers-explore-1014.jpg) · [较窄窗口](../../qa/evidence/island-tiers-explore-760.jpg) · [键鼠](../../qa/evidence/island-tiers-explore-1280.jpg) · [竖屏](../../qa/evidence/island-tiers-explore-390.jpg) · [横屏](../../qa/evidence/island-tiers-explore-852.jpg) · [小横屏](../../qa/evidence/island-tiers-explore-667.jpg)

本次通过类型检查、2295 项测试、生产构建和目录检查。触屏为浏览器模拟，实际设备手感和画面由玩家确认。
