"""Cut real SlimeFable captures. Nothing here edits the user's save or game."""
from pathlib import Path
import json,subprocess as sp,sys,math,os
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from functools import lru_cache

work=Path('.cache/steam/reels')
out=Path('release/steam/store/trailers')
out.mkdir(exist_ok=True,parents=True)
music=Path('public/audio/journal')
archive=Path('qa/promo/clips')
FPS=30
rate=48000
def cmd(*args):
 sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*map(str,args)],check=True)
def timecode(n):
 s=n/30
 return f'0:{int(s//60):02}:{s%60:05.2f}'
header="""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
ScaledBorderAndShadow: yes
WrapStyle: 2
YCbCr Matrix: TV.709
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: han,Source Han Serif SC Heavy,60,&H00EDFAFF,&H0,&H00384518,&H700F1F0C,0,0,0,0,100,100,3,0,1,0,0,7,0,0,0,1
Style: sub,Noto Sans SC Medium,28,&H00ADEDF6,&H0,&H00120E09,&H7020311C,0,0,0,0,100,100,1,0,1,0,0,7,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
def label(start,stop,zh,en,where):
 x,y=(92,803) if where=='L' else (93,73) if where=='T' else (1210,78) if where=='R' else (1130,797)
 w=int(max(len(zh)*61+100,len(en)*16+95,337))
 if x+w>1840:x=1840-w
 def line(layer,style,dx,dy,delay,txt):
  a=start+delay
  xx=x+dx;yy=y+dy
  return f'Dialogue: {layer},{timecode(a)},{timecode(stop)},{style},,0,0,0,,{{\\move({xx-23},{yy},{xx},{yy},0,290)\\fad(185,170)}}'+txt+'\n'
 bg=r'{\p1\1c&H393B09&\1a&H23&}'+f'm 0 9 l 18 1 {w-8} 5 {w} 51 {w-13} 90 {w-9} 128 69 134 3 129 6 83'
 gold=r'{\p1\1c&H70CEFF&}m 0 0 l 7 0 5 88 2 101 0 80'
 star=r'{\p1\1c&H7BDFFF&}m 11 0 l 14 9 22 12 14 15 11 25 8 15 0 12 8 9'
 return (line(0,'sub',0,0,0,bg)+line(1,'sub',17,17,0,gold)+line(1,'sub',w-31,-4,2,star)
 +line(2,'han',39,8,2,zh)+line(2,'sub',42,82,4,en))
@lru_cache(None)
def sample(name):
 f=music/(name+'.mp3')
 if name.startswith('env-'):f=Path(Path('.cache/steam/source.txt').read_text().strip())/'audio/environment'/(name[4:]+'.ogg')
 x,r=sf.read(str(f),dtype='float32',always_2d=True)
 if r!=rate:x=resample_poly(x,rate//math.gcd(r,rate),r//math.gcd(r,rate),axis=0)
 if x.shape[1]==1:x=np.repeat(x,2,axis=1)
 return x
def score(folder,track,frames,fx):
 n=frames*(rate//30)
 s=sample(track)
 wave=np.tile(s,((n+len(s)-1)//len(s),1))[:n].copy()
 wave*=.115/max(.0001,np.sqrt(np.mean(wave**2)))
 for offset,key in fx:
  t=int(offset*rate)
  if t>=n:continue
  x=sample(key)[:n-t]
  wave[t:t+len(x)]+=x*(.28 if key.startswith('env-') else .17)/max(.001,np.max(np.abs(x)))
 wave[:7200]*=np.linspace(0,1,7200)[:,None]
 wave[-72000:]*=np.linspace(1,0,72000)[:,None]**1.45
 sf.write(folder/'mix.wav',.85*np.tanh(1.3*wave),rate)
def cut(key,zh,en,musicName,poster,edits):
 if sys.argv[1:] and key[:2] not in sys.argv[1:]:return
 d=work/key;d.mkdir(exist_ok=True)
 captions=header;trace=[];fx=[];inputs=[];total=0
 for row in edits:
  ref,seconds,offset,title,translation,pos,sound=row
  n=round(seconds*30);first=round(offset*30)
  if ref[0].isdigit():
   files=[archive/(ref+'.mp4')] if (archive/(ref+'.mp4')).exists() else list(archive.glob(ref+'_*.mp4'));assert len(files)==1,files
   src=files[0]
  else:src=work/(ref+'.mp4')
  assert src.is_file(),src
  # Normalize source lengths and keyframes before assembling this edit.
  normalized=d/(f'{ref}-{first}-{n}.mp4')
  if not normalized.exists() or normalized.stat().st_mtime<src.stat().st_mtime:
   tmp=normalized.with_suffix('.writing.mp4')
   cmd('-ss',first/30,'-threads',3,'-i',src,'-frames:v',n,'-an','-vf','fps=30,scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p','-c:v','h264_nvenc','-gpu','0','-preset','p3','-rc','constqp','-qp',13,'-g',30,'-bf',0,'-video_track_timescale',15360,tmp)
   count=int(sp.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames','-of','csv=p=0',tmp]).split(b',')[0])
   assert count==n,(src,count,n)
   tmp.replace(normalized)
  inputs.append("file '"+normalized.name+"'")
  if title:captions+=label(total+1,total+min(n-1,99),title,translation,pos)
  if sound:
   for mark in sound.split():
    soundName,at=mark.split('@')
    fx.append((total/30+float(at),soundName))
  trace.append(dict(source=str(src).replace('\\','/'),start=total,frames=n,trim=first,zh=title,en=translation,sfx=sound))
  total+=n
 print(key,'frames',total,'duration',total/30,flush=True)
 score(d,musicName,total,fx)
 (d/'captions.ass').write_text(captions,encoding='utf-8-sig')
 (d/'edit.txt').write_text('\n'.join(inputs)+'\n',encoding='utf8')
 vf=f"scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,ass={d.as_posix()}/captions.ass:fontsdir=qa/promo/edit/assets/fonts,fade=t=out:s={total-13}:n=13,format=yuv420p"
 film=out/(key+'.mp4')
 cmd('-threads',4,'-f','concat','-safe',0,'-i',d/'edit.txt','-i',d/'mix.wav','-map','0:v','-map','1:a','-vf',vf,'-c:v','h264_nvenc','-gpu','0','-preset','p6','-rc','vbr','-b:v','16M','-maxrate','28M','-bufsize','32M','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-profile:v','high','-g',60,'-r',30,'-c:a','aac','-ar',48000,'-ac',2,'-b:a','192k','-movflags','+faststart','-metadata','title='+en,d/'final.mp4')
 os.replace(d/'final.mp4',film)
 cmd('-ss',poster,'-i',film,'-frames:v',1,'-q:v',1,out/(key+'.jpg'))
 info=dict(key=key,zh=zh,en=en,category='Gameplay',duration=total/30,frames=total,poster=poster,music=musicName,shots=trace)
 (out/(key+'.json')).write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
 print('DONE',key,flush=True)
def q(key,duration,zh='',en='',side='L',fx='',start=0):return (key,duration,start,zh,en,side,fx)
stars=[
 q('lift',8.9,'从港口升空','Lift off from the harbour','L','wake@0.45 env-wind-gust@2.2',.47),
 q('starchart',2.8,fx='select@1.85'),
 q('land-jiangnan',5.7,'烟雨星','Mist-rain','L','shift@.2'),
 q('walk-jiangnan',3.8,fx='env-river@.07'),
 q('walk-bamboo',2.6),q('walk-sakura',2.7),q('walk-ginkgo',2.7),
 q('globe-shroom',3.2,'星菇星','Star Mushroom','L','recall@.14'),
 q('land-shroom',3.2,start=2.5),q('walk-shroom',3.7,start=.2),
 q('globe-whale',2.9,'鲸歌星','Whale-song','L','env-surf@.2'),q('walk-whale',3.7,start=.2),
 q('walk-aegean',2.5),q('walk-coral',2.6),
 q('globe-ice',2.8,'极光星','Aurora','L','env-wind-light@.2'),q('walk-ice',2.7),q('walk-fjord',2.6),
 q('walk-nile',2.5),q('walk-io',2.6),q('globe-jupiter',2.9,'岁星','Year Star','L','shift@.2'),
 q('land-saturn',5.6,start=.1),q('walk-saturn',3.9,start=.1),q('walk-wisteria',2.55),q('walk-dream',2.7),
 q('globe-dream',3.3,'梦露星','Dream Dew','L','prize@.12')
]
cut('01-Stars','从凝露港飞向星球','From the Harbour to the Stars','stars',67.5,stars)


cut('02-Home','造一栋小屋，种一畦番茄','A House and a Tomato Patch','grove',24.45,[
 q('plan',5.2,'选址，搭起两层楼','Choose a site and add a floor','L','place@1 place@2.1 place@3.13 tap@4.16'),
 q('facade',5.4,'换上屋顶和阳台','Try a roof and balcony','L','select@.83 tap@2.13 place@3.36 tap@4.23'),
 q('interior',7.2,'摆好每一把椅子','Furnish the ground floor','L','place@.33 tap@1 place@1.66 tap@2.33 place@3 tap@3.67 tap@4.33 place@5 tap@6.33'),
 q('blueprint',2.6,'保存蓝图','Save the blueprint','L','ink@.2'),
 q('exterior',5.2,fx='prize@.1 env-wind-light@.3'),q('door',3.8,'进屋看看','Step inside','T','tap@.21'),q('inside',4.2),q('upstairs',2.6,'二楼留给你','Upstairs is yours','T'),
 q('sow',3.6,'播下番茄种子','Sow tomato seeds','R','place@.55 tap@1.27'),
 q('growth',5.4,'从发芽到结果 · 延时','Tomatoes grow in time-lapse','T','wake@.84'),
 q('harvest',4.3,'采摘成熟的番茄','Harvest ripe tomatoes','R','prize@1.2'),q('6_2',4.4,'试试元素魔法','Try elemental magic','T','shift@.7'),
 q('2_3a',1.8),q('2_3b',1.8),q('2_3c',1.8),q('2_3d',1.8)
])
if not sys.argv[1:] or '03' in sys.argv:
 regions=json.loads((work/'regions.json').read_text(encoding='utf-8'))
 assert [(r['n'],r['i']) for r in regions]==[(v,i) for v in range(1,6) for i in range(8)]
 atlas=[q('choose-map',3.15,'翻开五卷地图','Five volumes, forty stops','L','paper@.15 select@.93'),q('citywalk',4.2,fx='shift@.03')]
 for r in regions:
  n,i=r['n'],r['i']
  atlas.append(q(f'atlas-{n}{i}',2.4,r['zh'],f"VOL. {n}    {i+1}/8    {r['en']}",'L','paper@.1' if not i else ''))
 cut('03-Atlas','五卷地图，四十个目的地','Five Volumes, Forty Stops','atlas',48.132,atlas)


cut('04-Islands','从码头到外海','Beyond the Harbour','ocean',15.7,[
 q('5_1',4.8,'从凝露港出发','Set sail from Dewdrop Harbor','L','env-surf@.03'),
 q('sail',5.6,fx='env-wind-light@1.1',start=.5),
 q('quay-crystal-palace',1.6,start=2.52),q('palace',5.2,'水晶宫岛','Crystal Palace Island','L','wake@.15'),
 q('garden',3.42,fx='env-river@.02'),q('hall',2.9,start=.8),
 q('5_2',5.4,'换乘水上飞机','Take to the skies','L','env-wind-gust@.3'),
 q('1_2',4.55,'四津岛','Four Harbors','L'),q('1_3',4.55,'沧阙岛','Cangque Island','L'),q('1_4',4.4,'亚特兰蒂斯','Atlantis','L','recall@.12'),
 q('cliffs',5.2,'悬崖城堡岛','Cliff House Island','L','env-surf@.1'),q('coast',3.7),
 q('swim',3.6,start=.4),q('3_6',3.8,'潜入水下','Beneath the waves','T','shift@.6'),q('3_7',3.9),q('reef',5.4,fx='wake@.2')
])
cut('05-Sports','运动场和动物伙伴','Game Day and Animal Friends','pursuit',10.9,[
 q('play-basketball',7.4,'篮球对决','Basketball','T','tap@.67 tap@2.04 dash0@3.13'),q('6_4b',2.75),
 q('6_4a',2.8,fx='tap@.66'),q('play-football',7.4,'足球开场','Football','T','dash1@1.03 tap@2.3'),
 q('play-tennis',6.4,'网球对打','Tennis','L','tap@.68 tap@2 tap@3.47'),q('6_4c',2.6),
 q('6_4d',2.6),q('play-badminton',6.4,'羽毛球','Badminton','T','tap@.65 tap@2.27'),
 q('6_4e',3,fx='env-river@.28'),q('play-swim',6.4,'泳池竞速','Swimming','L','dash0@1.4'),
 q('shore',4.8,'岸边的水獭','Otters by the shore','T'),q('6_6_wildlife_animals',3.9),
 q('6_5a',4,'领养小伙伴','Adopt a companion','T','prize@1.3'),q('6_5b',3.5),q('6_1',4,fx='env-wind-light@.02')
])
cut('06-Tales','港口奇遇与时光门','Encounters and Time Gates','story',3.75,[
 q('6_7',4.5,'遇见爱因斯坦','Meet Albert Einstein','L','paper@.2'),
 q('7_1',3.5),q('7_2',4.2,'齐白石的画桌','At Qi Baishi’s painting table','R','ink@.35'),
 q('3_1',4,'软软地挤过去','Squash and stretch','T','tap@1.27'),q('3_2',4.6,'撑开蘑菇伞','Glide with a mushroom','L','env-wind-light@.23'),
 q('3_5',5.5,'分身，再合体','Split and reunite','T','dash0@.6 recall@3.3'),
 q('3_3',6,'留下元素轨迹','Elemental trails','T','shift@.16'),q('3_4',3.4),
 q('4_1',8.5,'燃烧、冻结与新生','Burn, freeze and regrow','L','crush@.65 shatter@4 wake@6.6'),
 q('7_3',4.5,'守住阵地','Tower defense','R','place@.5 tap@2.2'),
 q('7_4',3.5,'三消挑战','Match three','T','select@.69 prize@2'),
 q('7_5',3.5,'分身交火','Clone skirmish','T','dash2@.63'),q('8_3',5,'战斗冒险','RPG battles','R','crush@1.75'),
 q('8_4',5.9,fx='env-wind-light@.05')
])


# One 40-bar pass through the game's Tempest score. Round cumulative cuts to avoid drift.
opening=[
 ('lift',3,.9,'从小小的港口升空','A tiny harbour. A big sky.','L','wake@.24 env-wind-gust@1.7'),
 ('starchart',1,.85),('land-shroom',2,2.2,'降落在星菇星','Land on Star Mushroom','L','shift@.12'),
 ('walk-shroom',1,1.15),('walk-whale',1,1.22),
 ('sail',2,1.56,'向外海出航','Beyond the harbour','L','env-surf@.05'),
 ('palace',1,2.74),('cliffs',1,1.6),('reef',2,1.46),
 ('choose-map',1,.22,'五卷地图','Five volumes','L','paper@.15'),('citywalk',1,1.33),
 ('atlas-31',1,.21,'四十个目的地','Forty destinations','L'),('atlas-11',1,.35),('atlas-21',1,.34),('atlas-57',1,.4),
 ('plan',2,.76,'亲手建造','Build a home','L','place@.24 place@1.34 place@2.37'),
 ('interior',2,1.12,'布置房间','Furnish each room','L','tap@.55 tap@1.21 place@1.88'),
 ('exterior',1,2.38),('inside',1,1.3),('sow',1,.31),('growth',2,1.58,'种下番茄 · 延时','Tomato patch • Time-lapse','T','wake@.03'),('harvest',1,.57, '', '', 'R','prize@.65'),
 ('play-basketball',2,2.2,'球场见','Meet on the court','T','tap@.68 dash0@1.1'),('play-tennis',1,1.4),('play-swim',1,4.1),
 ('6_7',2,.5,'偶遇爱因斯坦','Meet Albert Einstein','L','recall@.1'),('7_2',1,1.1),('7_3',1,1.18),('8_4',2,1.8,'史莱姆寓言','SlimeFable','L','prize@.18')
]
def onbeat():
 bars=frame=0
 for ref,count,start,*tags in opening:
  bars+=count
  target=round(bars*4*60*FPS/138)
  yield q(ref,(target-frame)/FPS,*tags,start=start)
  frame=target
 assert bars==40,bars
cut('00-Voyage','一只史莱姆的旅程','A Slime’s Journey','tempest',0,list(onbeat()))


