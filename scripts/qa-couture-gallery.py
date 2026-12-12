"""Build a self-contained, offline index for the actual renders and QA counters."""
from pathlib import Path
import json,statistics
out=Path("qa/evidence/atlas-couture")
rows=[]
names="日本 埃及 冰岛 巴西 美国 印度 澳大利亚 肯尼亚 中国 法国 意大利 秘鲁 瑞士 希腊 土耳其 墨西哥 北京 上海 广州 南京 济南 杭州 重庆 深圳 英国 西班牙 摩洛哥 挪威 阿联酋 泰国 印度尼西亚 新西兰 纽约 芝加哥 迈阿密 新奥尔良 拉斯维加斯 洛杉矶 旧金山 西雅图".split()
for before in sorted(out.glob('before-*.json')):
 key=before.stem[7:]
 old=json.loads(before.read_text())
 index=(int(key[0])-1)*8+old['specs'][0]['w']
 path=out/('after-'+key+'.json')
 if not path.exists():continue
 new=json.loads(path.read_text())
 assert new['specs']==old['specs']
 old95=round(old['stat']['p95'],1)
 new95=round(new['stat']['p95'],1)
 rows.append([index,key,names[index],len(old['specs']),old95,new95,round((new95/old95-1)*100,1)])
rows.sort()
print(len(rows),'regions',sum(r[3] for r in rows),'pairs')
if rows:
 print('P95 median change',round(statistics.median(r[-1] for r in rows),1),'%', 'over 15%',[(r[1],r[-1]) for r in rows if r[-1]>15])
(out/'summary.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),'utf8')
laps={s.stem[4:]:json.loads(s.read_text('utf8')) for s in out.glob('lap-*.json')}
if laps:
 print('Moving camera',len(laps),'median P95 change',statistics.median(l['difference'] for l in laps.values()),'%',[(k,l['difference']) for k,l in laps.items() if l['difference']>15])
types=json.loads((out/'triangles.json').read_text())[:-2]
show=120 if (out/'studio-119-4.jpg').exists() else 24
vehicles="两厢车 轿车 SUV 旅行车 跑车 敞篷车 复古车 皮卡 出租车 商务车 厢式货车 公交车 双层巴士 校车 房车 货车 越野车 农用车 三轮车 自行车 地铁 快车 缆车 挂车".split()
page="""<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>地图册 · 街头图鉴 / Atlas street studies</title>
<style>
*{box-sizing:border-box}body{background:#f6f4ee;color:#163f42;margin:auto;max-width:1600px;padding:3vw 4vw;font:16px/1.5 system-ui,sans-serif}header{display:flex;align-items:end;justify-content:space-between;flex-wrap:wrap;gap:12px}small{letter-spacing:.18em;font-size:11px;font-weight:650;color:#bc503a}h1{font-size:clamp(24px,3vw,49px);font-weight:600;letter-spacing:.045em;line-height:1.15;margin:.36em 0}nav,.filters{display:flex;gap:8px;flex-wrap:wrap}button,select,a{font:inherit;font-size:14px;cursor:pointer;color:inherit;padding:9px 14px;border:1px solid #16434133;border-radius:30px;text-decoration:none;background:none}button.active,button:hover{background:#164341;color:white}section{margin:22px auto 18px;padding-top:18px;border-top:1px solid #16434142;display:flex;flex-wrap:wrap;align-items:center;gap:12px}article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr));gap:24px 17px}article.cars{grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))}article.pair{grid-template-columns:repeat(2,minmax(0,1fr))}figure{margin:0;overflow:hidden}figcaption{padding:.54em 0;font-size:14px}img{display:block;width:100%;border-radius:9px;cursor:zoom-in}footer{font-size:13px;color:#536461;margin:26px 0}dialog{max-width:98vw;max-height:98vh;padding:0;border:0;background:transparent}dialog::backdrop{background:#071d21e6}dialog img{width:auto;max-width:95vw;max-height:90vh;cursor:zoom-out}aside{margin-top:18px;display:flex;gap:8px;flex-wrap:wrap}@media(max-width:720px){article.pair{grid-template-columns:1fr}article{grid-template-columns:1fr 1fr}body{padding:5vw}button,select{font-size:13px;padding:7px 10px}}
</style><header><div><small>SLIMEFABLE &nbsp; / &nbsp; WORLD ATLAS • 01–05</small><h1>五卷街头图鉴</h1></div><nav></nav></header>
<section></section><article></article><aside></aside><footer></footer><dialog onclick="this.close()"><img alt="放大图"></dialog>
<script>
const rows=ROWS,laps=LAPS,models=MODELS,vehicles=VEHICLES;
const $=s=>document.querySelector(s);
let collection=-1;
const series=['日常 / Everyday','通勤 / Office','夏日 / Summer','远行 / Trail','海岸 / Beach','雨季 / Rain','街头 / Street','手艺 / Craft','礼服 / Formal','运动 / Sport','湖畔 / Lake','夜色 / Evening'];
let tab=location.hash==='#vehicles'?1:location.hash==='#streets'?2:0,angle=0,region=Math.max(0,rows.findIndex(r=>r[1]==='3-shanghai')),vehicle=true;
function btn(t,fn,active){let b=document.createElement('button');b.textContent=t;b.onclick=fn;b.classList.toggle('active',!!active);return b}
function fig(path,label){const el=document.createElement('figure'); el.innerHTML='<img loading="lazy" alt="'+label+'" src="'+path+'.jpg"><figcaption>'+label+'</figcaption>';el.firstChild.onclick=()=>{$('dialog img').src=path+'.jpg';$('dialog').showModal()};$('article').append(el)}
function render(){
 for(let s of ['section','article','nav','aside'])$(s).replaceChildren();
 ['人物穿搭 / People','交通工具 / Vehicles','街景对照 / Streets','访客与工坊 / Cast'].forEach((title,i)=>$('nav').append(btn(title,()=>{tab=i;angle=0;render()},tab===i)));
 $('article').className=['','cars','pair','cars'][tab];
 if(tab<2){
 (tab?['前侧 · Front','后侧 · Rear','轮组 · Wheels','驾驶位 · Cabin']:['正面 · Front','侧面 · Side','背面 · Back','肖像 · Portrait','迈步 · Stride']).forEach((name,i)=>$('section').append(btn(name,()=>{angle=i;render()},angle===i)));
 if(!tab&&OUTFITS>24){
  const s=document.createElement('select');
  s.add(new Option('精选 24 款 / Edit',-1));
  series.forEach((name,j)=>s.add(new Option(name,j)));
  s.add(new Option('全部 120 款 / All',12));
  s.value=collection;s.onchange=()=>{collection=+s.value;render()};$('section').append(s)
 }
 const items=tab||collection<0?Array.from({length:24},(_,i)=>i):Array.from({length:collection===12?120:10},(_,j)=>((collection===12?0:collection*10)+j)*113%120);
 for(const i of items)fig('studio-'+(tab?models[i][0]:i)+'-'+angle,tab?vehicles[i]+' / '+models[i][0]+' · '+models[i][1].toLocaleString()+' △':'LOOK &nbsp; '+String(i+1).padStart(2,'0')+'　·　搭配 '+String(1+(i*17)%120).padStart(3,'0'));
 $('footer').textContent=tab?'同一套程序化几何在中性布光下的展示。非机动车及无驾驶室车型的局部视图展示对应结构。':'程序化人物的中性布光展示。迈步图用于查看关节形态，实际步态以街景为准。';
 }else if(tab===3){
 $('section').textContent='剧情人物与互动实录 / In-game captures';
 [['atlas-people/mei-lanfang-scene','梅兰芳'],['atlas-people/lin-huiyin-scene','林徽因'],['living-workshops/beijing-field','北京 · 工坊'],['living-workshops/beijing-bench','北京 · 工作台'],['atlas-us/new-orleans-view-0','新奥尔良 · 街头乐队'],['atlas-us/new-york-view-0','纽约 · 球场'],['chicago-day','芝加哥 · 日间'],['chicago-night','芝加哥 · 夜间']].forEach(([file,label])=>fig(file,label));
 $('footer').textContent='实机画面保留游戏界面和现场光照。';
 }else if(rows.length){
 let [i,key,name,count,old,now,delta]=rows[region];
 if(count<2)vehicle=false;
 const select=document.createElement('select');rows.forEach(([n,k,t],j)=>select.add(new Option('卷 '+k[0]+'　'+t+' / '+k.slice(2),j)));
 select.value=region;select.onchange=()=>{region=+select.value;render()};
 const next=d=>{region=(region+d+rows.length)%rows.length;render()};
 $('section').append(btn('←',()=>next(-1)),select,btn('→',()=>next(1)),btn('街景 / Street',()=>{vehicle=false;render()},!vehicle));
 if(count>1)$('section').append(btn('车辆 / Road',()=>{vehicle=true;render()},vehicle));
 fig('before-'+key+'-'+Number(vehicle),'原版 / Before');fig('final-'+key+'-'+Number(vehicle),'升级 / After');
 $('aside').textContent='街景预热后 P95　'+old+' → '+now+' ms　'+(delta>0?'+':'')+delta+'%';
 if(laps[key])$('aside').textContent+='　　移动镜头 P95　'+laps[key].old.p95+' → '+laps[key].new.p95+' ms';
 $('footer').textContent='原景固定相机，保留遮挡或主体出画的样本。街景帧时间来自每区首个机位的 60 帧，移动镜头另取预热后的 80 帧，浏览器刷新间隔和其他负载会影响测量。';
 }
}
document.onkeydown=e=>{if(tab===2&&e.target.tagName!=='SELECT'&&['ArrowLeft','ArrowRight'].includes(e.key)){region=(region+rows.length+(e.key==='ArrowLeft'?-1:1))%rows.length;render()}};
render()
</script></html>"""
for key,data in [('OUTFITS',show),('ROWS',rows),('LAPS',laps),('MODELS',types),('VEHICLES',vehicles)]:
 page=page.replace(key,json.dumps(data,ensure_ascii=False))
(out/'index.html').write_text(page,'utf8')

