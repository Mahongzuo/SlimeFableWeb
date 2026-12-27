from record import *
def actions(p,e,clip):
 if 'atlas' not in sys.argv:
  e('window.ss=g.sports;void 0')
  for sport in ['football','basketball','tennis','badminton','swim']:
   if (OUT/('play-'+sport+'.mp4')).exists():continue
   print(sport,e("""sport=>{const court=g.sportsPark.courts.find(t=>t.sport===sport);const [x,y,z]=court.gate;s.teleport([x,y,z+.66]);draw(3);ss.open(court);ss.start();window.m=ss.match;for(let i=0;i<(sport==='swim'?112:247);i++)ss.update(.01);draw(4);return [m.sport,m.players.length]}""",sport))
   p.wait_for_timeout(900)
   e("draw(3)")
   clip('play-'+sport,7.4 if sport in ('football','basketball') else 6.4,"""const id=m.sport;
    if(id==='swim'){
     if(m.swimPhase==='ready'||m.swimPhase==='set')return;
     if(!m.swimStarted||i===75)ss.act(0,true);
     if(i%13===0)ss.press();if(i%13===9)ss.release()
    }else{
     ss.keys.clear();
     ss.keys.add(i<98?'KeyW':'KeyD');
     if(i%41===5)ss.press();
     if(i%41===20)ss.release();
     if(i===95)ss.act(0,true)
    }""",sport in ['football','tennis','swim'])
   print('match',sport,e("[ss.match.time,m.players[0].distance,m.players[0].x,m.players[0].z]"))
   e("ss.stop();draw(3)")
 if 'sports' in sys.argv:return
 e('document.getElementById("cinema")?.remove();at.book.open();at.book.r=undefined;at.book.v=3;at.book.paint();draw(2)')
 clip('choose-map',3.2,"if(i===28){at.book.dialog.querySelectorAll('.wa-card')[1].click()}",True)
 print('atlas',e("""async()=>{let r=at.book.r;at.book.close();if(!r)throw Error('book');await at.go(r,r.points[0]);window.cv=at.stage.renderer.domElement;cv.dataset.film='yes';return [r.id,cv.width,cv.height]}"""))
 p.wait_for_timeout(1400)
 e("draw(24)")
 clip('citywalk',4.2,"s.keys.add('KeyW');s.yaw+=.002",True)
 e("s.keys.clear();draw(9)")
 p.keyboard.press("9")
 print('helicopter',e("[!!at.heli,at.heli?.phase,at.region.id]"))
 if e("!!at.heli"):
  clip('heli',11.6,"""if(i===173)dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w'}));if(i===191)dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}))""",False)
run(actions)
