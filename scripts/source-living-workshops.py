"""Resolve and check the approved cast, including aliases of existing visitors."""
import hashlib,json,pathlib,re,tempfile,time,unicodedata
from urllib.parse import unquote,quote
import requests
root=pathlib.Path(__file__).resolve().parents[1]
card=root/'tasks/cards/living-workshops'
cache=pathlib.Path(tempfile.gettempdir())/'slime-workshop-authority'
cache.mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text('utf-8'))
def request(url,**params):
    key=cache/(hashlib.sha256((url+repr(params)).encode()).hexdigest()+'.json')
    if key.exists():return read(key)
    for i in range(8):
        try:
            r=requests.get(url,params=dict(format='json',**params),headers={'User-Agent':'SlimeFableWeb/1.0 (educational atlas biography research)'},timeout=24)
            if r.status_code==429:
                wait=int(r.headers.get('Retry-After','60'));print('Reference service cooldown',wait,flush=True);time.sleep(max(5,wait));continue
            r.raise_for_status();d=r.json();key.write_text(json.dumps(d,ensure_ascii=False),'utf-8');time.sleep(1);return d
        except (ValueError,requests.RequestException):
            if i==7:raise
            time.sleep(1+i)
    raise RuntimeError('Reference service is still rate limited')
def pages(lang,names):
    result={}
    names=sorted(set(n for n in names if n and '|' not in n and len(n)<110))
    for i in range(0,len(names),40):
        batch=names[i:i+40];d=request('https://'+lang+'.wikipedia.org/w/api.php',action='query',prop='pageprops',ppprop='wikibase_item',redirects=1,titles='|'.join(batch))['query']
        aliases={p['from']:p['to'] for p in d.get('normalized',[])+d.get('redirects',[])}
        lookup={p['title']:p.get('pageprops',{}).get('wikibase_item') for p in d['pages'].values()}
        for n in batch:
            t=n
            for _ in range(4):t=aliases.get(t,t)
            if lookup.get(t):result[n]=lookup[t]
    return result
def vals(d,k):
    return [s['mainsnak']['datavalue']['value'] for s in d.get('claims',{}).get(k,[]) if 'datavalue' in s['mainsnak'] and s.get('rank')!='deprecated']
def norm(s):return ''.join(c for c in unicodedata.normalize('NFKD',s).lower() if c.isalnum())
roster=read(card/'roster.json')
oldrows=[read(p) for p in (root/'content/people/cards').glob('*.json')]
oldnames={n for p in oldrows for n in [p['name'],*p['aliases']]}
atlas=read(root/'content/people/atlas/profiles.json')
oldnames.update(n for p in atlas for n in (p['zh'],p['en']))
oldnorm={norm(n) for n in oldnames}|{norm(p['id']) for p in oldrows}
oldids={v.get('qid') for v in read(root/'tasks/cards/atlas-people/sources.json').values()}
for p in oldrows:oldids.update(re.findall(r'wikidata.org/(?:wiki/)?(Q\d+)',str(p['story'])))
for cached in cache.glob('*.json'):
    for pg in read(cached).get('query',{}).get('pages',{}).values():
        if pg.get('title') in oldnames:oldids.add(pg.get('pageprops',{}).get('wikibase_item'))
resolved=pages('en',[p['title'] for p in roster])
zh=pages('zh',[p['zh'] for p in roster if p['title'] not in resolved])
overrides={'Xie Lansheng':'Q45674573','Li Jian (painter)':'Q11178830','Fan Qi (painter)':'Q944195','Ragheb Ayad':'Q12212978','Sawasdi Tantisuk':'Q15999712'}
manual={'Lei Jinyu':('lei-jinyu','1659','1729','https://www.dpm.org.cn/journal/247073.html'),'He Huangyou':('he-huangyou','1938','2013','https://www.sznews.com/news/content/2019-06/25/content_22203430.htm'),'Mubarak Al Oqaili':('mubarak-al-oqaili','','','https://culturalmap.gov.ae/en/facilities/museum-of-the-poet-al-oqaili'),'Khien Yimsiri':('khien-yimsiri','1922','1971','https://www2.rama9art.org/artisan/artdb/artists/home.php?name=Khien+Yimsiri&p=profiles')}
ids=[overrides.get(p['title']) or resolved.get(p['title']) or zh.get(p['zh']) for p in roster]
details={}
for cached in cache.glob('*.json'):details.update(read(cached).get('entities',{}))
valid=sorted(set(x for x in ids if x)-details.keys())
for i in range(0,len(valid),16):
    details.update(request('https://www.wikidata.org/w/api.php',action='wbgetentities',ids='|'.join(valid[i:i+16]),props='claims|aliases|labels|sitelinks',languages='en|zh|zh-hans',sitefilter='enwiki|zhwiki')['entities'])
rows=[]
for p,q in zip(roster,ids):
    if p['title'] in manual:
        slug,birth,death,url=manual[p['title']]
        if any(norm(n) in oldnorm for n in [p['zh'],p['title']]):raise ValueError(slug)
        rows.append(dict(**p,id='work-'+slug,qid='',en=p['title'],birth=birth,death=death,female=False,source=url,reference=''));continue
    if not q:print('MISSING',p['region'],p['title']);continue
    d=details[q]; names={p['title'],p['zh'],*[x['value'] for x in d.get('labels',{}).values()]}
    names.update(x['value'] for lang in d.get('aliases',{}).values() for x in lang)
    if q in oldids or any(norm(n) in oldnorm for n in names if len(norm(n))>1):
        print('DUPLICATE',p['region'],p['title'],q);continue
    if not any(v.get('id')=='Q5' for v in vals(d,'P31')):print('NOT HUMAN',p['title']);continue
    if not vals(d,'P570'):print('NO DEATH DATE',p['title'])
    year=lambda prop:next((v['time'][1:5] for v in vals(d,prop)),'')
    site=next((d['sitelinks'][k] for k in ['enwiki','zhwiki'] if k in d['sitelinks']),{})
    image=next(iter(vals(d,'P18')),None)
    rows.append(dict(**p,id='work-'+q.lower(),qid=q,en=d.get('labels',{}).get('en',{}).get('value',p['title']),birth=year('P569'),death=year('P570'),female=any(v['id']=='Q6581072' for v in vals(d,'P21')),source='https://'+site.get('site','enwiki')[:-4]+'.wikipedia.org/wiki/'+quote(site.get('title',p['title']).replace(' ','_')),reference='https://commons.wikimedia.org/wiki/File:'+quote(image.replace(' ','_')) if image else ''))
out=root/'content/workshops';out.mkdir(exist_ok=True)
primary={'garden':'https://wujmuseum.com/wjcms/info/2026','aquarium':'https://oumnh.ox.ac.uk/jeannette-villepreux-power','lamps':'https://rnli.org/find-my-nearest/museums/grace-darling-museum','roof':'https://www.dpm.org.cn/journal/247073.html','bridge':'https://wams.nyhistory.org/life-story/emily-warren-roebling','doll':'https://www.global.toshiba/ww/outline/corporate/history/chronology.html','photo':'https://www.metmuseum.org/essays/eugne-atget-1857-1927','fossil':'https://www.nhm.ac.uk/discover/mary-anning-unsung-hero.html'}
for row in rows:
    if row['title'] in {'Hu Zhengyan','Charles E. Burchfield','Ahmad ibn Mājid','Ahmad ibn Majid'} or any(fragment in row['reference'] for fragment in ['February_Thaw','Hu_Zhengyans_seal','gociant_musulman']):row['reference']=''
    if row['work'] in primary:row['source']=primary[row['work']]
    if row['work']=='roof':row.update(birth='1659',death='1729',en='Lei Jinyu')
    if row['qid'] and row['source'].endswith('/wiki/'+quote(row['title'].replace(' ','_'))) and not details[row['qid']].get('sitelinks'):row['source']='https://www.wikidata.org/wiki/'+row['qid']
(out/'people.json').write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]\n','utf-8')
print(len(rows),'verified identities')
