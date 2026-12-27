"""Independent disk check. Run after build:original and build:slim (or build)."""
from pathlib import Path
import hashlib, gzip, json, struct, sys

root=Path('.cache/model-pack')
baseline=root/'original'
target=root/'slim' if 'slim' in sys.argv else Path('dist')
out=Path('qa/evidence/lossless-models')
out.mkdir(parents=True,exist_ok=True)
def sha(data):
    return hashlib.sha256(data).hexdigest()
def sizes(folder):
    return {p.relative_to(folder).as_posix():p.stat().st_size for p in folder.rglob('*') if p.is_file()}
def audio(folder,files):
    return {k:sha((folder/k).read_bytes()) for k in files if k.endswith(('.ogg','.m4a','.mp3','.wav','.flac','.aac','.opus'))}
def restore(data):
    if data[:4]==b'glTF':return data
    magic,size,n=struct.unpack_from('<4sII',data)
    assert magic==b'SFM1'
    pos=12+n*12
    buf=bytearray()
    for offset,start,length in struct.iter_unpack('<III',data[12:pos]):
        count=offset-len(buf)
        assert count>=0 and start+length<=len(pool)
        buf.extend(data[pos:pos+count])
        buf.extend(pool[start:start+length])
        pos+=count
    buf.extend(data[pos:])
    assert len(buf)==size
    return buf

reports=[json.loads(p.read_text(encoding='utf8')) for p in (root/'reports').glob('*.json')]
report=next(v for v in reports if Path(v['output'])==target)
a,b=sizes(baseline),sizes(target)
assert a and sum(b.values())==report['total']
models=report['models']
assert set(models)=={k for k in a if k.endswith('.glb')}=={k for k in sizes(Path('public')) if k.endswith('.glb')}
assert {k for k in b if k.endswith(('.sfm','.glb'))}=={v['file'] for v in models.values()}|{report['common']}
pool=gzip.decompress((target/report['common']).read_bytes())
for key,m in models.items():
    data=(target/m['file']).read_bytes()
    restored=data if m['file']==key else restore(gzip.decompress(data))
    assert sha(restored)==m['sha256']==sha((baseline/key).read_bytes())==sha((Path('public')/key).read_bytes()),key
tracks=audio(baseline,a)
assert tracks and tracks==audio(target,b)
inv=[k for k in models if k.startswith('models/invasion/')]
result=dict(baselineBytes=sum(a.values()),bytes=sum(b.values()),saved=sum(a.values())-sum(b.values()),
    beforeFiles=len(a),afterFiles=len(b),models=len(models),invasion=len(inv),beforeInvasion=sum(a[k] for k in inv),
    afterInvasion=sum(b[models[k]['file']] for k in inv)+report['commonSize'],poolBytes=len(pool),
    audio=len(tracks),audioBytes=sum(a[k] for k in tracks),raw=sum(k.endswith('.glb') for k in b))
print(result)
result.update(tracks=tracks,sha256={k:m['sha256'] for k,m in models.items()})
(out/(target.name+'-audit.json')).write_text(json.dumps(result,indent=2),encoding='utf8')
