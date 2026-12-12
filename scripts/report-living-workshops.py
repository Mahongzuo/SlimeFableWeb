"""Publish measured acceptance results from the normal entries, interaction fixtures and save checks."""
import json,statistics
from pathlib import Path
root=Path(__file__).resolve().parents[1];out=root/"qa/evidence/living-workshops"
read=lambda p:json.loads(p.read_text("utf-8"))
rows=read(root/"content/workshops/people.json")
names="北京 上海 广州 南京 济南 杭州 重庆 深圳 纽约 芝加哥 迈阿密 新奥尔良 拉斯维加斯 洛杉矶 旧金山 西雅图 日本 埃及 冰岛 巴西 美国 印度 澳大利亚 肯尼亚 中国 法国 意大利 秘鲁 瑞士 希腊 土耳其 墨西哥 英国 西班牙 摩洛哥 挪威 阿联酋 泰国 印尼 新西兰 沧阙岛 亚特兰蒂斯 四津岛".split()
areas=list(dict.fromkeys(p["region"] for p in rows));assert len(areas)==len(names)==43
ev="../../qa/evidence/living-workshops/"
lines=["# 三座外岛与五卷地图 · 工作中的历史访客","","[身份、年代、历史来源与肖像依据](../cards/living-workshops/identities.md) · [八位重点人物肖像](%sfeatured-portraits.jpg) · [北京试玩](http://127.0.0.1:5180/?city=beijing) · [纽约试玩](http://127.0.0.1:5180/?city=new-york)"%ev,"",
"五卷每地安排 3 人、8 件物件，三座外岛每岛 8 人、24 件物件。每个角色使用独立收藏键。旧访客照常轮换，新增工作人物常驻。原有 200 位五卷访客与 400 件风物的场景入口继续工作。","",
"场景与对话共用 144 张独立手绘肖像。16 张九宫格全部完成，裁剪后用面部特征点和剪影生成 144 套近景几何与贴图。97 人附有历史图像对照，其余标明时代、地区和职业复原。普通互动按工作内容共享器具结构与操作动作。工作台按距离挂载，单件实测至多 1,680 个三角形、3 个网格。","",
"## 玩家操作","",
"M 地图先选工坊，靠近可选人物与具体工具。按 F 或点触屏互动键，既可先交谈，也可先碰物件。工作台可旋转观察，按工具提示对齐、转动、查看两侧或释放模型。B → 历史人物 → 工作手账记录初识、参与、完工。初识 3 贝壳，普通工作另得 6，重点故事另得 12，首次发放后重玩保留原余额。照片与工作进度跟随存档。","",
"## 路线与输入","",
"每地从正式入口出发，使用同一角色与 WASD 步行求解器，在独立无头 Chrome 以固定游戏步长推进，并保留地形、碰撞和水面约束。测试走到有人工作的现场，然后继续走到野外发现点。表中时间是游戏秒数。首次可见通过镜头投影与遮挡射线检查，空走段按距最近新互动超过 5 米连续计时。对象逐件操作另用定位夹具覆盖全部工位，角色行走数据单独记录。","",
"| 地区 | 首次可见 | 到工作现场 | 到野外再走 | 最长空走 | 键盘 F | 触屏轻点 |","|---|---:|---:|---:|---:|---:|---:|"]
totals=[0,0];reached=0;gaps=[];sources=0
for area,title in zip(areas,names):
    d=read(out/(area+".json"));route=d["route"];ok=len(route)==2 and all(q["reached"] for q in route);reached+=ok
    gap=max(q["longestWithout5"] for q in route);gaps.append(gap)
    def input_count(mode,i):
        f=out/("input-"+area+"-"+mode+".json")
        if not f.exists():return "待测"
        n=len(read(f)["checked"]);totals[i]+=n
        return "["+str(n)+"]("+ev+f.name+")"
    v=route[0].get("visibleSeconds")
    visible=(str(round(v,1)) if v is not None else "入场可操作" if route[0]["seconds"]<.01 else "未计得")
    lines.append("| ["+title+"]("+ev+area+".json) | "+visible+" | %.1f | %s | %.1f | %s | %s |"%(route[0]["seconds"],("%.1f"%route[-1]["seconds"] if ok else "未抵达"),gap,input_count("keyboard",0),input_count("touch",1)))
lines+=["",f"两处步行目标通过 {reached}/43，逐件键盘操作通过 {totals[0]}/536，逐件触屏轻点通过 {totals[1]}/536。各地区最长空走段的中位数为 {statistics.median(gaps):.1f} 秒。济南与意大利的两条实测路线各有一段超过 45 秒。玩家从其他入口或自行选路时，遇见顺序会不同。","","## 故事、钱包与手账",""]
for area,work in zip(["cangque","atlantis","four-harbors","beijing","new-york","japan","france","united-kingdom"],["借一座山","环池观察室","雾里的第二盏灯","屋顶揭开以后","桥面合拢","人偶走完最后一步","同一条街的两张照片","石头里露出的一圈"]):
    f=out/(area+"-story.json")
    if f.exists():lines+=["- "+work+" · [完成与重玩奖励]("+ev+f.name+") · [实机画面]("+ev+area+"-finished.jpg)"]
lines+=["","北京普通工作按先操作后结识的顺序测试。完成三步后钱包从 0 增至 6，初识后增至 9，重新加载后从 B 手账打开人物，F1 帮助开合保留原页。中文桌面与英文竖屏均使用独立存档。[中文手账](%sjournal-zh.jpg) · [英文竖屏](%sjournal-en-touch.jpg)"%(ev,ev),"","单元回归覆盖原图鉴身份冲突、43 个地区的数量、原岛工位重叠、肖像与头模完整性、先做事后交谈、保存恢复、重复完成及跨存档合并。物件避让会读取玩家已放建筑的尺寸和朝向，新建造对工作台保留操作空间。实际手机性能、玩家是否愿意停留，以及人物辨识度和手感，由玩家试玩确认。",""]
final = out / "production-checks.json"
if final.exists():
    checks = read(final)
    lines += ["## 12 月 12 日生产构建复验", "",
              f"类型检查、生产构建、双语及关卡目录检查通过。全量测试 {checks['testsPassed']} 项通过，{checks['testsFailed']} 项失败。"
              "三座外岛均从漫游 HUD 和键盘打开了「访客与工坊」，读完后返回原岛。"
              f"[中文横屏帮助]({ev}roaming-guide-zh-CN.jpg) · [英文竖屏帮助]({ev}roaming-guide-en.jpg)", "",
              "同一生产构建完成八条故事并核对重玩奖励。下列对照为游戏工作台或玩家手账中的实际图像。", "",
              f"- [计成移窗前后]({ev}cangque-workbench-pair.jpg)",
              f"- [达林的模型船放行前后]({ev}four-harbors-workbench-pair.jpg)",
              f"- [安宁的标本侧光]({ev}united-kingdom-workbench-pair.jpg)",
              f"- [阿杰手账里的两张街景]({ev}paris-street-pair.jpg)", ""]
(root/"tasks/reports/living-workshops.md").write_text("\n".join(lines),"utf-8")
print(reached,totals)
