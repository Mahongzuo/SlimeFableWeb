"""Assemble an offline contact book. No live server, remote resources or saves."""
import json,csv
from pathlib import Path
out=Path(__file__).resolve().parents[2]/'qa/evidence/living-world'
def load(path):return json.loads((out/path).read_text('utf8'))
old,new=load('before/stats.json'),load('after/stats.json')
assert len(old)==len(new)
def assess(i,a,b):
 if i==12:return 'A','细节补绘','将冠羽根部弯回头顶，沿用头部骨骼，保留尾羽和原有动作。'
 if i==115:return 'B','重塑','连续的双髻头部曲面包住外侧眼窝。眼睑、瞳孔和高光同轴移动，鳃裂与嘴线沿鱼身弯曲。'
 if i==57 or 60<=i<=68:return 'B','重塑','分节胸腹、复眼、触须与六足交替动作。翅膜和甲壳按种类区分。'
 if 69<=i<=81 or i in [103,104,136]:return 'B','重塑','按物种重建身体曲线、斑纹、头部及关节。'
 if i in [131,132,133,134,135,140,144,172]:return 'B','重塑','深海与潮池动物的独立曲面、体色和游动姿态。'
 if i==442:return 'C','重塑','屋檐猫补全后腿、脚掌、耳廓、胡须与尾纹，随步伐摆尾。'
 if i==443:return 'B','重塑','庭园锦鲤增加流线轮廓、鱼须和鳍条，随水路摆尾。'
 if i>=322:return 'A','细节补绘','五卷通用的近景脸部，增加耳廓折线和下眼睑。此处展示静态服饰，动作页为转身视角。'
 if i>=317:return 'B','结构精修','保留几何剪影与阵营颜色，增加可眨动的透镜、侧甲和亮点。'
 if i>=310:return 'A','细节补绘','沿用战斗骨架和原动作。增加面罩缝线、手指、胫部扣饰与眼神。'
 if i==309:return 'B','重塑','流线鲸背、喉腹褶皱、星点与独立摆动的胸鳍、尾鳍。'
 if i==308:return 'C','重塑','折纸龙骨与多层折翼，皮质邮包和铜扣随扑翼轻摆。'
 if i>=305:return 'C','重塑','任务引导人接入共用人物骨架，按岛屿保留地方服饰。'
 if i>=290:return 'A','细节补绘','通用造型样本。查看发束、眼神、衣袖、指节与鞋底。'
 if i>=200:return 'B','重塑','根据所属星球、物种和角色组合轮廓、饰物与动作，实景和手账共用。'
 if a['faces']!=b['faces']:
  notes='双岛精修模型接入通用生态。' if i in [50,58,59,128,141,142,143,166,169] else '重新制作身体轮廓、物种特征及关节运动。'
  return ('C' if i in [25,29,36,45,46,48,49,56,101,146,150,151,171,181] else 'B'),'重塑',notes
 if a['calls']>b['calls']:return 'A','结构合批','保留原模型和运动，合并兼容的网格，近看增加材质细节。'
 return ('S' if i in [0,1,2,3,4,5,6,7,8,9,10,11,12,15,16,17,95,96,97,98,99,100,163,164] else 'A'),'保留原型','沿用原造型，接入表面纹理与光泽处理。'
# Entries whose game geometry was revised, independent of the new framing.
refit={12,101,102,103,104,140,172,*range(25,50),*range(51,58),*range(60,82),*range(107,125),*range(131,137),*range(144,152),*range(175,183),*range(188,192),*range(193,196),*range(200,290)}
rows=[]
for i,(a,b) in enumerate(zip(old,new)):
 assert a['id']==b['id']
 grade,work,note=assess(i,a,b)
 row=dict(i=i,refit=i in refit,grade=grade,work=work,note=note,originalFaces=a['faces'],originalCalls=a['calls'],**b)
 assert all((out/side/f'{i}-{j}.webp').stat().st_size>100 for side in ['before','after'] for j in range(5))
 rows.append(row)
with (out/'inventory.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
photos=[]
for folder in ['post','stars/star-life-route','holiday','ocean','ui']:
 for f in sorted((out/folder).glob('*.jpg')):
  if 'before' not in f.name and f.name!='archipelago-ecology-cangque.jpg':photos.append(str(f.relative_to(out)).replace(chr(92),'/'))
photos+=sorted(f.name for f in out.glob('after-*.jpg'))
html=Path(__file__).with_name('album.html').read_text('utf8')
(out/'index.html').write_text(html.replace('ROWS_DATA',json.dumps(rows,ensure_ascii=False)).replace('PHOTO_DATA',json.dumps(photos,ensure_ascii=False)),'utf8')
(out/'overview.html').write_bytes((out/'index.html').read_bytes())
from collections import Counter
print(len(rows),Counter(r['work'] for r in rows),len(photos),'photos')

import sys,zipfile
if '--zip' in sys.argv:
 paths=['index.html','overview.html','inventory.csv','journey.mp4','comparison.jpg',*photos]
 paths.extend(f'{side}/{i}-{v}.webp' for side in ['before','after'] for i in range(len(rows)) for v in range(5))
 paths.extend(f'after/{i}-motion.webp' for i in range(len(rows)))
 with zipfile.ZipFile(out/'living-world.zip','w',compression=zipfile.ZIP_STORED) as z:
  for p in paths:z.write(out/p,p)
 with zipfile.ZipFile(out/'living-world.zip') as z:assert z.testzip() is None and len(z.namelist())==len(set(paths))
 print('Archive verified',len(paths))
