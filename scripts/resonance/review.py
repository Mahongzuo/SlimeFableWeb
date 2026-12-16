from pathlib import Path
from playwright.sync_api import sync_playwright
import json,subprocess,re
out=Path("qa/evidence/resonance")
html=out/'review.html'
names=re.findall(r"\['((?:before|after)-\w+)',",html.read_text('utf-8'))
data={}
for name in names:
 src=out/(name+'.webm')
 def probe():
    return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height:format=duration','-of','json',str(src)]))
 verified=probe()
 if 'duration' not in verified['format']:
    tmp=out/(name+'.indexed.webm')
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-i',str(src),'-map','0:v:0','-map','0:a:0','-c','copy',str(tmp)],check=True)
    tmp.replace(src)
    verified=probe()
 assert {'vp8','opus'}==set(row['codec_name'] for row in verified['streams'])
 details=subprocess.run(['ffmpeg','-nostdin','-hide_banner','-i',str(src),'-af','volumedetect','-vn','-f','null','-'],capture_output=True,check=True).stderr.decode('utf-8','replace')
 peak=float(re.search('max_volume: ([^ ]+) dB',details)[1])
 print(name,peak,verified['format']['duration'],flush=True)
 assert peak>-65 and float(verified['format']['duration'])>2
 data[name]={**verified,'peakDB':peak}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',headless=True)
 p=b.new_page(viewport={'width':1250,'height':800})
 p.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
 p.goto(html.resolve().as_uri())
 assert len(names)==p.locator('nav button').count()==8
 for i,name in enumerate(names):
    p.locator('nav button').nth(i).click()
    p.wait_for_function('film.currentTime>.15&&film.videoWidth>0')
    p.locator('#play').click()
    p.locator('[data-speed=".5"]').click()
    assert p.evaluate('film.playbackRate===.5')
    p.locator('#next').click()
    p.wait_for_function('!film.seeking')
    if i==0:
        p.evaluate("film.currentTime=1.3")
        p.wait_for_function('!film.seeking')
        p.screenshot(path=out/'review.jpg',quality=93)
 p.locator('#language').click()
 assert p.locator('h1').inner_text()=='Resonance'
 p.set_viewport_size({'width':390,'height':844})
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 b.close()
(out/'streams.json').write_text(json.dumps(data,indent=2))
