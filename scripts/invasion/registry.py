"""Map the art direction roster to stable scene keys and bilingual moves."""
from pathlib import Path
import json
p=Path(__file__).resolve().parents[2]
_,boss,_,scout,_=(p/'tasks/cards/invasion/roster.md').read_text('utf8').split('```')
mains=[line.split() for line in boss.strip().splitlines()]
small=[line.split() for line in scout.strip().splitlines()]
rows=[line.split(maxsplit=8) for line in (p/'scripts/invasion/designs.txt').read_text('utf8').splitlines() if line and line[0]!='#']
assert len(mains)==79 and len(rows)==94
scouts=['hopper','moth','skink','spark','jelly','fish']+[row[0] for row in rows[76:]]
biomes={}
for entry,key in zip(small,scouts):biomes.setdefault(entry[0],[]).append(key)
broods={('mantis' if k=='home' else k):biomes[b] for k,n,b,*_ in mains}
assert set(broods)=={'mantis','io','jinan'}|{r[0] for r in rows[:76]}
assert len(set(sum(broods.values(),[])))==24
entry={r[0]:r[1:] for r in mains}
for i,k in enumerate(scouts):entry[k]=[small[i][1],small[i][0],small[i][2],small[i][2],*small[i][3:]]
data={}
for i,(id,body,motif,element,c1,c2,c3,move,names) in enumerate(rows):
    name,habitat,shape,coat,skill,counter=entry[id]
    english,action=names.split('/')
    data[id]=dict(body=body,motif=motif,el=int(element),palette=[c1,c2,c3],move=move,en=english,zh=name,attack=skill,action=action,counter=counter,coat=coat,index=i)
visitors={}
for line in (p/'scripts/invasion/visitors.txt').read_text('utf8').splitlines():
    if not line or line.startswith('#'):continue
    key,host,body,motif,el,c1,c2,c3,move,zh,attack,counter,coat,names=line.split(maxsplit=13)
    en,action=names.split('/')
    assert host in broods and host not in visitors and key not in entry
    visitors[host]=key
    broods[key]=broods[host]
    data[key]=dict(body=body,motif=motif,el=int(el),palette=[c1,c2,c3],move=move,en=en,zh=zh,attack=attack,action=action,counter=counter,coat=coat,index=len(data))
def dump(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'),indent=None)
(p/'src/invasion/catalogue.ts').write_text('// Generated from designs.txt and the approved roster by registry.py.\nexport const broods='+dump(broods).replace('],','],\n')+' as const;\nexport const designs='+dump(data).replace('},','},\n')+' as const;\nexport const visitors='+dump(visitors)+' as const;\n','utf8')
print(len(data),len(broods),len(biomes))
