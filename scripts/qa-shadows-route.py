import re
rooms=e('c?.rooms') or json.loads(re.sub(r',\s*\]',']',Path('src/world-atlas/china/layout.ts').read_text().replace(' ', '').split('[][]=')[1].split(';')[0]))[i]
def look(pos,yaw=0,pitch=.18,arm=9):
 e("([v,y,o,r])=>{a.move(v);s.yaw=y;s.pitch=o;s.arm=r}",[pos,yaw,pitch,arm])
 p.wait_for_timeout(500)
def visit(v,x,y,z):return [v[0]+x,v[1]+y+.07,v[2]+z]
print(e("""rooms=>rooms.map(([x,y,z])=>({top:[-5,0,5].map(u=>[-4,0,4].map(v=>a.terrain.top(x+u,z+v,a.terrain.height(x+u,z+v),95).toFixed(1))), objects:[...h.residents.entries,...h.goods.entries,...h.workshops.entries].filter(q=>Math.abs(x-q.x)<10&&Math.abs(z-q.z)<9).map(q=>[q.x,q.z])}))""",rooms),flush=True)
for idx,(j,x,y,z,yaw,pitch,arm) in enumerate([(0,0,.1,8,0,.18,10),(1,.1,.1,-1,-.36,.05,3),(2,0,4.3,1,.47,.28,8),(1,0,.1,8,.55,.08,12),(2,0,.1,8,-.58,.35,24),(0,1,.1,5,.8,.02,5)]):
 look(visit(rooms[j],x,y,z),yaw,pitch,arm)
 snap(str(idx))
if mode=='after':
 print('probe',e("""()=>c.rooms.map(([x,y,z])=>{a.move([x,y+.1,z]);const support=(x,y,z)=>s.world.support(x,z,y+.12,true);return {floor:support(x,y,z),roof:support(x,y+4.04,z),stair:[0,7,15].map(n=>support(x+6.28,y+(n+1)*4.04/16,z+4.18-n*.47))}})"""),flush=True)
