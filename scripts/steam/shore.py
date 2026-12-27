"""Capture a real catch. Fast-forward rendering between inputs, never write session state."""
from record import run,OUT
from pathlib import Path
from shutil import copy2

def shore(p,e,clip):
 e("""()=>{const [x,,z]=g.zones.interactables.find(v=>v.id==='fish-harbor-pier').position;
 window.rod=g.oceanAdventure.angling;
 s.teleport([x,s.world.support(x,z,Infinity,true)??.45,z]);s.yaw=0;draw(6)}""")
 p.keyboard.press('f')
 e('draw(46)')
 p.keyboard.press('f')
 assert e("rod.session?.mode==='angling'")
 assert e("""()=>{for(let i=0;i<550&&rod.session.phase!=='bite';i++)draw();return rod.session.phase==='bite'}""")
 p.keyboard.down('f')
 e("""()=>{window.reel=()=>{const f=rod.session;
   if(rod.held&&(f.tension>=.7||rod.finished))window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF',bubbles:true}));
   else if(!rod.held&&!rod.finished&&f.tension<=.35)window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',bubbles:true}));
 };
 for(let i=0;i<960&&rod.session.phase==='reel'&&rod.session.progress<.79;i++){reel();draw()}}""")
 assert e("rod.session.progress>=.79")
 name='shore-cheer'
 if (OUT/(name+'.mp4')).exists():raise RuntimeError('Archive the existing capture before a retake')
 clip(name,5.2,'reel()')
 p.keyboard.up('f')
 print(e('[rod.session?.phase,rod.session.catch.fish,life.bag[rod.session.catch.fish]]'))
 assert e("rod.session.phase==='caught'&&life.bag[rod.session.catch.fish]>0")
 copy2(OUT/(name+'.mp4'),OUT/'shore.mp4')
if __name__=='__main__':run(shore)
