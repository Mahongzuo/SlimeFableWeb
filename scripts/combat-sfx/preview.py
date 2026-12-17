"""Build an offline audition page and a short reel using decoded in-game banks."""
import base64
import json
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'qa/evidence/combat-sfx'
OUT.mkdir(parents=True, exist_ok=True)
OLD = Path(sys.argv[1])
SR = 44100
names = {
    'wind': ['风', '疾风步', '岚刃回旋', '天穹龙卷', '复苏之风'],
    'fire': ['火', '爆炎弹', '熔火喷发', '天坠爆炎', '燃身龙息'],
    'water': ['水', '水牢泡', '回澜', '凝时回澜', '寒霜吐息'],
    'volt': ['雷', '落雷', '连锁闪电', '万钧雷狱', '引雷'],
    'stone': ['物', '崩岩拳', '裂地石脊', '断界一线', '蓄力碎地'],
    'dark': ['暗', '影袭', '千裂', '蚀界黑洞', '引力牵引'],
}
banks = {}


def read(path):
    samples, sr = sf.read(path, always_2d=True)
    if sr != SR:
        samples = signal.resample_poly(samples,SR,sr,axis=0)
    return np.broadcast_to(samples,(len(samples),2))


def join(parts, gap=.16):
    rest = np.zeros((int(SR*gap),2))
    return np.concatenate([part for x in parts for part in (x,rest)])


def layer(items):
    mix = np.zeros((max(round(t*SR)+len(x) for t,x in items), 2))
    for t,x in items:
        i = round(t*SR)
        mix[i:i+len(x)] += x
    return mix


def encode(x):
    import io
    buf = io.BytesIO()
    sf.write(buf, x*.83, SR, format='MP3')
    return base64.b64encode(buf.getvalue()).decode()


for old in [True,False]:
    path = OLD/'element-clips.json' if old else ROOT/'src/audio/element-clips.json'
    regions = json.loads(path.read_text())
    for bank,clips in regions.items():
        x = read((OLD if old else ROOT/'public/audio/elements')/(bank+'.ogg'))
        if old:
            # Approximate the legacy effects bus without music or the game's master limiter.
            x = signal.sosfilt(signal.butter(2,3700,fs=SR,output='sos'),x,axis=0)
        for key,(at,d) in clips.items():
            banks[old,bank,key] = x[round(at*SR):round((at+d)*SR)]
attack = read(ROOT/'public/audio/slime/attack.ogg')*.92
items = []
reel = []


def add(group,label,new,old=None):
    items.append(dict(group=group,label=label,new=encode(new),old=encode(old) if old is not None else None))


for bank,(label,e,r,q,hold) in names.items():
    def clip(key,old=False):
        return banks[old,bank,key]
    def combo(old):
        return layer([(t,attack if bank=='stone' else clip('basic'+str(i+1),old))
                      for i,t in enumerate((0,.31,.65,1.03))])
    def sequence(key,*extras):
        return layer([(0,clip(key))]+[(t,clip(k)) for t,k in extras])
    ult = sequence('Q', *dict(water=[(0,'open'),(.62,'drop1'),(1,'drop2'),(1.43,'drop3'),(1.83,'drop4'),(2.5,'burst')],
                              fire=[(1.3,'fall'),(3.05,'release')],stone=[(1.2,'release')],dark=[(2.1,'release')]).get(bank, []))
    if bank!='stone':
        reel.append(join([combo(False),clip('R' if bank in ['wind','dark'] else 'E')]))
    add(label,'原声保留' if bank=='stone' else '四段普攻',combo(False),combo(True) if bank!='stone' else None)
    add(label,'E · '+e,clip('E'),clip('E',True))
    add(label,'R · '+r,clip('R'),clip('R',True))
    add(label,'Q · '+q,ult,clip('Q',True))
    add(label,hold,join([clip('channel')]+[clip(k) for k in ['throw','smash'] if (False,bank,k) in banks],.025))
    add(label,'命中三段',join([clip(k) for k in ['contact','heavy','reaction']]))
    if bank in ['fire','water','stone']:
        reel.append(ult)
for label,keys in [('剑',['slash1','slash2','slash3','slash4','draw','cut','seal','break']),
                   ('铃',['frost','icicle','fall']),('花',['petal','note','chord1','chord2','chord3','finale'])]:
    add('幻形',label,join([banks[False,'forms',k] for k in keys],.05))

track = join(reel,.25)
sf.write(OUT/'试听串烧.mp3',track*.86,SR)
print(round(len(track)/SR,2),'seconds, peak',abs(track).max())
page = """<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>凝露岛 · 战斗声音对照</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f4ed;color:#213f42;font:15px/1.7 system-ui,"Microsoft YaHei",sans-serif}
main{max-width:970px;margin:auto;padding:5vh 4vw}header,nav,section{display:flex;align-items:center;gap:9px}
header{justify-content:space-between}h1{font-size:clamp(23px,4vw,35px);margin:0}small{letter-spacing:.2em}p{color:#506766}
nav{position:sticky;top:0;background:#f6f4ed;padding:14px 0;z-index:1;flex-wrap:wrap;border-bottom:2px solid #c8d4cb}
button{background:#fffdf8;border:1px solid #cdd9d2;color:inherit;font:inherit;cursor:pointer;padding:10px;border-radius:9px;transition:background .12s}
button:hover{border-color:#508781;background:#e5efeb}button.active{background:#145958;color:white;border-color:transparent}
button:disabled{opacity:.47;cursor:default}section{padding:13px 0;border-bottom:1px solid #d7dfda}
b{font-size:19px;min-width:44px}article{flex:1;display:grid;grid-template-columns:repeat(6,1fr);gap:7px}
article button{font-size:14px;padding:12px 3px}nav button{padding:7px 17px}output{margin-left:auto}
@media(max-width:760px){article{grid-template-columns:repeat(3,1fr)}output{width:100%}b{min-width:27px}section{gap:5px}}
</style><main><header><div><small>SLIME FABLE　/　SOUND STUDY</small><h1>凝露岛 · 战斗声音对照</h1></div><button id="stop">停止播放</button></header>
<p>点招式试听，再切换版本重听同一招。物理普攻沿用原录音。灰色格表示旧版没有独立样本。</p>
<nav><button id="newer" class="active">新版</button><button id="older">旧版</button><output id="status">选择一招开始</output></nav>
<div id="grid"></div><p>取自游戏压缩声库，单独编排试听。连击间隔、蓄力和释放时间为示例，旧版 Q 只放起手。实战还会叠加打击、环境和配乐。</p></main>
<script>
const data=DATA, grid=document.querySelector('#grid'),state=document.querySelector('output'),audio=new Audio();
let mode='new',selected,group,area;
function stopSound(){audio.pause();document.querySelectorAll('article button').forEach(b=>b.classList.remove('active'));state.textContent='已停止'}
function play(i){
 stopSound();selected=i;const item=data[i];
 if(!item[mode]){state.textContent='此项仅新版可听';return}
 document.querySelectorAll('article button')[i].classList.add('active');
 state.textContent=item.group+' · '+item.label;
 audio.src='data:audio/mpeg;base64,'+item[mode];audio.play().catch(e=>{if(e.name!=='AbortError')state.textContent='音频无法播放'});
}
audio.onended=stopSound;
data.forEach(({group:g,label},i)=>{
 if(group!==g){group=g;const section=document.createElement('section');section.innerHTML='<b>'+g+'</b><article></article>';grid.append(section);area=section.lastChild}
 const b=document.createElement('button');b.textContent=label;b.onclick=()=>play(i);area.append(b)
});
for(const id of ['newer','older'])document.getElementById(id).onclick=()=>{
 mode=id==='newer'?'new':'old';document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.id===id));
 document.querySelectorAll('article button').forEach((b,i)=>b.disabled=!data[i][mode]);
 if(selected!=null)play(selected)
};
document.querySelector('#stop').onclick=()=>{stopSound();selected=null};document.onkeydown=e=>{if(e.key==='Escape')document.querySelector('#stop').click()};
</script></html>"""
(OUT/'index.html').write_text(page.replace('DATA',json.dumps(items,ensure_ascii=False)),encoding='utf8')
