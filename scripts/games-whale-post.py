"""Exercise minigames in a headless production build. Position fixtures, real scene state and F inputs."""
from pathlib import Path
import sys,json
subset=sys.argv[1:]
lib=Path(__file__).with_name('play-whale-post.py').read_text('utf8').split(' move(sites[0]);button()')[0].replace('mechanics.json','games.json')
body=r"""
 log=json.loads((out/'games.json').read_text('utf8')) if (out/'games.json').exists() else {}
 def wait_until(condition,sec=6):
  try:page.wait_for_function(condition,timeout=sec*1000)
  except:print('Timeout',condition,status(),flush=True)
 for i in [1,2,3,5,6,7,9,10,11,8]:
  k=sites[i]['id']
  if subset and k not in subset:continue
  move(sites[i])
  if k!='bell':button()
  print(k,status(),flush=True)
  if k=='firefly':
   for x,z in [(-6,-4),(0,-11),(7,-5),(7,5)]:local(x,0,z)
  if k in ('tea','cook'):
   for x,z in [(-6,-4),(-5,-11),(5,-11),(6,-4)]:
    local(x,0,z+.52);button()
  if k=='ball':
   E('''()=>{const f=w.here,b=f.children.find(o=>o.root.position.y>.65&&o.root.position.y<1&&o.root.position.z===-2),[u,v,r]=f.s.at,dir=f.s.dir;
    function push(){if(w.here!==f||!f.active)return;const q=b.root.position,p=f.target,angle=Math.atan2(p[0]-q.x,p[2]-q.z);
    const x=q.x-.86*Math.sin(angle),z=q.z-.86*Math.cos(angle);
    s.velocity=[0,0,0];s.position=[u+[x,-z,-x,z][dir],v+.01,r+[z,x,-z,-x][dir]];requestAnimationFrame(push)}
    push()}''')
   wait_until('w.here.clear',32)
  if k=='chess':
   for x in [-3,0,3]:local(x,.28,-3)
   local(0,.28,-9);button();page.wait_for_timeout(1600)
   logit('clone',status())
   E('''()=>{const f=w.here,[u,v,r]=f.s.at,dir=f.s.dir;s.position=[u+[0,15,0,-15][dir],v+1.05,r+[-15,0,15,0][dir]];s.velocity=[0,0,0]}''')
   page.wait_for_timeout(500);button()
  if k=='bloom':
   for x,z in [(0,-10),(-6,-5),(6,-5)]:local(x,0,z);button()
   page.wait_for_timeout(1450)
  if k=='tide':
   local(0,0,-5);local(0,.45,-10)
   for x,z in [(0,-17),(-2,-24),(3,-30),(4,-19)]:
    local(x,-3.58,z)
    if z in [-17,-30]:
     page.keyboard.down('c');page.wait_for_timeout(1340);page.keyboard.up('c')
    print(k,status(),flush=True)
   local(4,0,-7)
  if k=='dock':
   for j in range(4):
    local(0,.92+.85*j,-7-3.8*j)
    print('crate',status(),flush=True)
   local(0,-10,-36)
  if k=='flock':
   E('''()=>{const f=w.here,[u,v,r]=f.s.at;
    const sheep=f.children.filter(o=>{
      const n=o.root.children[0]?.geometry?.attributes.position.count;
      return n&&f.children.filter(p=>p.root.children[0]?.geometry?.attributes.position.count===n).length===6;
    });
    if(sheep.length!==6)throw Error('Sheep fixture incomplete: '+sheep.length);
    function herd(){if(w.here!==f||!f.active)return;const animal=sheep.find(k=>k.root.position.z>-10);if(!animal)return;
    const p=animal.root.position,d=Math.hypot(p.x,p.z+11);s.position=[u+p.x+p.x/d*1.85,v+.01,r+p.z+(p.z+11)/d*1.85];s.velocity=[0,0,0];requestAnimationFrame(herd)}herd()}''')
   wait_until('w.here.clear',125)
   if E('w.here.clear'):
    local(12,0,5);button();frames(2.3);logit('balloon',status());snap('air-balloon')
    frames(10);logit('flight',status());snap('balloon-overhead');button()
  if k=='bell':
   local(0,0,-9.3);button();page.wait_for_timeout(3100);logit('ride',status());snap('ride-wheel');button()
  logit(k,status());snap(k+'-game')
  if k!='bell':assert E('w.here.clear'), k
 if not subset or 'tide' in subset:logit('race',E('g.save.data.life.whaleRace?.path?.length||0'))
 b.close()
"""
exec(lib+body.replace("\x27"*3,'"'+'"'+'"')+"\n"+"\x27"*3+")")

