"""Compare alternative landing views using the actual scene, with pointer lock disabled."""

import sys, json, base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path("qa/evidence/world-atlas/sites")
if sys.argv[1] == "--select":
    for spec in sys.argv[2:]:
        key, idx = spec.split("=")
        row = json.loads((out / (key + ".json")).read_text())
        _, vol, slug = row["id"].split("/")
        path = next(
            Path("src/world-atlas/series/world-slices").glob(vol + "-*/regions/" + slug + "/anchors.ts")
        )
        data = json.loads(path.read_text(encoding="utf8").split("export default ")[1].split(" as const")[0])
        data[int(key[-1])].update(row["options"][int(idx)])
        path.write_text(
            "export default " + json.dumps(data, ensure_ascii=False, indent=2) + " as const\n",
            encoding="utf8",
        )
    sys.exit()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", headless=True, args=["--ignore-gpu-blocklist"])
    p = b.new_page(viewport=dict(width=800, height=480))
    p.add_init_script(
        """Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,homeClockMinute:870,quality:'medium'}))"""
    )
    p.goto(sys.argv[1], wait_until="domcontentloaded")
    p.wait_for_function("window.__slime?.ready&&__game.state==='play'", timeout=200000)
    later = p.get_by_text("暂时不养", exact=True)
    if later.is_visible():
        later.click()
    e = p.evaluate
    e("void Object.assign(window,{a:__game.atlas,s:__slime})")
    for key in sys.argv[2:]:
        n, i, j = map(int, key)
        e(
            """async ([n,i])=>{a.book.open();a.book.r=undefined;a.book.v=n;a.book.paint();a.book.dialog.querySelectorAll('.wa-card')[i].click();const r=a.book.r;a.book.close();await a.go(r,r.points[0]);if(a.region!==r)throw Error('travel failed')}""",
            [n, i],
        )
        row = e(
            """j=>{
   const t=a.terrain,r=t.r,st=a.stage,old=t.sites[j],m=a.models.get(old),base=m.root.position.clone(),all=t.sites;
   const views=st.views(r.i).filter(v=>v?.p&&v?.l),group=st.world.wedges[r.i].group;
   const canvas=document.createElement('canvas');canvas.width=960;canvas.height=432;
   const ctx=canvas.getContext('2d'),options=[];
   t.sites=all.filter(q=>q!==old);
   try{
    for(let k=0;k<12;k++){
     const v=views[(k<4?0:k<8?j+1:k-7)%views.length],goal=v.l;
     let x=old.x,z=old.z;
     if(k>=4){
       const f=[.16,.37,.65,.88][k%4];
       x=Math.round(goal[0]+f*(v.p[0]-goal[0]));z=Math.round(goal[2]+f*(v.p[2]-goal[2]));
     }
     if(k<4&&j){x+=Math.round(17*Math.cos(k*1.57));z+=Math.round(17*Math.sin(k*1.57))}
     const yaw=k<4?(old.p.approach||0)+(k+1)*1.35:Math.atan2(z-goal[2],x-goal[0])+(k%2?-.31:.31)
     const q={p:{...old.p,x,z,approach:yaw},valid:false};t.place(q);
     if(!q.valid){options.push(null);continue}
     options.push({x:q.x,z:q.z,approach:yaw,pitch:j?.14:.035})
     m.root.position.set(q.x,q.y,q.z);
     s.yaw=Math.atan2(q.land[0]-q.x,q.land[2]-q.z);s.pitch=j?.14:.035;s.arm=j?6:10;
     a.move(q.land);m.distance(8);m.update(a.time,true,true,0);
     const c=a.ctx.camera,cam=st.camera;
     cam.position.copy(c.position).applyQuaternion(group.quaternion).add(group.position);
     cam.quaternion.copy(group.quaternion).multiply(c.quaternion);cam.fov=c.fov;
     st.spectate=true;st.drawFrame(a.time);
     ctx.drawImage(st.renderer.domElement,k%4*240,Math.floor(k/4)*144,240,144)
    }
   }finally{st.spectate=false;t.sites=all;m.root.position.copy(base)}
   return {id:r.id,options,image:canvas.toDataURL('image/jpeg',.88)}
  }""",
            j,
        )
        (out / (key + ".jpg")).write_bytes(base64.b64decode(row.pop("image").split(",")[1]))
        (out / (key + ".json")).write_text(json.dumps(row, indent=2))
        print(key, row["id"], flush=True)
    b.close()
