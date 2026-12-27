"""Validate final media, not intermediates. Also exercises the offline gallery in Chromium."""
from pathlib import Path
import json,subprocess as sp,re,sys,hashlib
from playwright.sync_api import sync_playwright

store=Path('release/steam/store')
folder=store/'trailers'
proof=Path('qa/evidence/steam/trailers')
proof.mkdir(parents=True,exist_ok=True)
def inspect(path):
 data=json.loads(path.read_text(encoding='utf8'))
 film=path.with_suffix('.mp4')
 poster=path.with_suffix('.jpg')
 key=data['key']
 def streams(file):
  return json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',file]))['streams']
 v,a=streams(film)
 p=streams(poster)[0]
 assert (v['codec_name'],v['pix_fmt'],v['width'],v['height'],v['avg_frame_rate'])==('h264','yuv420p',1920,1080,'30/1'),v
 assert (p['width'],p['height'])==(1920,1080)
 assert int(v['bit_rate'])>5000000
 assert int(v['nb_frames'])==data['frames']==sum(s['frames'] for s in data['shots'])
 assert abs(float(a['duration'])-data['duration'])<.08
 assert (a['codec_name'],a['channels'],a['sample_rate'])==('aac',2,'48000')
 if key.startswith('03'):
  regions=json.loads(Path('.cache/steam/reels/regions.json').read_text(encoding='utf-8'))
  assert [(x['zh'],Path(x['source']).stem) for x in data['shots'][2:]]==[(r['zh'],f"atlas-{r['n']}{r['i']}") for r in regions]
 log=sp.run(['ffmpeg','-hide_banner','-nostats','-xerror','-threads','4','-i',film,'-filter_complex',
  '[0:v]scale=320:180,blackdetect=d=0.25:pix_th=0.08,freezedetect=n=-50dB:d=1.2,split[v][s];[s]fps=12/'+str(data['duration'])+',tile=3x4[grid];[0:a]volumedetect[a]',
  '-map','[v]','-map','[a]','-f','null','-','-map','[grid]','-frames:v','1','-q:v','2','-y',proof/(key+'.jpg')],capture_output=True,check=True).stderr.decode('utf-8',errors='replace')
 events=[s for s in log.splitlines() if 'black_start:' in s or 'freeze_start:' in s]
 volume={k:float(re.search(k+r'_volume: (-?[\d.]+)',log)[1]) for k in ['mean','max']}
 assert volume['max']<0 and volume['mean']>-36,volume
 with film.open('rb') as f:digest=hashlib.file_digest(f,'sha256').hexdigest()
 info=dict(file=film.name,seconds=round(data['duration'],3),frames=data['frames'],Mbps=round(int(v['bit_rate'])/1e6,2),dBFS=volume,flags=events,sha256=digest)
 print(info,flush=True)
 (proof/(key+'.json')).write_text(json.dumps(info,indent=2),encoding='utf-8')
 return info
def gallery():
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=True)
  for w in [1366,390]:
   p=browser.new_page(viewport={'width':w,'height':875})
   p.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()')
   p.goto((store/'index.html').resolve().as_uri())
   p.set_default_timeout(30000)
   p.screenshot(path=str(proof/f'gallery-{w}.jpg'))
   p.evaluate("document.querySelectorAll('video').forEach(v=>{v.preload='metadata'; v.load()})")
   p.wait_for_function('Array.from(document.querySelectorAll("video")).every(v=>v.readyState>0)')
   assert p.locator('video').count()==8
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert not p.evaluate("Array.from(document.links).filter(a=>a.hash&&!document.getElementById(a.hash.slice(1))).length")
   for link in p.locator('a[href],video[poster],img[src],video[src]').evaluate_all("els=>els.flatMap(e=>['href','src','poster'].map(k=>e.getAttribute(k))).filter(Boolean)"):
    if not link.startswith(('#','http')):assert (store/link).exists(),link
   p.evaluate("document.querySelectorAll('video').forEach(v=>{v.muted=true;v.currentTime=v.duration*.48})")
   p.wait_for_function('Array.from(document.querySelectorAll("video")).every(v=>!v.seeking&&v.readyState>=2&&!v.error)')
   atlas=p.locator('article').filter(has=p.locator('#film3'))
   assert atlas.locator('button').count()==41
   atlas.locator('summary').click()
   atlas.get_by_role("button",name="上海",exact=True).click()
   p.wait_for_function("!film3.paused && film3.currentTime>48.16 && film3.currentTime<50.6")
   p.locator('header summary').click()
   p.locator('header button').first.click()
   p.wait_for_function("film3.paused && !film0.paused && film0.currentTime<3")
   print('Verified metadata, seeking, navigation and local links',w)
   p.close()
  browser.close()
if __name__=='__main__':
 args=sys.argv[1:]
 if 'gallery' not in args:
  files=sorted(f for f in folder.glob('*.json') if not args or f.name[:2] in args)
  assert files and (args or len(files)==7)
  for f in files:inspect(f)
 if not args or 'gallery' in args:gallery()
