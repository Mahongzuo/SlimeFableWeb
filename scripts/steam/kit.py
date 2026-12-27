"""Assemble an offline review folder, never a SteamPipe build."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
from html import escape
import csv, hashlib, json
from shutil import copyfile
from collections import Counter

base=Path("release/steam")
store=base/"store"
audit=base/"audit"
docs=Path("docs/steam")
ach=json.loads((docs/"achievements.json").read_text(encoding="utf-8"))
shots=sorted((store/"screenshots").glob("*.jpg"))
fresh=sorted(Path("qa/evidence/steam/current").glob("*.jpg"))
(store/"current").mkdir(exist_ok=True)
for image in fresh:
    copyfile(image,store/"current"/image.name)

def gallery(path):
    name=escape(path.relative_to(store).as_posix())
    return f'<a href="{name}"><img src="{name}" alt="{name}" loading="lazy"><span>{name}</span></a>'

def copy(lang):
    text=(docs/"store.md").read_text(encoding="utf-8").split("## "+lang+"\n")[1].split("\n## ")[0]
    def block(s):
        safe=escape(s.replace("**",""))
        return f"<h3>{safe}</h3>" if s.startswith("**") else f"<p>{safe}</p>"
    return "".join(block(t.strip()) for t in text.split("\n\n") if t.strip())

art=lambda lang: "".join(gallery(p) for p in sorted((store/lang).glob("*.png")))
films=[json.loads(f.read_text(encoding="utf8")) for f in sorted((store/"trailers").glob("*.json"))]
assert [f['key'][:2] for f in films]==[f'{n:02}' for n in range(7)]
highlights=[
 "升空、远航、五卷地图、盖房种菜、球场和时光门。",
 "从发射台飞向星图，降落在烟雨星，穿过星菇林，追寻极光。",
 "从选址、加层、换屋顶到摆家具、保存蓝图和进屋。再去菜地看番茄成熟。",
 "从上海街头出发，逐卷游览 40 处风景。展开地名可直接跳转。",
 "驾船和水上飞机出海，游览水晶宫和悬崖城堡，再潜入珊瑚礁。",
 "篮球、足球、网球、羽毛球和游泳。比赛结束后回家照顾小伙伴。",
 "在港口遇见爱因斯坦，走进齐白石的画桌，再看分身、元素、塔防、三消和战斗。"
]
def player(n):
    film=films[n]
    base="trailers/"+film['key']
    return f'<video controls playsinline preload="none" id="film{n}" aria-label="{escape(film["zh"])}" poster="{base}.jpg" src="{base}.mp4"></video>'
def title(n):
    f=films[n]
    t=round(f['duration'],1)
    return f"{n:02}　{escape(f['zh'])}　{int(t//60)}:{t%60:04.1f}"
def details(n):
    f=films[n]
    base="trailers/"+f['key']
    chapters=''
    for i,s in enumerate(f['shots']):
        if not s['zh']:continue
        if n==3 and i>=2 and (i-2)%8==0:chapters+=f"<b>第 {(i-2)//8+1} 卷</b>"
        chapters+=f'<button type="button" data-index="{n}" data-frame="{s["start"]}">{escape(s["zh"])}</button>'
    return f"""<h3>{title(n)}</h3><div class="en">{escape(f["en"])}</div><p>{highlights[n]}</p>
    <div class="media"><a href="{base}.mp4">打开 MP4</a><a href="{base}.jpg">封面原图</a><a href="{base}.json">镜头清单</a></div>
    <details><summary>跳到指定镜头</summary>{chapters}</details>"""
reels="".join(f'<article>{player(n)}{details(n)}</article>' for n in [2,1,4,3,5,6])
cards=[]
for a in ach:
    label=escape(a["id"])
    cards.append(f"""<article><div><img src="achievements/{label}.png" alt="解锁"><img src="achievements/{label}_locked.png" alt="锁定"></div>
    <code>{label}</code><h3>{escape(a["zh"])} · {escape(a["en"])}</h3><p>{escape(a["condition"])}</p><small>{escape(a["description"])}</small></article>""")
html="""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>史莱姆寓言 · Steam 素材核对</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:0 4vw 64px;background:#f5f5eb;color:#143e3e;font:16px/1.7 "Segoe UI","Microsoft YaHei",sans-serif;max-width:1440px}
nav,header,section,article{border-radius:18px}nav{display:flex;gap:18px;align-items:center;padding:18px 0;flex-wrap:wrap}nav b{margin-right:auto}a{color:#236559;text-decoration:none}a:hover{color:#9b4923;text-decoration:underline}
header{background:#124343;color:#ffffee;padding:24px;display:grid;grid-template-columns:1.2fr 1fr;gap:20px;align-items:center}
header img,video{width:100%;border-radius:12px}header p{font-size:14px;margin:8px 0}h1,h2{line-height:1.25}h2{margin-top:48px;border-bottom:2px solid #b1cfc3;padding-bottom:10px}h3{font-size:17px;margin:18px 0 4px}
.grid,.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:16px}.pair{grid-template-columns:1fr 1fr}.grid a,article,section{background:white;border-radius:16px;padding:16px;overflow-wrap:anywhere}.grid a img{display:block;width:100%;height:202px;object-fit:contain;background:#e5f0e9;border-radius:8px}
span,small,code{font-size:13px;color:#486864}article img{width:64px;margin-right:8px;border-radius:12px}article p{margin:0}section{padding:14px 24px}section p{margin:0 0 12px}article h3{margin-top:4px}
header{grid-template-columns:1.7fr 1fr}header a,header summary,header .en{color:#ffe3aa}
video{display:block;background:#143e3e;aspect-ratio:16/9;scroll-margin:18px}video+h3{margin-top:12px}
.en{font-size:13px;color:#47736a;letter-spacing:.05em}.media{display:flex;flex-wrap:wrap;gap:14px;font-weight:bold;font-size:14px}
summary,button{cursor:pointer}details{margin-top:9px;font-size:14px}button{font:inherit;border:0;border-radius:8px;background:#e8f2ea;color:#214946;padding:5px 9px;margin:4px 5px 2px 0}button:hover{background:#fed89d}details b{display:block;margin-top:8px}
@media(max-width:800px){header,.pair{grid-template-columns:1fr}header{padding:12px}nav{gap:10px}} </style>
<nav><b>史莱姆寓言　/　SlimeFable</b><a href="#reels">六部专题</a><a href="#copy">中英文案</a><a href="#art">商店与库</a><a href="#shots">实机截图</a><a href="#awards">成就</a></nav>
<header>"""+player(0)+"""<div><p>首位推荐　/　综合预告　·　Windows x64</p>"""+details(0)+"""</div></header>
<h2 id="reels">六部玩法专题</h2><p>免费完整版　·　本地候选片，尚未提交 Steam。含网页实录、游戏内运镜与项目既有录像，音乐和音效为后期配制。番茄生长使用延时。定版后需复核画面与授权。</p>
<div class="pair">"""+reels+"""</div>
<section style="margin-top:16px"><details><summary>早期综合预告　·　59.5 秒　/　仅供对照，含旧版素材，请勿上传</summary><video controls playsinline preload="none" poster="screenshots/"""+shots[0].name+"""" src="SlimeFable-Gameplay.mp4"></video><a href="SlimeFable-Gameplay.mp4">打开原片</a></details></section>
<script>
document.addEventListener("play",event=>{for(const v of document.querySelectorAll("video"))if(v!==event.target)v.pause()},true)
document.addEventListener("click",event=>{
 const b=event.target.closest("button[data-frame]")
 if(!b)return
 const v=document.getElementById("film"+b.dataset.index)
 v.currentTime=Number(b.dataset.frame)/30
 v.scrollIntoView({block:"center"})
 v.play().catch(()=>{})
})
</script>
<h2 id="copy">商店文案</h2><div class="pair"><section>"""+copy("简体中文")+"</section><section>"+copy("English")+"""</section></div>
<h2 id="art">商店和库素材</h2><div class="grid">"""+art("zh-CN")+art("en")+art("common")+gallery(store/"common/app.jpg")+"""</div>
<h2 id="shots">Windows 验证版实机截图</h2><div class="grid">"""+"".join(gallery(store/"current"/p.name) for p in fresh)+"""</div>
<h2>早期实机录像候选帧</h2><div class="grid">"""+"".join(gallery(p) for p in shots)+"""</div>
<h2 id="awards">40 项成就　·　<a href="achievements.csv">双语登记表</a></h2><div class="grid">"""+"".join(cards)+"</div></html>"
(store/"index.html").write_text(html,encoding="utf-8")
from ledger import ledger
ledger()
zip_path=base/"Steam-Store-Kit.zip"
with ZipFile(zip_path,"w") as z:
    for folder,alias in [(docs,"docs"),(store,"store"),(audit,"audit")]:
        for p in sorted(folder.rglob("*")):
            if not p.is_file() or p.suffix.lower() not in {".png",".jpg",".md",".csv",".json",".mp4",".html"}:
                continue
            z.write(p,alias+"/"+p.relative_to(folder).as_posix(),ZIP_STORED if p.suffix in (".mp4",".png",".jpg") else ZIP_DEFLATED)
with ZipFile(zip_path) as z:
    assert z.testzip() is None
    assert len([n for n in z.namelist() if n.startswith("store/achievements/")])==80
    print("Verified",len(z.namelist()),"files in",zip_path)
with zip_path.open("rb") as f:
    print("SHA256",hashlib.file_digest(f,"sha256").hexdigest())
