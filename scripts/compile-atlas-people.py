"""Build gameplay profiles from the approved roster, local stories and verified records."""
import argparse
import json
from pathlib import Path
from PIL import Image,ImageStat

root=Path(__file__).resolve().parents[1]
card=root/"tasks/cards/atlas-people"
assets=root/"content/people/atlas"
def read(file):
    return json.loads(file.read_text(encoding="utf-8"))

def topic(title,text,source):
    return dict(title=title,text=text,source=source)

def fact_topics(p,r):
    zh,en=p["zh"],p["en"]
    facts=[]
    for key,title,cn,english in [
        ("work",["代表作品","A notable work"],"的代表作有","’s notable works include "),
        ("instrument",["手中的乐器","The instrument"],"演奏过"," played "),
        ("sport",["运动项目","The sport"],"参加的项目包括"," competed in "),
        ("school",["学习经历","Where I studied"],"曾在这里学习："," studied at "),
        ("award",["荣誉与作品","Recognition"],"获得过"," received "),
        ("movement",["艺术传统","An artistic movement"],"的创作与这一艺术流派有关：","’s work is associated with "),
    ]:
        values=[pair for pair in r.get(key,[]) if len(pair)==2 and all(pair)]
        if not values:continue
        c,e=values[0]
        facts.append(topic(title,[zh+cn+c+"。",en+english+e+"."],r["source"]))
    if r.get("born") and r.get("birthplace"):
        place=r["birthplace"][0]
        facts.append(topic(["故事的起点","Where the story begins"],[f'{zh}于{r["born"]}年出生在{place[0]}。',f'{en} was born in {place[1]} in {r["born"]}.'],r["source"]))
    return facts

def appearance(p,cast,picture,face):
    code=cast["design"];role=cast["role"]
    kind=code[2:];feminine=code[0]=="f"
    ancient=kind in ["Ancient","Top","Robe"]
    hair="bun" if feminine and ancient else "topknot" if ancient else "waves" if feminine else "parted"
    hair={"Up":"bun","Bob":"bob","Curls":"curls","Braid":"braids","Wig":"waves","Beard":"parted"}.get(kind,hair)
    dress="cross-robe" if ancient else "dress" if feminine else "suit"
    if kind in ["Run","Climb","Fly","Racket","Hat","Ball","Explorer","Guitar","Camera","Design","Painter"]:dress="jacket"
    cloth,haircolor,skin=0x455968,0x35302e,0xb7896e
    swatch=[]
    if picture.exists():
        with Image.open(picture) as im:
            w,h=im.size
            def sample(rect):
                box=tuple(int(v*(w if i%2==0 else h)) for i,v in enumerate(rect))
                r,g,b=ImageStat.Stat(im.crop(box).convert("RGB")).median
                return int(r)*65536+int(g)*256+int(b)
            cloth=sample((.2,.92,.35,.98))
            haircolor=sample((.41,.14,.54,.21))
            for row in range(4):
                for col in range(9):
                    u,v=.11+col*.087,.84+row*.042
                    swatch.append(sample((u,v,u+.052,v+.029)))
    if face.exists():
        skin=read(face)["color"][205]
    gear="book"
    if any(s in role for s in ["painter","portraitist","printmaker","sculptor","artist"]):gear="brush"
    if any(s in role for s in ["architect","engineer","designer"]):gear="slate"
    if kind in ["Explorer","Climb","Fly"]:gear="compass"
    if any(s in role for s in ["singer","performer","actor","dancer","runner","musician","player","guitarist","pianist","skater"]):gear="none"
    body={"Run":.89,"Ball":1.09,"Climb":.94}.get(kind,1)
    def shade(value,ratio,light):
        comp=[max(0,min(255,int(((value>>s)&255)*ratio+light))) for s in (16,8,0)]
        return (comp[0]<<16)+(comp[1]<<8)+comp[2]
    trim=shade(cloth,.76,8)
    accent=shade(cloth,.94,32)
    return dict(presentation="feminine" if feminine else "masculine",age={"Y":"young","M":"mature","E":"elder"}[code[1]],
        hair=hair,face="oval" if feminine else "angular",build=body,height=1.66 if feminine else 1.76,
        beard="long" if kind=="Beard" else "moustache" if kind=="Moustache" else "none",
        cap={"Turban":"turban","Veil":"veil","Hat":"traveller"}.get(kind,"none"),
        accessory={"Glasses":"glasses","Scarf":"scarf","Braid":"necklace"}.get(kind,"none"),
        skin=skin,hairColor=haircolor,cloth=cloth,trim=trim,accent=accent,swatch=swatch,dress=dress,tool=gear,hand="left" if p["id"]=="jimi-hendrix" else "right")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ready-only",action="store_true",help="Publish just the finished portrait batches.")
    args=parser.parse_args()
    roster=read(card/"roster.json");sources=read(card/"sources.json");fields=read(card/"fields.json")
    corrected=read(card/"source-overrides.json")
    greetings=read(card/"greetings.json")
    observations=read(card/"observations.json")
    cast={c["id"]:c for c in read(card/"casting.json")}
    stories={s["id"]:s["local"] for s in read(card/"local-stories.json")}
    pilot={s["id"]:s for s in read(card/"portrait-pilot.json")}
    result=[]
    for p in roster:
        k=p["id"];image=assets/"portraits"/(k+".webp");face=assets/"faces"/(k+".json")
        if args.ready_only and not image.exists():continue
        if not args.ready_only and not image.exists():raise ValueError("Missing portrait: "+k)
        r=corrected.get(k,sources.get(k))
        if r is None:raise ValueError("Missing primary record: "+k)
        source=r.get("biography",r["source"])
        field=[fields[cast[k]["role"]],cast[k]["role"]]
        facts=r.get("topics") or fact_topics(p,r)
        role=cast[k]["role"];look=appearance(p,cast[k],image,face)
        if k in pilot:
            sample=pilot[k];look.update(sample["look"]);topics=sample["topics"]
            topics=[dict(t,source=t.get("source",source)) for t in topics]
            if k=="jimi-hendrix":look["hand"]="left"
        else:
            topics=[topic(["为什么在这里相遇？","Why meet here?"],stories[k],source)]+facts[:2]
            if len(topics)<3 and k in observations:
                topics.append(observations[k])
            if len(topics)!=3:raise ValueError("Missing topics: "+k)
        if role in ("photographer","Great Wall photographer"):look["tool"]="camera"
        if "guitar" in role or k=="jimi-hendrix":look["tool"]="guitar"
        if role=="sitar player":look["tool"]="sitar"
        if role in ("flutist","reed musician","folk musician"):look["tool"]="woodwind"
        if role=="jazz trumpeter":look["tool"]="trumpet"
        if role in ("tennis player","badminton player"):look["tool"]="racket"
        if role=="basketball player":look["tool"]="basketball"
        if role in ("singer","jazz singer","gospel singer","entertainer"):look["tool"]="microphone"
        if role=="astronomer":look["tool"]="telescope"
        if role=="chef":look["tool"]="spoon"
        if role in ("mountaineer","geologist","polar explorer","explorer"):look["dress"]="field-shell"
        if role in ("basketball player","badminton player","tennis player","sprinter","hurdler","distance runner","marathon runner"):look["dress"]="sports-kit"
        if role=="chef":look["dress"]="chef-coat"
        if role in ("photographer","sculptor","glass artist","physician"):look["dress"]="work-coat"
        if k in ("zhang-ailing","zhou-xuan","lin-huiyin","ruan-lingyu"):look["dress"]="qipao"
        if k in ("hokusai","hiroshige"):look.update(dress="cross-robe",hair="topknot")
        result.append(dict(**p,field=field,greeting=greetings[k],source=source,reference=r.get("portraitReference",source),topics=topics,look=look,role=role,
             portraitBasis="reconstruction" if k in ("li-qingzhao","xin-qiji","su-shi","bai-juyi") else "portrait" if r.get("born",1900)<1800 else "photograph"))
    stories={}
    for p in result:
        stories.setdefault(p["region"],{})[p["id"]]=p.pop("topics")
    (assets/"stories").mkdir(exist_ok=True)
    for region,group in stories.items():
        (assets/"stories"/(region+".json")).write_text(json.dumps(group,ensure_ascii=False,indent=1)+"\n",encoding="utf-8")
    (assets/"profiles.json").write_text(json.dumps(result,ensure_ascii=False,indent=1)+"\n",encoding="utf-8")
    print("Compiled",len(result),"people and",sum(len(s) for g in stories.values() for s in g.values()),"topics")

if __name__=="__main__":
    main()
