import {L,tx,type Copy} from '../i18n/locale';
import {report} from '../journey/signals';
import {fairy} from '../audio/fairy';
import {playCue} from '../audio/effects';
import {grantBuff} from '../life/cooking';
import {changeShells} from '../life/shell-wallet';
import {ensureHome} from '../life/state';
import {addHomeXp} from '../life/unlocks';
import type {Box,Vec} from '../slime/types';
import type {PlayerHandle, ZoneContext} from './types';
import {market,craftParts} from './park-market';

type Update = (time:number, dt:number, p:PlayerHandle)=>void;
const clamp=(u:number)=>Math.max(0,Math.min(1,u));
const ease=(u:number)=>clamp(u)**2*(3-2*clamp(u));
const gold=0xffbf53, jade=0x207872, cherry=0xe33519, ivory=0xffedbb;

function action(z:ZoneContext,id:string,position:Vec,radius:number,title:Copy,sub:Copy,act:()=>void,
                alternate?:()=>[Copy,Copy]|undefined) {
  z.interact({id,position,radius,act,prompt:()=>{
    const other=alternate?.();
    return {title:tx(other?.[0]??title),sub:tx(other?.[1]??sub)};
  }});
}

export const parkSeats = [[17,38],[9,55],[-3,70],[7,76]];

/** Benches are ordinary walkable scenery. */
export function benches(z:ZoneContext,root:any,boxes:Box[],sites:number[][]):void {
  const {put,finish}=craftParts(z.T,root,z.rect.id+'-benches');
  const lake=z.rect.id==='lake', w=lake?2.8:2.4;
  for (const [i,[x,zz]] of sites.entries()) {
    const y=lake?Math.max(z.ground(x-1.1,zz),z.ground(x+1.1,zz)):z.ground(x,zz);
    const id=z.rect.id+'-bench-'+i;
    function solid(name:string,dx:number,h:number,dz:number,a:number,b:number,d:number) {
      boxes.push({name:id+name,min:[x+dx-a/2,y+h-b/2,zz+dz-d/2],
        max:[x+dx+a/2,y+h+b/2,zz+dz+d/2],camera:true});
    }
    solid('-seat',0,.55,0,w,.18,.77);
    solid('-back',0,1.02,.366,w,.76,.12);
    for(let k=0;k<4;k++)put('wood',k%2?0xba7445:0xd18c52,x,y+.55,zz+(k-1.5)*.19,w,.18,.181);
    for(let k=0;k<3;k++)put('wood',k===2?0x924724:0xbf7540,x,y+.813+k*.23,zz+.32+k*.022,w,.2,.094,.093);
    for(const s of [-1,1]) {
      const dx=s*(w/2-.23);
      solid('-support'+s,dx,.23,0,.16,.46,.67);
      solid('-arm'+s,dx,.79,0,.13,.3,.73);
      put('paint',jade,x+dx,y+.362,zz,.15,.195,.7);
      for(const d of [-.265,.265]){
        const bottom=Math.min(-.06,z.ground(x+dx,zz+d)-y-.05);
        put('paint',0x284d47,x+dx,y+(.28+bottom)/2,zz+d,.132,.28-bottom,.132);
        put('paint',gold,x+dx,y+.222,zz+d,.141,.048,.141);
      }
      put('paint',jade,x+dx,y+.99,zz+.45,.132,.79,.095,.093);
      put('wood',0x954b2a,x+dx,y+.888,zz-.047,.146,.103,.77);
      put('rod',jade,x+dx,y+.745,zz-.29,.047,.21,.047);
      for(let k=0;k<3;k++)put('sphere',gold,x+dx,y+.813+k*.23,zz+.272+k*.022,.028,.028,.016);
    }
  }
  finish();
}

function kiteFlight(z:ZoneContext,root:any,kites:any[],y:number):Update {
  const {T}=z;
  const group=new T.Group(); group.name='park-kite-flight-fx'; group.visible=false; root.add(group);
  const lineGeo=new T.BufferGeometry();
  const cord=new T.BufferAttribute(new Float32Array(17*3),3); lineGeo.setAttribute('position',cord);
  const string=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xfff3cc})); string.frustumCulled=false; group.add(string);
  const tailGeo=new T.PlaneGeometry(1,1,1,20), tail=tailGeo.attributes.position;
  const ribbon=new T.Mesh(tailGeo,new T.MeshBasicMaterial({color:0xff6229,side:T.DoubleSide}));
  ribbon.frustumCulled=false; group.add(ribbon);
  // Aerial kite goal ring that responds to real wind + windmill hill updrafts
  const goalRing=new T.Mesh(
    new T.TorusGeometry(1.65,0.125,8,64),
    new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  );
  // Use the torus's own vertices. The lit arc and the unlit part share one mesh.
  const uv=goalRing.geometry.attributes.uv;
  const colors=new T.BufferAttribute(new Float32Array(uv.count*3),3);
  const unlit=new T.Color(0xd58a23),lit=new T.Color(0xfff7ba),clear=new T.Color(0x69ffd6);
  goalRing.geometry.setAttribute('color',colors);
  let filled=-1,flash=0,peak=0,previousPeak=0,nearMiss=false,advised=false;
  function fill(ticks:number){
    if(filled===ticks)return;
    filled=ticks;
    for(let i=0;i<uv.count;i++){
      const c=ticks===64?clear:uv.getX(i)*64<ticks?lit:unlit;
      colors.setXYZ(i,c.r,c.g,c.b);
    }
    colors.needsUpdate=true;
  }
  goalRing.name='park-kite-goal-fx';
  goalRing.userData.walkThrough=true;
  group.add(goalRing);
  const goalSites: [number, number, number][] = [
    [10, y + 6.8, 56],
    [18, y + 8.5, 62],
    [2, y + 6.2, 62],
  ];
  let goalIdx = 0, holdInRing = 0;
  let active=-1, next=1, age=0, reel=0, speed=0;
  let player:PlayerHandle|undefined;
  const rack=kites.map(m=>({pos:m.position.clone(),size:m.scale.x,roll:m.rotation.z}));
  const end=new T.Vector3(), wind=new T.Vector3(), start=new T.Vector3();
  function reset(){
    const m=kites[active], home=rack[active];
    m.position.copy(home.pos); m.scale.setScalar(home.size); m.rotation.set(0,0,home.roll);
    if(z.life){
      if(peak>previousPeak)z.save?.();
      report(z.life,'kite-end');
    }
    z.ctx?.neighborEvent?.('reel',active);
    group.visible=false; active=-1; holdInRing=flash=0;fill(0);goalRing.scale.setScalar(1);
  }
  action(z,'park-kite',[-1,y,47.2],2.25,L('放纸鸢','Fly a kite'),L('跑起来，让纸鸢在金环里稳住 1.2 秒','Run and hold your kite in the ring for 1.2 seconds'),()=>{
    if(active>=0){if(!reel)reel=.001;return;}
    active=next; next=(next+1)%kites.length; age=reel=speed=holdInRing=0;
    end.copy(rack[active].pos); group.visible=true;
    peak=flash=0;previousPeak=z.life?.records['park-kite-alt']??0;nearMiss=advised=false;fill(0);
    z.ctx?.neighborEvent?.('fly',active);
    if(z.life)report(z.life,'kite-start');
    goalRing.position.set(...goalSites[goalIdx]);
    player?.mood('Happy',1.5);
    player?.toast(tx(L('跑动或摊开（C）升高。让纸鸢在金环里稳住 1.2 秒，回摊收线。','Run or flatten (C) to climb. Hold the kite in the ring for 1.2 s. Return to reel in.')),3400);
  },()=>active>=0?[L('收回纸鸢','Reel in the kite'),L('下次换一只蝴蝶','Try another butterfly next time')]:undefined);
  return (t,dt,p)=>{
    player=p;
    if(active<0||p.paused)return;
    const [x,h,zz]=p.position, distance=Math.hypot(x+1,zz-48);
    if(distance>48||Math.abs(h-y)>18||p.swimming){reset();return;}
    age+=dt;
    if(reel||distance>42)reel+=dt;
    if(reel>=1){reset();return;}
    const m=kites[active], home=rack[active], lift=ease((age-.34)/.86)*(1-ease(reel/.68));
    speed+=(clamp(Math.hypot(p.velocity[0],p.velocity[2])/6)-speed)*(1-Math.exp(-dt*3));
    const envWind = z.ctx?.U?.uMeadowWind?.value ?? z.ctx?.weather?.wind ?? 0.4;
    const millDist = Math.hypot(x - 20, zz - 64);
    const updraft = millDist < 15 ? (1 - millDist / 15) * 4.4 : 0;
    const tugLift = p.spread > 0.3 ? 2.4 : 0;
    start.set(x,h+.47,zz);
    wind.set(
      x + (1.6 + envWind * 2.2) + Math.sin(t*1.8)*.63 - p.velocity[0]*.34,
      h + 3.1 + speed*2.9 + envWind*1.6 + updraft + tugLift + Math.sin(2.6*t)*.24,
      zz - (1.2 + envWind * 1.4) + Math.sin(t)*.54 - p.velocity[2]*.34,
    );
    end.lerp(wind,1-Math.exp(-dt*4));
    const out=ease(age/.34)*(1-ease((reel-.68)/.32));
    m.position.copy(home.pos); m.position.z-=1.48*out; m.position.lerp(end,lift);
    const hand=z.ctx?.neighborKiteHold?.();
    if(hand){
      const pass=reel?ease((reel-.38)/.28)*(1-ease((reel-.71)/.28)):ease(age/.3)*(1-ease((age-.36)/.52));
      m.position.lerp(hand,pass);m.position.y+=.21*pass;
    }
    m.rotation.set(.22*lift,Math.sin(t*1.4)*.42*lift,home.roll*(1-lift)+Math.sin(t*2.8)*.29*lift);
    m.scale.setScalar(home.size+(1.54-home.size)*lift);
    const [gx,gy,gz]=goalSites[goalIdx];
    goalRing.position.set(gx, gy + Math.sin(t*1.6)*0.25, gz);
    goalRing.rotation.y = Math.atan2(x-gx,zz-gz);
    goalRing.rotation.z = Math.PI/2;
    if(flash>0){
      flash-=dt;
      if(flash<=0){goalIdx=(goalIdx+1)%goalSites.length;fill(0);}
    }
    const alt = Math.round((m.position.y - y) * 10);
    if (z.life && alt > (z.life.records['park-kite-alt'] ?? 0)) z.life.records['park-kite-alt'] = alt;
    peak=Math.max(peak,alt);
    if(flash>0){fill(64);goalRing.scale.setScalar(1.25);}
    else if (reel === 0 && m.position.distanceTo(goalRing.position) < 2.65) {
      if(!holdInRing&&!nearMiss){nearMiss=true;z.ctx?.neighborEvent?.('near',active);fairy('step',.42);}
      holdInRing += dt;
      fill(Math.min(63,Math.floor(holdInRing/1.2*64)));
      goalRing.scale.setScalar(1+holdInRing*.16);
      if (holdInRing >= 1.2) {
        holdInRing = 0;
        flash=.42;fill(64);advised=true;
        const best=peak>previousPeak;
        previousPeak=Math.max(previousPeak,peak);
        z.ctx?.neighborEvent?.('ring',active);
        if(z.life)report(z.life,'kite-ring',best?'peak':'clear');
        playCue('shell');
        p.mood('Happy', 1.6);
        const dayKey = z.dayKey?.() ?? new Date().toISOString().slice(0, 10);
        const kKey = 'park-kite-daily-' + dayKey;
        const done = z.life ? (z.life.records[kKey] ?? 0) : 99;
        let bonus = '';
        if (z.life && done < 3) {
          z.life.records[kKey] = done + 1;
          changeShells(z.life, 8, 'earn', 'sport');
          addHomeXp(z.life, 8);
          z.save?.();
          bonus=tx(L(' · 贝壳 +8 · 家园经验 +8',' · Shells +8 · Home XP +8'));
        }else if(best)z.save?.();
        const mark=best?tx(L(' · 新高度纪录 ',' · New peak '))+(peak/10).toFixed(1)+' m':'';
        p.toast(tx(L('穿环成功','Ring cleared'))+mark+bonus,2800);
      }
    } else {
      holdInRing = Math.max(0, holdInRing - dt * 0.6);
      fill(Math.floor(holdInRing/1.2*64));
      goalRing.scale.setScalar(1+holdInRing*.16);
      if(!advised&&age>8&&!reel){
        advised=true;
        p.toast(nearMiss?tx(L('亮段还会慢慢退回，把纸鸢移回环心。','The arc fades slowly. Guide the kite back to the centre.')):
          tx(L('看天上的纸鸢，试试风车坡的上升气流。','Watch the kite and try the updraft by the windmill.')),2400);
      }
    }
    for(let i=0;i<=16;i++){
      const u=i/16;
      cord.setXYZ(i,x+(m.position.x-x)*u,start.y+(m.position.y-start.y)*u-.66*u*(1-u),zz+(m.position.z-zz)*u);
    }
    cord.needsUpdate=true;
    for(let i=0;i<=20;i++) {
      const u=i/20, a=m.position.x+u*lift*(.36*Math.sin(u*8-t*5)-.18*p.velocity[0]);
      for(let j=0;j<2;j++)tail.setXYZ(2*i+j,a+(j-.5)*(.088-.054*u)*lift,m.position.y-(.1+u*1.77)*lift,
        m.position.z+u*lift*(.5-.18*p.velocity[2]));
    }
    tail.needsUpdate=true;
  };
}

type Treat='water'|'fruit'|'picnic';

export function parkOutings(z:ZoneContext,root:any,boxes:Box[],picnics:number[][]):Update {
  const {T}=z, {kites,kiteY,cartY}=market(z,root,boxes);
  benches(z,root,boxes,parkSeats);
  const fly=kiteFlight(z,root,kites,kiteY);
  const deco=craftParts(T,root,'park-tea-fx');
  const fx=new T.Group(); fx.name='park-treat-fx'; fx.visible=false; root.add(fx);
  const bites=new T.InstancedMesh(new T.SphereGeometry(1,16,12),new T.MeshStandardMaterial({roughness:.22}),24);
  bites.frustumCulled=false; fx.add(bites);
  const pastry=new T.Group(); fx.add(pastry);
  const cake=craftParts(T,pastry,'osmanthus-cake-fx');
  cake.put('paint',0xffcf70,0,0,0,.21,.139,.196);
  for(let i=0;i<5;i++)cake.put('sphere',0xff8e1f,.044*Math.cos(i*1.257),.071,.044*Math.sin(i*1.257),.025,.012,.025);
  cake.finish();
  const node=new T.Object3D(), color=new T.Color();
  let treat:Treat='fruit', age=0, tasted=false;
  const source=new T.Vector3();
  function start(kind:Treat,x:number,y:number,zz:number) {
    if(fx.visible)return;
    treat=kind; source.set(x,y,zz); age=0; tasted=false; fx.visible=true;
  }
  action(z,'park-hawthorn',[12,cartY,39.28],1.98,L('尝冰糖葫芦','Try candied hawthorn'),
    L('咬开脆糖衣','Crunch through the sugar shell'),()=>start('fruit',12,cartY+2.06,39.88));
  for (const [i,[bx,zz]] of parkSeats.entries()) {
    const x=bx-1.85, y=z.ground(x,zz);
    action(z,'park-spring-'+i,[x,y,zz-.28],1.26,L('喝口清泉','Take a drink'),
      L('打开龙头接水','Turn on the tap'),()=>start('water',x,y+1.27,zz));
    deco.put('ring',0xcc9852,x,y+1.07,zz,.283,.23,.26,Math.PI/2);
    deco.put('rod',0x66cccc,x,y+1.059,zz,.222,.021,.168);
    deco.put('sphere',gold,x,y+1.33,zz+.2,.066,.053,.061);
    deco.put('rod',jade,x,y+1.38,zz+.2,.022,.21,.022,0,0,Math.PI/2);
    deco.put('paint',jade,x,y+.77,zz,.49,.104,.49);
    deco.put('paint',0x957458,x,y+.106,zz,.57,.17,.57);
  }
  for(const [i,[x,zz]] of picnics.entries()){
    const y=z.ground(x,zz);
    action(z,'park-picnic-'+i,[x+.47,y,zz+.36],1.85,L('打开野餐篮','Open the picnic basket'),
      L('尝一块桂花糕','Try an osmanthus cake'),()=>start('picnic',x,y+.56,zz));
    for(let j=0;j<16;j++) {
      const a=Math.PI*j/8;
      deco.put('rod',j%2?0xe5b763:0xb47637,x+.3*Math.sin(a),y+.268,zz+.25*Math.cos(a),.017,.404,.017);
    }
    for(let j=0;j<5;j++){
      const a=Math.PI*j*.4;
      deco.put('sphere',j%2?cherry:gold,x+.158*Math.sin(a),y+.492,zz+.146*Math.cos(a),.095,.094,.095);
    }
    deco.put('paint',ivory,x,y+.55,zz,.163,.097,.164,0,.36);
    const px=x+1.36,pz=zz+.83,h=z.ground(px,pz)+.076;
    deco.put('rod',ivory,px,h,pz,.228,.041,.228);
    deco.put('ring',jade,px,h+.022,pz,.207,.207,.18,Math.PI/2);
    for(const side of [-1,1]){
      deco.put('paint',0xffcc66,px+side*.088,h+.069,pz,.14,.097,.153,0,side*.13);
      deco.put('sphere',cherry,px+side*.088,h+.119,pz,.024,.016,.024);
      const xx=x+(side<0?.7:1),cy=z.ground(xx,zz+.5);
      deco.put('rod',0x975329,xx,cy+.235,zz+.5,.075,.012,.075);
      deco.put('ring',jade,xx,cy+.23,zz+.5,.092,.092,.079,Math.PI/2);
    }
  }
  deco.finish();
  function drop(i:number,tint:number,x:number,y:number,zz:number,r:number,h=r) {
    node.position.set(x,y,zz); node.scale.set(r,h,r); node.updateMatrix();
    bites.setMatrixAt(i,node.matrix); bites.setColorAt(i,color.setHex(tint));
  }
  return (t,dt,p)=>{
    fly(t,dt,p);
    if(!fx.visible||p.paused)return;
    const [x,y,zz]=p.position;
    age+=dt;
    if(age>=2.05||Math.hypot(x-source.x,y-source.y,zz-source.z)>5){fx.visible=false;return;}
    const water=treat==='water', n=water?14:treat==='fruit'?4:1;
    pastry.visible=treat==='picnic'&&age<.87;
    bites.count=treat==='picnic'?0:n;
    for(let i=0;i<n;i++){
      const u=clamp((age-i*(water?.079:.19))/.87), f=ease(u);
      const r=(water?.055:treat==='fruit'?.097:.148)*(1-ease((u-.79)/.21));
      const px=source.x+(x-source.x)*f, py=source.y+(y+.4-source.y)*f+(water?1.5:2.1)*u*(1-u);
      const pz=source.z+(zz-source.z)*u;
      if(treat==='picnic'){
        pastry.position.set(px,py,pz); pastry.rotation.set(u*2,u*4,0); pastry.scale.setScalar(r/.148);
      }else drop(i,water?0x52dcff:cherry,px,py,pz,r,water?r*1.7:r);
    }
    if(age>.72&&!tasted) {
      if(treat==='fruit')z.ctx?.neighborEvent?.('sweet');
      tasted=true; p.mood('Happy',1.7);
      let extra = '';
      if (z.life) {
        const now = Date.now();
        if (water) grantBuff(z.life, 'glide_lift', '💧 清泉轻盈', 2 * 60_000, 'park-spring', now);
        else if (treat === 'fruit') grantBuff(z.life, 'move_speed', '🍡 糖葫芦元气', 2 * 60_000, 'park-hawthorn', now);
        else grantBuff(z.life, 'harvest_luck', '🍰 桂花糕甜运', 2 * 60_000, 'park-picnic', now);
        const home = ensureHome(z.life);
        const pal = home.ranch?.animals.find(a => a.following);
        const dayKey = z.dayKey?.() ?? new Date().toISOString().slice(0, 10);
        const shareKey = 'park-share-' + dayKey;
        if (pal && !z.life.records[shareKey]) {
          z.life.records[shareKey] = 1;
          pal.affection = Math.min(500, pal.affection + 15);
          pal.mood = 100;
          extra = tx(L(` · 与${pal.name}分享 +15好感！`, ` · Shared with ${pal.name} (+15 bond)!`));
        }
        z.save?.();
      }
      p.toast(tx(water?L('咕噜咕噜，凉快多了！（获 2 分钟滑翔轻盈）','Fresh and cool! (2m Glide Lift)'):treat==='fruit'?
        L('咔嚓！先甜后酸。（获 2 分钟奔跑元气）','Crunch! Sweet, then tart. (2m Speed Boost)'):L('桂花糕，软软糯糯。（获 2 分钟丰收甜运）','Soft osmanthus cake. (2m Harvest Luck)')) + extra, 2400);
    }
    if(tasted) {
      const k=(age-.72)/1.33;
      for(let i=0;i<10;i++){
        const a=i*2.4+t, radius=.32+.53*k;
        drop(bites.count+i,water?0x9aefff:i%2?gold:ivory,x+radius*Math.sin(a),y+.43+k*(.68+i%3*.36),
          zz+radius*Math.cos(a),.041*(1-k),.079*(1-k));
      }
      bites.count+=10;
    }
    bites.instanceMatrix.needsUpdate=true; if(bites.instanceColor)bites.instanceColor.needsUpdate=true;
  };
}
