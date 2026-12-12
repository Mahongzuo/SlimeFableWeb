"""Survey dry, unobstructed play space near each original landmark in the production scene."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

volume = sys.argv[1]
countries = {
    '02': 'china france italy peru switzerland greece turkey mexico',
    '04': 'united-kingdom spain morocco norway uae thailand indonesia new-zealand',
}[volume].split()
out = Path('qa/evidence/atlas-final-volumes')
out.mkdir(exist_ok=True, parents=True)
survey = """()=>{const a=__game.atlas,t=a.terrain,r=t.r,g=t.sites[0],landmark=r.points.find(p=>p.key==='landmark');
 const candidates=[];
 for(let k=0;k<1900;k++){
   const angle=k*2.399963,rad=Math.sqrt(k)*6.2;
   const x=Math.round(g.x+Math.cos(angle)*rad),z=Math.round(g.z+Math.sin(angle)*rad);
   if(Math.hypot(x+14-g.x,z-g.z)<23 || Math.hypot(x+32,z)>2170 || Math.abs(z)+14>(x-8)*.41)continue;
   let slope=0,min=Infinity,max=-Infinity,ok=true;
   for(let u=-6;u<=30 && ok;u+=3)for(let v=-7;v<=8;v+=3){
     const h=t.height(x+u,z+v),wet=t.water(x+u,z+v);
     if((wet??-Infinity)>h-.18 || !Number.isFinite(h)){ok=false;break;}
     slope=Math.max(slope,Math.abs(t.height(x+u+1,z+v)-h),Math.abs(t.height(x+u,z+v+1)-h));
     min=Math.min(min,h);max=Math.max(max,h);
   }
   if(ok && slope<.65)candidates.push({x,z,score:rad*.04+slope*65+(max-min)*2+.006*Math.hypot(x-landmark.x,z-landmark.z)});
 }
 candidates.sort((a,b)=>a.score-b.score);
 for(const p of candidates){
   const {x,z}=p;
   if(t.trees(x+11,z,19).some(b=>b.max[0]>x-6&&b.min[0]<x+30&&b.max[2]>z-7&&b.min[2]<z+8))continue;
   let ok=true;
   for(let u=-6;u<=30 && ok;u+=3)for(let v=-6;v<=8;v+=3){
     const h=t.height(x+u,z+v);
     if(t.top(x+u,z+v,h,85)>h+.48 || t.stage.world.surfaceHeight(r.i,x+u,z+v,1.4)>h+.65){ok=false;break;}
   }
   if(ok)return {region:r.id,origin:[x,z],gate:[g.x,g.z],landmark:landmark.zh,score:p.score};
 }
 return {region:r.id,candidates:candidates.length,fallback:candidates.slice(0,3)};
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':800,'height':500})
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
        localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))""")
    page.goto(os.getenv('ATLAS_BASE','http://127.0.0.1:5180/')+'?classic=japan',wait_until='domcontentloaded')
    page.wait_for_function('window.__game?.atlas.local && !__game.atlas.loading',timeout=240000)
    result=[]
    for slug in countries:
        page.keyboard.press('m')
        page.locator('dialog.wa-book input').fill('/vol'+volume+'/'+slug+'/gate')
        page.locator('.wa-place-row').first.click()
        page.locator('.wa-actions .wa-go').click()
        page.wait_for_function("id=>!__game.atlas.loading && __game.atlas.region?.id===id",arg='world-slices/vol'+volume+'/'+slug,timeout=240000)
        entry=page.evaluate(survey)
        print(entry,flush=True)
        result.append(entry)
        (out/('sites-'+volume+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    browser.close()
