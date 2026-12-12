"""Write the production cast/reference index from the frozen identities and actual assets."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1];d=root/"content/workshops"
cast=json.loads((d/"people.json").read_text("utf-8"));arts={a["id"]:a for a in json.loads((d/"activities.json").read_text("utf-8"))}
regions="北京 上海 广州 南京 济南 杭州 重庆 深圳 纽约 芝加哥 迈阿密 新奥尔良 拉斯维加斯 洛杉矶 旧金山 西雅图 日本 埃及 冰岛 巴西 美国 印度 澳大利亚 肯尼亚 中国 法国 意大利 秘鲁 瑞士 希腊 土耳其 墨西哥 英国 西班牙 摩洛哥 挪威 阿联酋 泰国 印尼 新西兰 沧阙岛 亚特兰蒂斯 四津岛".split()
areas=list(dict.fromkeys(p["region"] for p in cast));assert len(regions)==len(areas)==43
lines=["# 工作手账人物与肖像依据","","共 144 个收藏身份。三座虚构外岛以时光访客身份邀请人物，史实与游戏对白分开记录。美术采用 16 张九宫格原稿，每张按从左到右、从上到下裁出九人，近景头模使用各自肖像拟合。",""]
for r,zh in zip(areas,regions):
    lines+=["## "+zh,"","| 人物 | 身份与年代 | 玩家参与 | 资料与造型 |","|---|---|---|---|"]
    for i,p in enumerate(cast):
        if p["region"]!=r:continue
        years="–".join(v for v in [p["birth"],p["death"]] if v)
        ref="[历史图像]("+p["reference"]+")" if p["reference"] else "时代、地区与职业复原"
        portrait="[游戏肖像](../../../content/workshops/portraits/"+p["id"]+".webp)"
        lines.append("| "+p["zh"]+" · "+p["en"]+" | "+p["role"]+" "+years+" | "+arts[p["work"]]["title"][0]+" | [人物资料]("+p["source"]+") · "+ref+" · "+portrait+" |")
    lines.append("")
(root/"tasks/cards/living-workshops/identities.md").write_text("\n".join(lines),"utf-8")
