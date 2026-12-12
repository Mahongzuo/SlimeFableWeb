"""Repeat the three reported cases in the production game with the ecology QA camera."""
from pathlib import Path
import sys
helper = Path(__file__).with_name('regression.py')
sys.argv.insert(1,'ocean')
params = dict(__file__=str(helper))
exec(helper.read_text('utf8').split('exec(compile(code')[0],params)
entry=params['entry']
code=params['code'].split('    total=p.evaluate')[0]+"""
    assert p.evaluate('e.snapshot.length')==200
    p.evaluate("g.ui.setImmersive(true,false)")
    for idx,name,distance,mode in [(61,'wasp',.245,'idle'),(67,'cicada',.338,'idle'),(116,'scalloped-hammerhead',4.1,'diving')]:
        require_animal(p,name,[.6,.24,.8],mode)
        record=p.evaluate('''([id,d])=>{
          const m=actor(id),q=m.position,b=m.rotation.y+.89;
          const saved=e.update;
          try{
            e.update=()=>{};
            const elevation=id==='scalloped-hammerhead'?.02:.11;
            window.pose=[[q.x+Math.sin(b)*d,q.y+d*(.28+elevation),q.z+Math.cos(b)*d],[q.x,q.y+d*elevation,q.z]];
            tick(3);
            return [m.visible,q.toArray(),a.camera.position.toArray(),a.camera.near];
          }finally{e.update=saved}
        }''',[name,distance])
        print('capture',name,record,flush=True)
        assert record[0]
        shot(p,'refit-'+str(idx))
    assert not errors,errors
    browser.close()
    server.shutdown()
"""
exec(compile(code,str(entry),'exec'),dict(__file__=str(entry),__name__='__main__'))

