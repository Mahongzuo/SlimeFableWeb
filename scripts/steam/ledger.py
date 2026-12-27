"""Build a private, reproducible inventory from the actual release trees."""
from pathlib import Path as P
from collections import Counter,defaultdict
import json,csv,hashlib,struct,re,gzip,sys,tomllib
from functools import lru_cache
audit=P('release/steam/audit')
masters=P('release/steam/masters')
store=P('release/steam/store')
audit.mkdir(exist_ok=True,parents=True)
def load(p):return json.loads(P(p).read_bytes())
@lru_cache(None)
def sha(p):
 with P(p).open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def write(name,header,records):
 with (audit/name).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(header);w.writerows(records)
def files(root):
 return (f for f in P(root).rglob('*') if f.is_file() and not {'node_modules','__pycache__','.git'}.intersection(f.parts))
def csvrows(p):
 with P(p).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def meta(f):
 if f.suffix!='.glb':return ''
 with f.open('rb') as r:
  header=struct.unpack('<5I',r.read(20));assert header[0]==0x46546c67 and header[2]==f.stat().st_size
  d=json.loads(r.read(header[3]))
 return json.dumps(dict(asset=d['asset'],images=len(d.get('images',[])),meshes=len(d['meshes']),skins=len(d.get('skins',[])),animations=[a.get('name') for a in d.get('animations',[])]),ensure_ascii=False,separators=(',',':'))
changes=load('docs/steam/asset-changes.json')
scores=load(masters/'audio/islands.json')
effects=load(masters/'audio/edits.json')
combat=load('qa/evidence/combat-sfx/levels.json')
radio={r['file']:r for r in load('qa/evidence/map-radio/levels.json')}
dream={sha(f):f.as_posix() for f in files('../../DreamWorld/public') if f.suffix.lower() in ('.png','.glb','.webp','.jpg')}
series={
'models/architecture':('署名保留','vinish.dev · CC BY 4.0','public/models/architecture/CREDITS.md',''),
'models/ranch':('署名保留','vinish.dev / Khronos / Gamideo · CC BY 4.0 或 CC0，按表区分','public/models/ranch/NOTICE.md',''),
'models/companions':('核对衍生','vinish.dev、博物馆、项目及外部供稿，按表区分','public/models/companions/CREDITS.md','混合来源'),
'models/ecology':('核对衍生','3D Assets 等 · CC0、CC BY 4.0、项目制作','public/models/ecology/NOTICE.md','上游披露 AI，逐种见表'),
'models/simpond':('许可保留','Fish Kit · CC0','public/models/simpond/NOTICE.txt',''),
'models/voyage':('许可保留','Scott Petrovic / Mesh2Motion · CC0','public/models/voyage/CREDITS.md',''),
'models/invasion':('制作可追','入侵模型、LOD 与渲染','scripts/invasion/forge.py | art/invasion | scripts/invasion/portraits.py','程序美术'),
'models/star':('制作可追','星球','scripts/star-assets.py | art/star','程序美术'),
'models/sports':('核对衍生','球场导入与地板烘焙，核对建模工程','scripts/import-home-sports.py','程序美术'),
'models/meadow':('制作可追','草甸','scripts/meadow-models.py | art/meadow','程序美术'),
'models/pet-studio':('制作可追','宠物工作室','scripts/pet-studio/sculpt.py | scripts/pet-studio/portraits.py','程序美术'),
'models/dreamworld':('需补证','DreamWorld 二次使用','../../DreamWorld/scripts','程序美术'),
'models/home-studio':('需补证','家园组件','../../DreamWorld/scripts',''),
'previews/home-studio':('核对衍生','家园模型渲染，沿用原作条件','public/models/home-studio | public/models/dreamworld',''),
'ocean/fish':('已重制','游戏自身鱼体与花纹渲染','scripts/steam/fish-art.py | src/home/angling-fish.ts','AI 辅助程序美术'),
'ocean/glass':('制作可追','宫殿与岬角场景','art/palace | art/cliff | src/home/islands/glass','程序美术'),
'audio/variations':('需补证','地图广播 · 复核模型版本、批次和适用许可','scripts/map-radio/generate.py | tasks/reports/map-radio.md','Stable Audio 3 Medium'),
'audio/elements':('需补证','元素合成与采样，逐轨区分','scripts/generate-element-audio.py | scripts/form-foley | scripts/combat-sfx','含 Stable Audio 线索'),
'audio/fairy':('需补证','精灵音乐和音效，复核批次','scripts/fairy-audio/generate.py | scripts/combat-sfx/generate.py','Stable Audio 3'),
'audio/journal':('制作可追','手账配乐与音效','scripts/compose-journal.py','程序合成'),
'forms':('需补证','角色原画、模型、动作与特效，需核原始授权','../../VFX/Characters/GameReady | src/home','来源待逐件确认'),
'journal-art':('需补证','手账插画，未找到逐图输入凭据','tasks/cards/watercolor-journal.md','待核'),
'assets/travel-bg':('需补证','旅行背景，需逐图对应原始工程','public/assets/travel-bg','待核'),
'textures':('制作可追','石纹','scripts/generate-stone-grain.py','程序合成'),
'atlas-art':('核对衍生','地图图册、唱片','scripts/atlas-gallery.mjs | scripts/steam/discs.py','核对上游'),
'atlas-goods':('制作可追','地图纪念品与餐品','scripts/render-atlas-goods.py','程序美术')}
def classify(f,h,m):
 p=f.as_posix()
 if p.startswith('public/'):
  a=p[7:]
  if f.name.lower().startswith(('license','credits','notice','attribution')) or a.startswith('licenses/'):return ('声明','保留原文',p,'')
  if a in effects:
   x=effects[a]; assert h==x['sha256']
   if a=='audio/slime/ue-crawl.ogg':return ('已重制','独立黏液滑动循环','scripts/steam/glide.py | scripts/steam/revoice.py | release/steam/masters/audio/edits.json','AI 辅助程序合成')
   if a in ('audio/slime/jump-jelly.ogg','audio/slime/landing.ogg'):return ('已重制','独立起跳音合成' if a.endswith('jump-jelly.ogg') else '独立软体落地音合成','scripts/steam/jump.py | scripts/steam/revoice.py | release/steam/masters/audio/edits.json','AI 辅助程序合成')
   return ('已重制','声音设计与混音','scripts/steam/revoice.py | '+x['source']+' | release/steam/masters/audio/edits.json','Sound + DSP')
  if a=='forms/slime-party.webp':return ('制作可追','由纸船图标衍生的六格头像','tasks/reports/island-tiers.md | tasks/reports/desktop-trial.md','ImageGen')
  if a.startswith('audio/elements/'):
   if f.stem=='performers':return ('需补证','三人动作库，复核适用许可','tasks/reports/form-foley.md | scripts/form-foley/mix.py | qa/evidence/form-foley/performers.wav','Stable Audio 3 Small SFX')
   if combat.get(f.stem,{}).get('sha256')==h:return ('需补证','战斗音库与历史 SHA256 匹配，复核适用许可','qa/evidence/combat-sfx/levels.json | tasks/reports/combat-sfx.md | scripts/combat-sfx/generate.py','Stable Audio 3 Small SFX')
  if a.startswith('audio/variations/') and radio.get(f.stem,{}).get('bytes')==f.stat().st_size:return ('需补证','曲名、字节数匹配，复核原始批次与适用许可','qa/evidence/map-radio/levels.json | scripts/map-radio/generate.py | tasks/reports/map-radio.md','Stable Audio 3 Medium')
  if a.startswith('assets/travel-bg/'):return ('需补证','11 幅水彩传送画卷，核原始输出、输入与当时适用条款','docs/session/active.md#外海岛屿与五卷传送加载画卷','Nano Banana')
  if a.startswith('forms/'):
   source=P('../../VFX/assets')/a[6:]
   if source.is_file() and sha(source)==h:
    tag=source.as_posix()
    if 'element-studies' in a:return ('核对衍生','元素研究组，与 VFX 同哈希，核原始参考和动作来源',tag+' | ../../VFX/blender/element-studies/author.py','核原稿')
    if f.suffix=='.png':return ('制作可追','VFX 程序贴图，与源工程同哈希',tag+' | ../../VFX/tools/bake_textures.py | ../../VFX/tools/bake_combat_textures.py','程序合成')
    if f.suffix=='.webp':return ('需补证','选角图与 VFX 同哈希，未证明原画授权',tag,'待核')
    return ('核对衍生','VFX 模型与动作数据，同哈希，核演示参考边界',tag+' | ../../VFX/blender/build_assets.py | ../../VFX/README.md','程序美术')
   if f.name in ('Florolo.glb','Phoebe.glb','Qgirl.glb'):return ('需补证','三幻形原模与动作，游戏版非原文件直接复制','../../VFX/Characters/GameReady/'+f.name+' | ../../VFX/tools/build_characters.py | ../../VFX/README.md','原始角色权属未核')
  if a.startswith('models/simpond/') and p in changes:return ('已重制','池塘生物与翼纹','scripts/steam/pond.py | scripts/steam/pond-install.mjs','AI 辅助 Blender / SVG')
  if a.startswith('ocean/'):
   if a.split('/')[1] in ['atlantis','cangque','four-harbors']:return ('署名保留','Maksymilian Dendura · MIT，限该工程','public/ocean/'+a.split('/')[1]+'/LICENSE','')
   if p in changes and not a.startswith('ocean/fish/'):return ('已重制','海岸景物' if f.suffix=='.glb' else '周期材质','scripts/steam/littoral.py' if f.suffix=='.glb' else 'scripts/steam/surf.py','AI 辅助程序美术')
   if f.name in ['fish.glb','island-normal.jpg','island-sand.jpg','fair-sky.jpg','overcast-sky.jpg']:return ('署名保留','Atlas · CC BY 4.0' if f.name=='fish.glb' else 'Poly Haven / ambientCG · CC0','public/licenses/sea.txt','')
  if h in dream:return ('核对衍生','DreamWorld 原文件一致，核对跨项目权利',dream[h]+' | ../../DreamWorld/scripts','程序美术')
  if re.match('models/ranch/(otter|capybara|red-panda)',a):return ('许可保留','Gamideo CC0 · 改色、重导出或渲染','public/models/ranch/NOTICE.md','Meshy')
  if a.startswith('models/companions/') and 'vinish.dev' in m:return ('署名保留','vinish.dev · CC BY 4.0','public/models/companions/CREDITS.md','')
  if a.startswith('models/ecology/') and 'CC0-1.0' in m:return ('许可保留','模型内嵌 CC0 元数据','public/models/ecology/NOTICE.md','对照上游 AI 表')
  for k,v in series.items():
   if a.startswith(k+'/'):return v
 if p.startswith('src/audio/') and f.suffix=='.m4a':
  x=scores[f.stem];assert x['sha256']==h
  return ('已重制',x['master'],'scripts/steam/scores.py | release/steam/masters/audio/islands.json','Sound')
 if p.startswith('art/'):return ('制作可追','Blender 工作文件',p,'程序美术')
 if p.startswith('content/people/'):return ('核对衍生','人物头像或头模，核生成输入与肖像范围','tasks/cards/atlas-people/sheets.json | scripts/source-atlas-people.py | scripts/bake-atlas-people-heads.py','人物图像生成与烘焙')
 if p.startswith('content/workshops/'):return ('核对衍生','工坊头像或头模，核输入与肖像范围','tasks/cards/living-workshops/identities.md | scripts/portraits-living-workshops.py','人物制作与烘焙')
 if p.startswith('src/home/people/'):return ('核对衍生','四岛地图','src/home/people/map-draw.ts','')
 if p.startswith('src-tauri/icons/'):return ('制作可追','纸船图标母版与转换','tasks/reports/desktop-trial.md | src-tauri/icons/icon.png','ImageGen')
 if f.suffix in ['.otf','.ttf']:
  from fontTools.ttLib import TTFont
  font=TTFont(f)
  return ('许可保留',font['name'].getDebugName(1)+' · SIL OFL 1.1','字体 name 表 0/1/13/14，视频光栅化','')
 if p.startswith(('release/steam/store/','qa/promo/','.cache/steam/reels/')):
  if f.name=='SlimeFable-Gameplay.mp4' or '6_3_fishing_otter' in p:return ('历史隔离','含旧素材，禁止上传','release/steam/store/footage.json','')
  return ('核对衍生','游戏画面、宣传或成就','scripts/steam/assets.mjs | scripts/steam/reels.py | release/steam/store/trailers','含 AI 辅助内容')
 return ('需补证','检查文件与引用',p,'待核')

def ledger():
 reports={a['output'].replace(chr(92),'/'):a for a in map(load,P('.cache/model-pack/reports').glob('*.json')) if 'output' in a}
 dests=['dist','.cache/steam/web']
 packed={r['asset']:r for r in csvrows(audit/'public.csv')}
 assert set(packed)=={p.relative_to('public').as_posix() for p in files('public')}
 records=[];bad=[];same={};group=Counter();paths=set()
 approvals=P('.cache/steam/rights/clearances.json')
 reviewed=load(approvals) if approvals.exists() else {}
 for p in [*files('src'),*files('content'),*files('art'),*files('scripts')]:
  if p.suffix.lower() in '.wav .aac .m4a .ogg .mp3 .flac .mp4 .webm .png .jpg .jpeg .webp .svg .otf .ttf .gif .bin .gz .pack .fbx .glb .blend .gltf .hdr .exr .woff .woff2 .ktx2 .avif .rgba'.split():paths.add(p)
 for dr in ['public','src-tauri/icons','qa/promo/edit/assets/fonts',store]:
  paths.update(files(dr))
 cuts=[]
 for j in sorted((store/'trailers').glob('*.json')):
  v=load(j)
  for shot in v['shots']:
   f=P(shot['source']);paths.add(f)
   cuts.append([v['key'],shot['start'],shot['frames'],f.as_posix(),sha(f),v['music'],shot['sfx']])
 write('shot-sources.csv',['film','firstFrame','frames','source','sourceSha256','score','fx'],cuts)
 receipts=[]
 for p in sorted(paths):
  key=p.as_posix();h=sha(p);m=meta(p)
  status,who,evidence,ai=classify(p,h,m)
  if status in ['需补证','核对衍生'] and key in reviewed:
   claim=reviewed[key]
   doc=P('.cache/steam/rights/proofs')/claim['document']
   assert doc.resolve().is_relative_to(P('.cache/steam/rights/proofs').resolve())
   assert claim['sha256']==h and doc.is_file() and sha(doc)==claim['proofSha256'] and doc.stat().st_size>0,key
   assert all(claim.get(field,'').strip() for field in ('reviewer','date','license','scope')),key
   assert set(claim['uses'])>={'web','steam','marketing'},key
   status='已核凭据';evidence+=' | private receipt '+claim['proofSha256'];who+=' · '+claim['license']
  targets=[];unzip=''
  if p.suffix=='.gz':
   with gzip.open(p,'rb') as z:unzip=hashlib.sha256(z.read()).hexdigest()
  if key.startswith('public/'):
   a=key[7:]
   assert packed[a]['Steam source SHA256']==h,key
   for root in dests:
    model=reports[root]['models'].get(a)
    target=model['file'] if model else a
    dest=P(root)/target
    assert dest.exists() and (model['sha256'] if model else sha(dest))==h,(key,dest)
    targets.append(target)
   assert targets[1]==packed[a]['packed file']
  elif key.startswith('src/audio/'):
   for root in dests:
    matches=[f for f in files(root) if f.suffix==p.suffix and sha(f)==h]
    assert matches,(key,root)
    targets.append(matches[0].relative_to(root).as_posix())
  else:targets=['','']
  records.append([key,status,who,evidence,ai,h,p.stat().st_size,same.get(h,''),*targets,unzip,m])
  same.setdefault(h,key)
  group[(p.parent.as_posix(),status,who,evidence,ai)]+=1
  if status in ['需补证','核对衍生']:bad.append(key)
  for ref in evidence.split(' | '):
   f=P(ref)
   if f.is_file():receipts.append((ref,sha(f)))
 for k,v in changes.items():
  assert (v['after']=='retired' and not P(k).exists()) or sha(k)==v['after'],k
  old=P('.cache/steam/rights/original')/k
  if old.is_file():assert sha(old)==v['before'],k
  elif P('.cache/steam/rights/original/public').is_dir():assert v['before']=='added',k
 for folder in ('public','src/audio','src-tauri/icons'):
  old=P('.cache/steam/rights/original')
  if not (old/folder).is_dir():continue
  union={f.as_posix() for f in files(folder)}|{f.relative_to(old).as_posix() for f in files(old/folder)}
  for key in union:
   if key in changes:continue
   assert P(key).is_file() and (old/key).is_file() and sha(P(key))==sha(old/key),'Change missing from asset-changes: '+key
 for p in files('scripts/steam'):
  if p.suffix in ['.py','.mjs','.json']:receipts.append((p.as_posix(),sha(p)))
 for p in files(masters):
  if p.suffix in ['.blend','.svg','.wav','.json']:receipts.append((p.as_posix(),sha(p)))
 write('source-evidence.csv',['source','SHA256'],sorted(set(receipts)))
 write('rights.csv',['文件','结论','作者或来源','凭据或线索','AI','SHA256','字节','相同文件','网页产物','Steam产物','解压SHA256','GLB元数据'],records)
 write('review-groups.csv',['目录','结论','来源','凭据或线索','AI','文件数'],[(*k,n) for k,n in sorted(group.items())])
 for root,name in zip(dests,['dist.csv','steam-web.csv']):
  write(name,['file','sha256'],((f.relative_to(root).as_posix(),sha(f)) for f in sorted(files(root))))
 code=[]
 for dr in ['content','src','scripts']:
  for p in sorted(files(dr)):
   if p.suffix not in ('.ts','.js','.json','.mjs','.css','.py','.html','.glsl') and not p.name.upper().startswith(('LICENSE','NOTICE')):continue
   s=p.read_text('utf8',errors='replace')
   data=re.findall(r'data:([^;,]{1,58});base64,([a-zA-Z0-9+/=]{36,})',s)
   urls=sorted(set(re.findall(r'https?://[a-z0-9\.\-]+',s)))
   code.append([p.as_posix(),sha(p),len(data),' '.join(k+':'+hashlib.sha256(b.encode()).hexdigest() for k,b in data),' '.join(urls)])
 write('code-sources.csv',['file','sha256','embedded','dataURI encoded payload SHA256','host references only'],code)
 deps=[]
 for lock in ['package-lock.json','scripts/steam/package-lock.json']:
  for k,x in load(lock)['packages'].items():
   if k:deps.append((lock,k,x.get('version'),x.get('license',''),x.get('integrity',''),'dev' if x.get('dev') else 'direct or transitive'))
 for x in tomllib.loads(P('src-tauri/Cargo.lock').read_text('utf8'))['package']:
  path=x['name']+'-'+x['version']
  crate=next((P.home()/'.cargo/registry/src').glob('*/'+path+'/Cargo.toml'),None)
  lic=tomllib.loads(crate.read_text('utf8'))['package'].get('license','') if crate else ''
  deps.append(('Cargo.lock',x['name'],x['version'],lic,x.get('checksum',''),'partial target set, see notices/Software.txt'))
 write('software.csv',['lock','name','version','license metadata','integrity','scope'],deps)
 summary=dict(files=len(records),unique=len(same),public=len(packed),models=sum(bool(x[-1]) for x in records),counts=Counter(x[1] for x in records),publicCounts=Counter(x[1] for x in records if x[0].startswith('public/')),sources=len(code),dataURIs=sum(x[2] for x in code),software=len(deps),missingLicense=sum(not x[3] for x in deps),changes=len(changes),retired=sum(c['after']=='retired' for c in changes.values()),shots=len(cuts),pending=len(bad),rightsSHA=sha(audit/'rights.csv'))
 (audit/'summary.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False),encoding='utf8')
 print(json.dumps(summary,ensure_ascii=False),flush=True)
 if '--release' in sys.argv and bad:raise SystemExit('Blocked: unresolved asset sources. See release/steam/audit/rights.csv')
if __name__=='__main__':ledger()

