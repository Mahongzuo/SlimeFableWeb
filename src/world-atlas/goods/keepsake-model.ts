import * as T from 'three';
import type {Specialty} from '../../../content/atlas-goods';
export type Triplet=[number,number,number];
export type Surface='food'|'glaze'|'china'|'metal'|'wood'|'glass'|'cloth'|'stone';
export type Bake=(geometry:T.BufferGeometry,position:Triplet,scale:Triplet,color:string,finish?:Surface,rotation?:Triplet)=>void;
const pi=Math.PI,tau=2*pi,ivory='#e5d9bb',ink='#383e40',brass='#bd9c59',windowBlue='#63848c';
export function craft(item:Specialty,add:Bake){
  const m='#'+item.base,a='#'+item.accent,f=item.finish,s=item.shape,wood='#8c6c50';
  const shade='#'+new T.Color(m).lerp(new T.Color(ink),.38).getHexString();
  const b=(x:number,y:number,z:number,w:number,h:number,d:number,c=m,mat:Surface='wood',rot:Triplet=[0,0,0])=>add(new T.BoxGeometry(1,1,1),[x,y,z],[w,h,d],c,mat,rot);
  const o=(x:number,y:number,z:number,w:number,h:number,d:number,c=m,mat:Surface='glaze',rot:Triplet=[0,0,0])=>{
    const fine=Math.max(w,h,d)>.115;
    add(new T.SphereGeometry(1,fine?12:7,fine?6:4),[x,y,z],[w,h,d],c,mat,rot);
  };
  function cyl(x:number,y:number,z:number,top:number,bot:number,h:number,c=m,n=16,mat:Surface='wood',d=1,rot:Triplet=[0,0,0]){add(new T.CylinderGeometry(top,bot,h,n),[x,y,z],[1,1,d],c,mat,rot);}
  function rod(p:Triplet,q:Triplet,r:number,c=a,mat:Surface='metal',end=r){
    const u=new T.Vector3(...p),v=new T.Vector3(...q),dir=v.clone().sub(u);
    const g=new T.CylinderGeometry(end,r,dir.length(),7);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    u.lerp(v,.5);add(g,[u.x,u.y,u.z],[1,1,1],c,mat);
  }
  function path(points:Triplet[],r:number,c=a,mat:Surface='wood'){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),Math.max(8,points.length*2),r,5,false);add(g,[0,0,0],[1,1,1],c,mat);
  }
  function hoop(x:number,y:number,z:number,r:number,small:number,c=a,flat=false,stretch=1,mat:Surface='metal'){
    const g=new T.TorusGeometry(r,small,5,24);if(flat)g.rotateX(pi/2);add(g,[x,y,z],flat?[1,1,stretch]:[1,stretch,1],c,mat);
  }
  function face(points:number[][],z:number,d:number,c=m,mat:Surface='wood'){
    const g=new T.ExtrudeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y))),{depth:d,bevelEnabled:false});add(g,[0,0,z],[1,1,1],c,mat);
  }
  function disk(x:number,y:number,z:number,r:number,h:number,c=a,mat:Surface='metal'){
    cyl(x,y,z,r,r,h,c,18,mat,1,[pi/2,0,0]);
  }
  function lathe(profile:number[][],c=m,mat:Surface='china',n=20){
    add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),n),[0,0,0],[1,1,1],c,mat);
  }
  function base(w=.9,d=.55){b(0,.035,0,w,.07,d,shade,'wood');}
  function rays(x:number,y:number,z:number,r:number,count:number,c=a){for(let j=0;j<count;j++){const t=tau*j/count;rod([x+Math.sin(t)*r*.52,y+Math.cos(t)*r*.52,z],[x+Math.sin(t)*r,y+Math.cos(t)*r,z],.012,c);}}
  function motif(x:number,y:number,z:number,r:number,style=f){
    if(['brick','circuit','bamboo','stripe','stripes','quilt','glass','cutwork','batik','tile','mosaic','star','diamond'].includes(style)){
      for(let i=-2;i<=2;i++){
        const xx=x+i*r*.32;
        if(style==='brick'||style==='circuit'){b(xx,y+.05*(i%2),z,.016,r*.85,.013,a);b(xx+r*.10,y+.08*(i%2),z+.013,r*.21,.014,.013,a);}
        else{face([[xx,y-r*.25],[xx+r*.13,y],[xx,y+r*.25],[xx-r*.13,y]],z,.013,(i%2?a:ivory),'glaze');}
      }
    }else if(style==='wave'||style==='cloud'){for(let k=-1;k<=1;k++)path(Array.from({length:9},(_,j)=>[x+(j-4)*r*.22,y+k*r*.25+Math.sin(j*1.3)*r*.09,z] as Triplet),.012,a);}
    else if(style==='swallow'||style==='hummingbird'){face([[x-r,y+r*.45],[x-r*.12,y],[x+r*.08,y+r*.19],[x+r*.8,y+r*.43],[x+r*.23,y-r*.1],[x+r*.1,y-r*.42],[x-r*.2,y-r*.10]],z,.016,a);}
    else{
      for(let j=0;j<6;j++){const t=tau*j/6;o(x+r*.36*Math.sin(t),y+r*.36*Math.cos(t),z,r*.09,r*.27,.018,j%2?a:ivory,'glaze',[0,0,-t]);}
      disk(x,y,z+.022,r*.13,.015,brass);
    }
  }
  function clock(x:number,y:number,z:number,r:number){disk(x,y,z,r,.035,ivory);rays(x,y,z+.023,r*.89,12,ink);rod([x,y,z+.045],[x+r*.38,y+r*.35,z+.045],.015,ink);rod([x,y,z+.05],[x-r*.49,y+r*.19,z+.05],.012,a);}
  function wheels(xs:number[],z=.24,r=.13){for(const x of xs)for(const k of [-1,1]){disk(x,r,k*z,r,.068,ink);disk(x,r,k*(z+.038),r*.52,.012,a);}}
  function windows(y:number,n:number,z:number,w=.95,h=.19){for(const k of [-1,1])for(let i=0;i<n;i++){const x=-w/2+(i+.5)*w/n;b(x,y,k*z,w/n*.73,h,.014,windowBlue,'glass');}}
  function roof(x:number,y:number,z:number,w:number,h:number,d:number,c=a,n=4){
    cyl(x,y,z,0,w/Math.SQRT2,h,c,n,'wood',d/w,[0,n===4?pi/4:0,0]);
  }
  function star(x:number,y:number,z:number,r:number,c=a){face(Array.from({length:10},(_,i)=>[x+Math.sin(i*pi/5)*r*(i%2?.45:1),y+Math.cos(i*pi/5)*r*(i%2?.45:1)]),z,.022,c,'metal');}
  if(s==='tower'){
    const round=['flute','lean','deck','saucer','twist'].includes(f);
    if(f==='lattice'||f==='twist'||f==='saucer'){
      for(let j=0;j<4;j++){const t=j*pi/2+.5;const pt=(ang:number,r:number,h:number):Triplet=>[Math.cos(ang)*r,h,Math.sin(ang)*r];
        const mid=pt(t+(f==='twist'?.85:0),.115,.6),top=pt(t+(f==='twist'?1.5:0),f==='twist'?.22:.09,1.04);
        rod(pt(t,.34,.045),mid,.032,m);rod(mid,top,.023,m);
        rod(pt(t+.5,.25,.18),pt(t+pi/2,.14,.49),.013,a);}
      for(const h of [.14,.54,.99])cyl(0,h,0,h<.2?.27:h>.9?.19:.15,h<.2?.29:.16,.038,a,f==='lattice'?4:16,'metal');
      if(f==='saucer')o(0,1.01,0,.38,.115,.38,m,'metal');rod([0,1.02,0],[0,1.30,0],.019,m,'metal',.006);
    }else if(round){
      for(let j=0;j<6;j++){let x=f==='lean'?.021*j:0;const r=f==='deck'?.105:.204-j*.006;cyl(x,.11+j*.143,0,r,r+.023,.148,m,16,'stone');cyl(x,.17+j*.143,0,r+.037,r+.028,.029,a,16,'stone');
        if(f==='lean')for(let k=0;k<8;k++){const t=k*tau/8;o(x+Math.sin(t)*r,.115+j*.143,Math.cos(t)*r,.025,.044,.024,shade,'stone');}}
      if(f==='deck'){o(0,.85,0,.29,.12,.29,a,'metal');rod([0,.89,0],[0,1.28,0],.026,m,'metal',.007);}
    }else{
      const levels=f==='stepped'?7:4;
      for(let i=0;i<levels;i++){const y=.04+(i+.5)/levels*.95,w=(.40-.16*i/levels)*(f==='stepped'?1-i/levels*.42:1);
        cyl(0,y,0,w*.65,w*.69,.95/levels,m,f==='wedge'?3:4,'stone',1,[0,pi/4,0]);
        for(let j=-1;j<=1;j++)b(j*w*.34,y,w*.47,.026,.62/levels,.013,a,'glass');}
      if(f.includes('clock'))clock(0,.82,.173,.13);
      if(f==='battlement'||f==='vents')for(const k of [-1,1])for(const l of [-1,1])b(k*.129,1.00,l*.129,.072,.17,.073,a);
      else roof(0,1.09,0,.37,.28,.37,a);
      if(['spire','clockspire','stepped'].includes(f))rod([0,1.08,0],[0,1.32,0],.024,m,'metal',.004);
    }base(.83,.72);
  }else if(s==='gate'||s==='temple'||s==='pagoda'){
    if(f!=='round')base(1.06,.68);
    if(s==='pagoda'&&f==='round'){
      for(let i=0;i<3;i++)cyl(0,.024+i*.041,0,.50-i*.047,.51-i*.047,.044,ivory,24,'stone');
      for(let i=0;i<3;i++){
        const y=.127+i*.207,r=.405-i*.080;
        cyl(0,y+.062,0,r*.72,r*.75,.13,'#934638',20,'wood');
        for(let j=0;j<8;j++){const t=j*tau/8;
          rod([Math.sin(t)*r*.77,y,Math.cos(t)*r*.77],[Math.sin(t)*r*.77,y+.132,Math.cos(t)*r*.77],.011,'#ae553d','wood');}
        cyl(0,y+.121,0,r*.87,r*.82,.035,'#417e78',20,'glaze');
        lathe([[r*.98,y+.154],[r,y+.17],[r*.88,y+.181],[r*.64,y+.211],[r*.38,y+.253],[r*.30,y+.269]],m,'glaze',20);
        hoop(0,y+.162,0,r*.986,.008,brass,true);
      }
      cyl(0,.844,0,.018,.067,.09,brass,12,'metal');o(0,.903,0,.030,.032,.030,brass,'metal');
    }else if(s==='pagoda'){
      const n=f==='round'?16:f==='stupa'?12:8,levels=f==='tiers'?5:3;
      for(let i=0;i<levels;i++){const h=.85/levels,r=.46-.23*i/levels;
        cyl(0,.08+i*h+h*.34,0,r*.69,r*.8,h*.7,f==='round'?a:m,n);
        cyl(0,.08+i*h+h*.82,0,r*.52,r,h*.43,f==='round'?m:a,n,'glaze');
        if(f==='round'||f==='tiers'){for(let k=0;k<8;k++){const t=tau*k/8;
          rod([Math.sin(t)*r*.76,.08+i*h,Math.cos(t)*r*.76],[Math.sin(t)*r*.72,.08+i*h+h*.57,Math.cos(t)*r*.72],.012,f==='round'?'#bd5141':wood,'wood');}
          hoop(0,.09+i*h,0,r*.82,.009,f==='round'?ivory:wood,true);}
      }
      cyl(0,1.01,0,.015,.072,.25,brass,9,'metal');
    }else if(s==='temple'){
      b(0,.104,0,.98,.09,.59,m,'stone');
      for(const z of [-.20,.20])for(let j=0;j<5;j++)cyl((j-2)*.19,.39,z,.042,.05,.49,m,10,'stone');
      b(0,.66,0,1,.09,.61,a);roof(0,.81,0,1.09,f==='spire'?.31:.22,.7,m);
      if(f==='spire')cyl(0,1.05,0,.008,.077,.32,brass,8,'metal');
    }else{
      for(const k of [-1,1]){b(k*.34,.37,0,.20,.6,.4,m,f==='torii'?'wood':'stone');
        if(f!=='torii')b(k*.34,.69,0,.27,.062,.47,a);}
      b(0,.71,0,.95,.12,.4,m);b(0,.56,0,.88,.055,.15,a);
      if(f==='torii')path([[-.57,.82,0],[-.37,.78,0],[0,.765,0],[.37,.78,0],[.57,.82,0]],.05,a);
      else if(f==='wall'||f==='kasbah')for(let j=-3;j<=3;j++)b(j*.135,.81,0,.076,.11,.36,m);
      else if(f==='brick'){
        b(0,.79,0,1.03,.055,.49,a,'stone');
        for(const k of [-1,1])for(let j=0;j<6;j++)b(k*.34,.14+j*.085,.206,.19,.014,.016,a,'stone');
        path([[-.255,.51,.217],[-.205,.63,.217],[0,.674,.217],[.205,.63,.217],[.255,.51,.217]],.033,a,'stone');
      }else {roof(0,.85,0,1.02,.20,.55,a);
        for(const k of [-1,1])for(let j=0;j<5;j++)b(k*.34,.13+j*.091,.205,.178,.015,.015,shade,'stone');
        b(0,.70,.218,.20,.071,.015,shade);}
    }
  }else if(s==='house'||s==='mill'){
    base(1.16,.77);const tall=['deco','gables','balcony','stave'].includes(f);
    const st=f==='stilts'||f==='lifeguard';const floor=st?.25:.09,h=tall?.55:.37;
    if(st)for(const x of [-.36,.36])for(const z of [-.23,.23])b(x,.15,z,.057,.3,.057,a);
    b(0,floor+h/2,0,.83,h,.49,m);windows(floor+h*.57,4,.254,.77,h*.36);
    b(.04,floor+h*.28,.266,.105,h*.55,.03,shade);const top=floor+h;
    if(f==='dome'||f==='taj'||f==='blue-dome'){
      o(0,top+.04,0,.265,.25,.24,a,'glaze');cyl(0,top+.30,0,.007,.03,.12,brass);
      for(const k of [-1,1]){if(f==='taj')for(const z of [-.25,.25]){cyl(k*.45,.36,z,.032,.054,.61,m,10);o(k*.45,.69,z,.048,.066,.048,a);}
        else o(k*.315,top,0,.113,.11,.12,a);}
    }else if(f==='shells'){for(let i=0;i<5;i++)o((i-2)*.15,top+.065,0,.085,.25+(2-Math.abs(i-2))*.045,.267,m,'china',[0,0,-.37+i*.20]);}
    else if(f==='deco'){for(let j=0;j<3;j++)b(0,top+j*.07,0,.88-j*.19,.08,.52-j*.08,j%2?a:m);}
    else {roof(0,top+.14,0,.99,.29,.65,f==='turf'?'#78855d':a);
      if(f==='stave'||f==='gables'){roof(0,top+.34,0,.55,.25,.44,a);rod([0,top+.41,0],[0,top+.61,0],.022,m);}
      if(f==='balcony'||f==='stilts'){b(0,floor+.13,.34,.88,.042,.20,a);for(let i=0;i<8;i++)b((i-3.5)*.11,floor+.22,.43,.025,.16,.027,shade);b(0,floor+.31,.43,.90,.026,.025,shade);}
    }
    if(s==='mill'){for(let i=0;i<4;i++){const t=i*pi/2+.4;rod([0,top,.27],[Math.sin(t)*.43,top+Math.cos(t)*.43,.28],.025,a);
      b(Math.sin(t)*.28,top+Math.cos(t)*.28,.30,.095,.28,.025,shade,'wood',[0,0,-t]);}}
  }else if(s==='bridge'||s==='stairs'){
    if(s==='stairs'){for(let i=0;i<6;i++)b((i-2.5)*.165,.045+i*.045,0,.167,.09+i*.09,.57-i*.035,i%2?a:m,'stone');}
    else{b(0,.32,0,1.19,.085,.36,m);for(const k of [-1,1]){for(const z of [-.15,.15])b(k*.36,.39,z,.089,f==='suspension'?.78:.52,.082,m,'stone');
      b(k*.36,.64,0,.10,.07,.37,a);
    }
    if(f==='suspension')for(const z of [-.16,.16]){path([[-.59,.34,z],[-.36,.79,z],[0,.44,z],[.36,.79,z],[.58,.34,z]],.016,a,'metal');for(let j=-3;j<=3;j++)rod([j*.10,.36,z],[j*.10,.44+.24*(j/3)**2,z],.007,a);}
    if(f==='arch')for(const z of [-.16,.16])path([[-.42,.03,z],[-.27,.20,z],[0,.293,z],[.27,.20,z],[.42,.03,z]],.055,a,'stone');}
  }else if(['tram','car','cabin'].includes(s)){
    const hanging=s==='cabin',booth=f==='booth',double=f==='double',rx=booth?.42:s==='car'?.88:1.04;
    if(!hanging)wheels([-.31,.32],.225,s==='car'?.132:.112);
    const y=hanging?.06:.19,body=booth?.78:double?.58:.36;
    b(0,y+body/2,0,rx,body,.46,m,'glaze');windows(y+body*.69,booth?2:s==='car'?3:5,.235,rx*.95,body*.40);
    for(const k of [-1,1])b(k*(rx*.5+.008),y+body*.68,0,.016,body*.36,.34,windowBlue,'glass');
    b(0,y+body+.025,0,rx+.045,.051,.49,a);if(double)windows(y+.13,6,.237,rx,.12);
    if(f==='taxi')b(0,y+body+.085,0,.19,.069,.14,brass);
    if(hanging&&!booth){rod([-.16,y+body+.05,0],[0,.77,0],.023,a);rod([.16,y+body+.05,0],[0,.77,0],.023,a);disk(0,.80,0,.075,.08,ink);}
    if(f==='pantograph')path([[-.21,.61,0],[.01,.77,0],[.17,.65,0],[0,.60,0]],.018,ink);
    if(f==='rickshaw'||f==='tuktuk'){disk(.53,.126,0,.125,.077,ink);rod([.40,.45,0],[.54,.17,0],.027,a);}
    if(f==='open')for(const k of [-1,1])for(const x of [-.34,0,.34])b(x,.46,k*.254,.025,.2,.025,brass);
  }else if(s==='boat'){
    const hull=[[0,.015],[.16,.025],[.44,.12],[.51,.24],[.47,.255],[.39,.185],[0,.17]];
    add(new T.LatheGeometry(hull.map(([r,y])=>new T.Vector2(r,y)),18),[0,0,0],[1.17,1,.44],m,'wood');
    b(0,.207,0,.73,.036,.26,a);
    if(['sail','dhow','twomasts','longship'].includes(f)){
      const n=f==='twomasts'?2:1;
      for(let i=0;i<n;i++){const x=n===1?-.10:(i-.5)*.43;
        rod([x,.21,0],[x,.94-i*.11,0],.018,wood);face([[x+.026,.91-i*.11],[x+.026,.36],[x+(n===2?.28:.48),.39]],-.013,.024,ivory,'cloth');}
      if(f==='longship')for(let j=0;j<6;j++)disk((j-2.5)*.115,.235,.21,.052,.019,j%2?a:brass);
    }else if(f==='gondola'){for(const k of [-1,1])path([[k*.26,.19,0],[k*.48,.23,0],[k*.56,.43,0]],.028,m);b(0,.26,0,.29,.059,.23,a);}
    else{b(0,.32,0,.63,.22,.28,f==='wheel'?ivory:m);windows(.34,5,.147,.63,.102);b(0,.46,0,.76,.056,.36,a);
      if(f==='wheel'){hoop(-.38,.28,.22,.18,.042,a);rays(-.38,.28,.223,.17,8);}
      if(f==='canopy')roof(0,.54,0,.79,.15,.43,m);}
  }else transportOrCraft();
  function transportOrCraft(){
    if(s==='animal'||s==='bird'||s==='fishcraft'||s==='beetle'||s==='butterfly'){
      const avian=s==='bird',fish=s==='fishcraft',long=f==='giraffe'||f==='llama',longleg=['egret','flamingo','crane'].includes(f);
      if(f==='crane'&&s==='bird'){
        for(const k of [-1,1]){
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.Float32BufferAttribute([-.20,.18,0,.18,.25,0,-.11,.69,k*.40,.01,.36,k*.085],3));
          const indices=[0,1,2,0,3,1,1,3,2,0,2,3];g.setIndex(k===1?indices:indices.reverse());g.computeVertexNormals();add(g,[0,0,0],[1,1,1],k===1?m:a,'cloth');
        }
        face([[-.46,.47],[-.13,.19],[.14,.17],[.32,.59],[.40,.55],[.30,.68],[.20,.44],[.085,.27]],-.024,.052,m,'cloth');
      }else if(s==='butterfly'){
        for(const k of [-1,1])for(const j of [0,1]){o(k*(j?.23:.28),j?.32:.57,0,j?.22:.29,j?.16:.24,.048,ink,'glaze',[0,0,k*(j?.4:-.55)]);o(k*.28,j?.34:.57,.035,j?.166:.21,j?.106:.16,.036,m,'glaze',[0,0,-k*.5]);}
        o(0,.45,.055,.042,.24,.046,ink);
      }else if(s==='beetle'){
        for(const k of [-1,1]){o(k*.102,.19,0,.135,.128,.32,m,'glaze');for(let j=0;j<3;j++)path([[k*.13,.13,(j-1)*.14],[k*.27,.095,(j-1)*.18],[k*.32,.035,(j-1)*.20]],.018,a);}
        o(0,.12,.30,.12,.082,.092,a);
      }else if(fish){
        o(0,.265,0,.40,.17,.10,m,'wood');face([[-.30,.27],[-.55,.45],[-.54,.11]],-.04,.08,a);
        face([[-.13,.39],[.04,.53],[.14,.39]],-.025,.05,a);disk(.27,.30,.079,.022,.014,ink);
        for(let j=-2;j<2;j++)rod([j*.085,.35,.084],[j*.085+.075,.20,.09],.014,a);
      }else{
        const bodyY=long?.53:longleg?.53:avian?.30:.31,bx=avian?-.035:0;
        o(bx,bodyY,0,fish?.4:avian?.24:.31,avian?.187:.203,avian?.15:.176,m,'wood');
        const hx=avian?.20:long?.26:.26,hy=long?1.03:longleg?.94:avian?.52:f==='cat'||f==='rabbit'?.60:.49;
        if(long||longleg)path([[.095,bodyY+.08,0],[.16,(bodyY+hy)/2,.008],[hx,hy,0]],long?.064:.04,m,'wood');
        o(hx,hy,0,avian?.133:.146,avian?.13:.142,.13,m,'wood');
        for(const k of [-1,1]){
          const legs=avian?[0]:[-.17,.17];for(const x of legs){rod([x,bodyY-.07,k*.088],[x+.03,.045,k*.09],long?.038:longleg?.016:.048,longleg?a:m,'wood');o(x+.064,.036,k*.09,.062,.027,.035,a);}
          o(hx+.071,hy+.035,k*.105,.025,.023,.016,ink);
          if(avian)o(-.055,bodyY+.035,k*.118,.205,.099,.044,a,'wood',[0,0,.10]);
          else if(['rabbit','koala','cat','llama','giraffe','lion','fantasy','sheep'].includes(f)){
            const r=f==='koala'?.092:.041;o(hx-.017,hy+.146,k*.09,r,f==='rabbit'?.169:.077,r*.75,a,'wood',[k*.30,0,0]);}
        }
        if(avian){const len=f==='kiwi'||longleg?.22:f==='toucan'?.25:.1;
          rod([hx+.1,hy+.006,0],[hx+.1+len,hy-(f==='kiwi'?.10:.025),0],f==='toucan'||f==='puffin'?.074:.036,a,'wood',.006);
          rod([-.18,bodyY,0],[-.38,bodyY+.07,0],.07,m,'wood',.015);
          if(f==='puffin')o(.239,hy+.014,.097,.087,.096,.026,ivory);}
        else if(f==='elephant'){
          path([[hx+.095,hy,0],[.43,.34,0],[.48,.22,0],[.53,.27,0]],.044,m);
          for(const k of [-1,1])o(hx-.05,hy,k*.129,.11,.139,.039,a);}
        else if(f==='lizard'||f==='seal')path([[-.18,.26,0],[-.38,.15,.02],[-.56,.11,.12]],.06,m);
        else if(f==='giraffe'||f==='fantasy')for(let j=0;j<8;j++)o(-.19+(j%4)*.115,bodyY+.06*(j%2),.151,.036,.038,.012,a);
        else if(f==='lion')for(let j=0;j<9;j++){const t=j*tau/9;o(hx+.02,hy+.118*Math.cos(t),.113*Math.sin(t),.07,.07,.055,a);}
        else if(f==='cat')o(.24,.51,.19,.05,.14,.05,a,'wood',[0,0,-.23]);
      }
    }else if(['vase','pot','bowlware','lantern','bell','drum','basket','postbox','balloon','hat'].includes(s)){
      if(s==='vase'||s==='pot'){
        const metal=f==='dallah',glass=f==='glass';
        lathe([[0,.032],[.165,.032],[.184,.071],[.15,.11],[.245,.24],[.285,.42],[.245,.54],[.137,.62],[.106,.72],[.126,.766],[.144,.78],[.144,.80],[.105,.80],[.09,.71]],m,metal?'metal':glass?'glass':'china');
        for(const [h,r] of [[.082,.165],[.54,.242],[.763,.125]])hoop(0,h,0,r,.012,a,true,1,metal?'metal':'glaze');
        if(f==='handles'||s==='pot')for(const k of [-1,1]){
          if(k===1&&s==='pot')path([[.22,.38,0],[.35,.43,0],[.43,.62,0],[.52,.66,0]],.049,m,metal?'metal':'china');
          else path([[k*.126,.66,0],[k*.31,.65,0],[k*.37,.46,0],[k*.225,.37,0]],.032,m,metal?'metal':'china');}
        if(s==='pot'){cyl(0,.809,0,.08,.145,.06,a);o(0,.862,0,.043,.047,.043,m);}
        if(f==='glass')for(let j=0;j<7;j++){const t=j*tau/7;path([[.155*Math.sin(t),.12,.155*Math.cos(t)],[.28*Math.sin(t+.38),.40,.28*Math.cos(t+.38)],[.15*Math.sin(t+.7),.60,.15*Math.cos(t+.7)]],.014,a,'glass');}
        else if(s==='vase')motif(0,.405,.274,.24);
      }else if(s==='bowlware'||s==='basket'||s==='drum'){
        const high=s==='basket'?.48:s==='drum'?.24:.19;
        lathe([[0,.025],[.21,.025],[.25,.055],[.32,high*.60],[.42,high],[.42,high+.033],[.39,high+.037],[.33,high*.72],[.18,.06],[0,.06]],m,s==='basket'?'wood':s==='drum'?'metal':'china');
        hoop(0,high+.023,0,.402,.016,a,true);
        if(s==='drum'){cyl(0,high+.026,0,.39,.39,.009,ivory,24,'cloth');for(let j=0;j<10;j++){const t=j*tau/10;cyl(.36*Math.sin(t),.166,.36*Math.cos(t),.061,.052,.024,a,9,'metal');}}
        else if(s==='basket'){for(let j=0;j<12;j++){const t=j*tau/12;path([[Math.sin(t)*.24,.065,Math.cos(t)*.24],[Math.sin(t+.30)*.31,.25,Math.cos(t+.30)*.31],[Math.sin(t+.61)*.408,.48,Math.cos(t+.61)*.408]],.014,a);}
          path([[-.38,.47,0],[-.29,.72,0],[0,.82,0],[.29,.72,0],[.38,.47,0]],.027,a);}
        else for(let j=0;j<3;j++){const t=j*tau/3;o(.115*Math.sin(t),.129,.115*Math.cos(t),.069,.105,.068,a,'glass');}
      }else if(s==='lantern'||s==='balloon'){
        const balloon=s==='balloon',n=f==='mosaic'?12:6;
        if(balloon){o(0,.67,0,.335,.40,.335,m,'cloth');b(0,.088,0,.20,.15,.16,a);for(let j=0;j<6;j++){const t=j*tau/6;path([[.095*Math.sin(t),.13,.083*Math.cos(t)],[.18*Math.sin(t),.355,.18*Math.cos(t)],[.315*Math.sin(t),.62,.315*Math.cos(t)],[.19*Math.sin(t),.988,.19*Math.cos(t)]],.017,a,'cloth');}}
        else{cyl(0,.45,0,.23,.23,.48,m,n,'glass');for(const y of [.20,.69])cyl(0,y,0,.27,.29,.068,a,n,'metal');
          for(let j=0;j<n;j++){const t=j*tau/n;rod([.244*Math.sin(t),.22,.244*Math.cos(t)],[.244*Math.sin(t),.67,.244*Math.cos(t)],.015,brass);
            if(f!=='tassel')o(.235*Math.sin(t),.43,.235*Math.cos(t),.062,.094,.06,j%2?ivory:a,'glass');}
          roof(0,.765,0,.47,.11,.47,a,n);hoop(0,.86,0,.087,.012,brass);
          if(f==='tassel')for(let i=-2;i<=2;i++)rod([i*.08,.195,0],[i*.08,.035,0],.016,a,'cloth');}
      }else if(s==='bell'){
        lathe([[.255,.09],[.275,.112],[.257,.15],[.20,.195],[.164,.45],[.118,.53],[0,.55]],m,'metal');
        hoop(0,.59,0,.075,.022,a);o(0,.075,0,.052,.071,.053,a,'metal');hoop(0,.153,0,.245,.012,a,true);
        if(f==='strap')path([[-.1,.54,0],[-.11,.77,0],[.10,.77,0],[.11,.54,0]],.029,a,'wood');
        if(f==='crack')path([[.01,.121,.259],[-.019,.22,.20],[.021,.29,.187],[-.005,.37,.182]],.011,ink);
      }else if(s==='postbox'){
        cyl(0,.095,0,.253,.27,.19,shade);cyl(0,.47,0,.215,.225,.59,m,20,'metal');cyl(0,.82,0,.212,.28,.096,m,20,'metal');o(0,.86,0,.20,.064,.2,m);
        b(0,.655,.203,.227,.043,.027,ink);b(0,.400,.218,.141,.135,.018,ivory);b(0,.40,.232,.088,.012,.011,a);
      }else{
        const brim=f==='brim';cyl(0,.115,0,brim?.49:.30,brim?.51:.32,.046,m,24,'cloth',.9);
        if(f==='tassel'){cyl(0,.29,0,.20,.255,.34,m,18,'cloth');path([[0,.47,0],[.14,.48,0],[.218,.34,0]],.017,a,'cloth');}
        else{o(0,.206,0,.285,f==='earflaps'?.315:.14,.256,m,'cloth');hoop(0,.163,0,.272,.019,a,true,.91,'cloth');
          if(f==='beret')cyl(0,.36,0,.02,.022,.062,a);
          if(f==='earflaps')for(const k of [-1,1]){o(k*.248,.139,0,.043,.12,.091,a,'cloth');path([[k*.25,.11,0],[k*.274,.06,.023],[k*.278,.015,.072]],.014,m,'cloth');}}
      }
    }else textilesAndTools();
  }
  function textilesAndTools(){
    if(['scroll','tablet','frame','plate','board','palette','star','clapper','sign','easel','seal'].includes(s)){
      if(s==='scroll'||s==='frame'||s==='tablet'||s==='easel'){
        const w=s==='scroll'?.64:.78,h=s==='scroll'?.77:.65;
        b(0,h/2+.06,0,w,h,.066,m,s==='scroll'?'cloth':s==='tablet'?'stone':'wood');
        if(s==='scroll')for(const y of [.056,h+.073])rod([-w*.56,y,0],[w*.56,y,0],.033,a,'wood');
        if(s==='frame'||s==='easel'){for(const k of [-1,1]){
          b(k*w*.50,h/2+.06,.027,.044,h+.045,.061,a);b(0,h/2+.06+k*h*.5,.028,w+.044,.044,.061,a);}
          if(s==='easel')for(const k of [-1,1])rod([k*.34,.016,.11],[k*.08,.85,-.06],.03,wood);}
        motif(0,h*.55,.044,w*.48);
        if(s==='scroll'){for(let j=-4;j<=4;j++)rod([j*.062,.048,0],[j*.062,.016,0],.007,a,'cloth');}
      }else if(s==='plate'){
        disk(0,.39,0,.37,.065,m,'china');hoop(0,.39,.043,.346,.018,a);motif(0,.39,.05,.31);
        b(0,.035,.01,.50,.07,.25,shade);
      }else if(s==='board'){o(0,.12,0,.20,.064,.55,m,'wood');b(0,.181,0,.038,.014,.76,a);face([[-.03,.13],[.03,.13],[0,.29]],-.39,.11,a);}
      else if(s==='palette'){o(0,.098,0,.44,.077,.31,m,'wood');for(let j=0;j<7;j++){const t=j*.77;o(Math.cos(t)*.31,.166,Math.sin(t)*.19,.057,.024,.055,[a,'#98615b','#5a8192','#8a9160',ivory,'#a05b86',ink][j]);}o(.1,.17,-.15,.055,.008,.04,shade);}
      else if(s==='star'){b(0,.34,0,.77,.65,.082,a,'stone');star(0,.35,.053,.276,m);}
      else if(s==='sign'){
        let pts=f==='oval'?[[-.19,.72],[0,.80],[.19,.72],[.24,.46],[.13,.20],[0,.12],[-.14,.20],[-.24,.47]]:[[-.35,.68],[-.23,.77],[0,.70],[.23,.77],[.35,.68],[.27,.40],[0,.18],[-.27,.40]];
        face(pts,-.032,.069,m,'metal');if(f==='star')star(0,.54,.054,.206,a);else if(f==='shield'){
          // Raised double-six numerals on the road shield.
          for(const x of [-.093,.089]){hoop(x,.45,.058,.069,.017,a);path([[x-.065,.46,.057],[x-.058,.566,.057],[x+.027,.59,.057]],.017,a);}}
        else{for(const k of [-1,1])rod([k*.11,.63,.049],[k*.024,.32,.049],.022,a);}
        b(0,.095,0,.13,.18,.07,shade);base(.45,.25);
      }else if(s==='clapper'){b(0,.27,0,.76,.46,.082,m);b(0,.56,0,.76,.073,.082,a,'wood',[0,0,.15]);for(let j=0;j<5;j++)b((j-2)*.145,.56+(j-2)*.022,.05,.064,.061,.012,ink,'wood',[0,0,-.42]);for(let k=0;k<3;k++)b(-.04,.18+k*.085,.049,.52,.014,.013,a);}
      else{b(0,.11,0,.42,.21,.39,m);cyl(0,.27,0,.07,.14,.16,a,12,'metal');o(0,.41,0,.12,.102,.12,m,'metal');}
    }else if(['fan','parasol','kite','mask','crown','collar','knot','bag','sweater','glove','slippers','puppet'].includes(s)){
      if(s==='fan'){
        if(f==='round'){disk(0,.57,0,.30,.04,m,'cloth');hoop(0,.57,.026,.30,.013,a);rod([0,.03,0],[0,.455,0],.032,wood);motif(0,.57,.041,.27,'flower');}
        else{for(let j=0;j<13;j++){const t=(j-6)*.164,px=Math.sin(t),py=Math.cos(t);
          if(j<12){const t2=t+.165;face([[0,.12],[px*.63,.12+py*.63],[Math.sin(t2)*.63,.12+Math.cos(t2)*.63]],-.014,.026,j%2?m:shade,'cloth');}
          rod([0,.073,.022],[px*.59,.12+py*.59,.022],.01,a,'wood');
          if(f==='plumes')o(px*.58,.12+py*.58,.028,.051,.11,.019,m,'cloth',[0,0,-t]);}}
      }else if(s==='parasol'){
        rod([0,.025,0],[0,.75,0],.023,wood);cyl(0,.62,0,.025,.46,.19,m,14,'cloth');
        for(let j=0;j<14;j++){const t=tau*j/14;rod([0,.71,0],[.45*Math.sin(t),.525,.45*Math.cos(t)],.009,a,'wood');}
        o(0,.745,0,.032,.034,.032,a);
      }else if(s==='kite'){
        face([[0,.84],[.12,.62],[.48,.74],[.34,.40],[.12,.39],[.22,.095],[0,.23],[-.22,.095],[-.12,.39],[-.34,.40],[-.48,.74],[-.12,.62]],-.018,.042,m,'cloth');
        rod([-.45,.71,.03],[.45,.71,.03],.013,a);rod([0,.25,.033],[0,.82,.033],.014,a);motif(0,.49,.036,.22,'swallow');
      }else if(s==='mask'){
        o(0,.40,0,.285,.347,.125,m,'wood');for(const k of [-1,1]){
          o(k*.115,.47,.10,.113,.058,.035,a,'glaze',[0,0,k*.23]);o(k*.115,.47,.136,.066,.025,.013,ink);
          path([[k*.186,.563,.084],[k*.116,.594,.114],[k*.052,.538,.122]],.026,f==='tiger'?ink:a);
          if(f==='tiger'){o(k*.19,.67,0,.099,.094,.048,m);o(k*.077,.32,.116,.082,.057,.052,a);
            for(let j=0;j<3;j++)rod([k*(.141+j*.014),.55-j*.067,.103],[k*(.222+j*.008),.59-j*.065,.068],.015,ink);}
          if(f==='plumes')for(let j=0;j<3;j++)o(k*(.16+j*.034),.72+j*.021,0,.045,.161,.023,j%2?a:m,'cloth',[0,0,-k*(.4+j*.18)]);}
        o(0,.396,.14,.051,.077,.045,a);path([[-.083,.287,.095],[0,.266,.118],[.083,.287,.095]],.011,ink);
        if(f==='opera')for(const k of [-1,1]){
          path([[k*.025,.69,.060],[k*.074,.60,.108],[k*.211,.56,.065]],.023,ivory);
          path([[k*.207,.435,.079],[k*.177,.369,.10],[k*.103,.327,.119]],.022,ivory);
          path([[k*.17,.32,.092],[k*.11,.254,.08],[k*.067,.225,.085]],.015,ink);
        }
      }else if(s==='crown'||s==='collar'){
        if(s==='crown'){hoop(0,.15,0,.30,.045,m,true);
          for(let j=0;j<9;j++){const t=j*tau/9;const p:Triplet=[.28*Math.sin(t),.18,.28*Math.cos(t)],q:Triplet=[.40*Math.sin(t),.52,.40*Math.cos(t)];rod(p,q,f==='rays'?.055:.026,m,'metal',.004);
            if(f==='plumes')o(q[0],q[1],q[2],.07,.155,.037,j%2?m:a,'cloth',[0,t,-Math.sin(t)*.37]);}}
        else for(let k=0;k<3;k++){const r=.24+k*.066;hoop(0,.408,0,r,.017,m);for(let j=0;j<18;j++){const t=j*tau/18;o(r*Math.sin(t),.408+r*Math.cos(t),.02,.032,.036,.026,[m,a,ivory][(j+k)%3]);}}
      }else if(s==='bag'){o(0,.29,0,.256,.23,.126,m,'cloth');hoop(0,.59,0,.133,.016,a);rod([-.16,.46,.03],[.16,.46,.03],.017,a);motif(0,.30,.121,.17);}
      else if(s==='knot'){for(let j=0;j<4;j++){const t=j*pi/4;const pts=Array.from({length:17},(_,k)=>{const u=tau*k/16;return [Math.sin(u)*.235*Math.cos(t)-Math.cos(u)*.091*Math.sin(t),.45+Math.sin(u)*.235*Math.sin(t)+Math.cos(u)*.091*Math.cos(t),.018*j] as Triplet;});path(pts,.023,m,'cloth');}for(const k of [-1,1])rod([0,.25,0],[k*.078,.043,0],.025,a,'cloth');}
      else if(s==='sweater'){face([[-.15,.70],[-.31,.61],[-.45,.32],[-.31,.26],[-.20,.42],[-.21,.10],[.21,.10],[.2,.42],[.31,.26],[.45,.32],[.31,.61],[.15,.70],[0,.62]],-.045,.10,m,'cloth');for(let j=-3;j<=3;j++)b(j*.062,.53+.011*j*j,.062,.044,.049,.012,a,'cloth',[0,0,.6]);}
      else if(s==='glove'){o(0,.30,0,.184,.23,.085,m,'cloth');o(-.18,.35,0,.08,.13,.068,m,'cloth',[0,0,.56]);if(f==='stitch')for(let j=0;j<4;j++)o((j-1.5)*.081,.50+.025*Math.cos(j),0,.057,.138,.067,m,'wood');motif(0,.30,.084,.147,f==='snow'?'star':'diamond');}
      else if(s==='slippers'){for(const k of [-1,1]){o(k*.18,.10,0,.13,.065,.31,m,'wood');o(k*.18,.15,-.09,.126,.07,.19,a,'cloth');rod([k*.18,.11,-.21],[k*.18,.185,-.39],.075,m,'wood',.007);}}
      else{rod([0,.04,0],[.023,.81,0],.014,wood);face([[-.14,.16],[.16,.16],[.07,.54],[.12,.63],[.23,.65],[.12,.73],[.05,.87],[-.079,.77],[-.06,.58]],-.021,.048,m,'wood');for(const k of [-1,1]){path([[k*.05,.55,.04],[k*.25,.40,.04],[k*.35,.53,.04]],.024,a);rod([k*.35,.53,.032],[k*.29,.02,.032],.008,wood);}}
    }else ornaments();
  }
  function ornaments(){
    if(s==='flower'||s==='tree'||s==='coral'){
      const branch=['lavender','fern','wattle','olive'].includes(f)||s!=='flower';
      if(branch){
        const palm=s==='tree',height=palm?.76:.68;
        rod([0,.025,0],[0,height,0],palm?.045:.023,s==='coral'?m:wood,'wood',palm?.032:.011);
        for(let j=0;j<(palm?9:10);j++){
          const k=j%2?1:-1,t=j*tau/9,y=palm?height:.16+(j>>1)*.098,xx=palm?Math.cos(t)*.34:k*(.174-(j>>1)*.012),zz=palm?Math.sin(t)*.34:Math.sin(j)*.06;
          if(s==='coral'){path([[0,y,0],[xx*.76,y+.07,zz],[xx,y+.17,zz+.02]],.03,m);rod([xx*.7,y+.07,zz],[xx*1.36,y+.14,zz],.019,a);}
          else {path([[0,y,0],[xx*.55,y+.09,zz*.55],[xx,y+(palm?-.023:.11),zz]],.013,a);
            if(f==='wattle'||f==='lavender')for(let i=0;i<3;i++)o(xx+i*.018*k,y+.09+i*.024,zz,.043,.046,.036,m,'cloth');
            else o(xx*.7,y+.076,zz*.70,palm?.15:.074,.031,palm?.047:.037,m,'wood',[0,-t,palm?0:k*.45]);}}
      }else{const water=f==='lantern'||f==='paper';
        for(let layer=0;layer<2;layer++)for(let j=0;j<(layer?5:7);j++){
          const t=j*tau/(layer?5:7)+layer*.4,r=layer?.097:.172;
          o(Math.sin(t)*r,water?.16+layer*.082:.135+layer*.055,Math.cos(t)*r,.083,water?.139:.052,.155,layer?m:(water?a:m),water?'cloth':'glaze',[water?-.42:0,t,0]);}
        o(0,.245,0,.075,.047,.075,brass);}
    }else if(s==='peak'||s==='stone'){
      base(.99,.61);
      if(f==='basalt'){for(let j=0;j<9;j++){const h=.25+.31*(1-Math.abs(j-4)/5);cyl((j%3-1)*.149,.07+h/2,(Math.floor(j/3)-1)*.134,.091,.096,h,j%2?m:a,6,'stone');}}
      else if(s==='stone'){const metal=f==='mirror',pend=f==='pendant';o(0,pend?.38:.27,0,metal?.49:pend?.165:.37,pend?.295:.217,.188,m,metal?'metal':pend?'glaze':'stone');
        if(pend)hoop(0,.68,0,.066,.013,a);
        if(f==='strata')for(let j=0;j<4;j++)path([[-.24,.29+j*.022,.108],[-.09,.35+j*.009,.16],[.12,.28+j*.015,.17],[.25,.23+j*.016,.12]],.013,a);}
      else{const pyramids=f==='pyramids';
        for(let j=0;j<(pyramids?3:2);j++){const x=(j-.54)*.29,r=j?.24:.36,h=(pyramids?.54:.67)*(1-.25*j);
          cyl(x,.072+h/2,.046*j,0,r,h,m,pyramids?4:6,'stone',1,[0,pyramids?pi/4:.22*j,0]);
          if(f==='snow'||f==='summit')cyl(x,.078+h*.86,.046*j,0,r*.29,h*.29,ivory,6,'stone',1,[0,.22*j,0]);}
        if(f==='cable'){rod([-.19,.66,0],[.36,.53,0],.009,ink);b(.14,.53,0,.114,.089,.08,a);}}
    }else if(['flute','harmonica','lute','horn','pipes','castanets'].includes(s)){
      if(s==='flute'){rod([-.50,.16,-.05],[.5,.16,.05],.066,m,'wood');for(let j=0;j<7;j++){const x=(j-3)*.095;o(x,.222,x*.10,.023,.009,.022,ink);}for(const x of [-.40,.37])cyl(x,.16,x*.1,.069,.069,.035,a,12,'wood',1,[0,0,pi/2]);}
      else if(s==='harmonica'){b(0,.15,0,.91,.18,.27,a);for(const y of [.059,.244])b(0,y,0,.97,.045,.30,m,'metal');for(let i=0;i<10;i++)b((i-4.5)*.085,.15,.143,.056,.073,.018,ink);}
      else if(s==='lute'){o(-.175,.25,0,.265,.233,.106,m,'wood',[0,0,-.54]);rod([-.07,.36,0],[.32,.87,0],.052,a,'wood');disk(-.142,.30,.095,.066,.017,ink);
        for(let i=-1;i<=1;i++)rod([-.255+i*.015,.16,.10],[.33+i*.015,.87,.057],.005,ivory,'metal');
        for(let i=0;i<4;i++)rod([.23+i*.028,.73+i*.039,0],[.31+i*.028,.71+i*.039,0],.019,m);}
      else if(s==='horn'){path([[-.39,.43,0],[.25,.43,0],[.34,.29,0],[.17,.20,0],[-.22,.20,0],[-.30,.31,0],[-.16,.36,0],[.29,.35,0]],.043,m,'metal');
        rod([.24,.35,0],[.53,.39,0],.044,m,'metal',.15);for(let i=0;i<3;i++){rod([-.10+i*.10,.29,0],[-.10+i*.10,.55,0],.029,a);cyl(-.10+i*.10,.568,0,.045,.041,.021,m,8,'metal');}}
      else if(s==='pipes'){for(const k of [-1,1])rod([k*.36,.055,0],[k*.36,.73,0],.025,a);
        for(const y of [.087,.64])rod([-.38,y,0],[.38,y,0],.029,a);for(let j=0;j<5;j++){const x=(j-2)*.133,h=.29+j*.068;rod([x,.12,0],[x,.12+h,0],.047,m,'wood');cyl(x,.12+h+.002,0,.032,.032,.007,ink,8);}}
      else{for(const k of [-1,1]){o(k*.155,.16,0,.13,.077,.18,m,'wood');o(k*.155,.21,-.10,.086,.036,.105,a,'wood');}
        path([[-.14,.23,-.11],[-.13,.25,-.30],[.13,.25,-.30],[.14,.23,-.11]],.021,ink,'cloth');}
    }else if(['medal','clock','reel','wheel','ankh','boomerang','tiles','dice','doll'].includes(s)){
      if(s==='medal'){disk(0,.37,0,.274,.069,m,f==='nazar'||f==='eye'?'glass':'metal');hoop(0,.37,.045,.247,.016,a);hoop(0,.687,0,.060,.014,brass);
        if(f==='nazar'||f==='eye'){for(const [i,c] of [ivory,a,ink].entries())disk(0,.37,.051+i*.022,.173-i*.052,.025,c,'glass');}
        else if(f==='chip')for(let i=0;i<8;i++){const t=i*tau/8;b(.213*Math.sin(t),.37+.213*Math.cos(t),.056,.057,.062,.014,ivory,'glaze',[0,0,-t]);}
        else if(f==='token')face([[-.09,.51],[0,.41],[.09,.51],[.10,.46],[.028,.36],[.028,.25],[-.027,.25],[-.027,.36],[-.10,.46]],.05,.018,a,'metal');
        else motif(0,.37,.057,.18);}
      else if(s==='clock'){base(.51,.26);rod([0,.045,0],[0,.34,0],.052,a);clock(0,.56,0,.247);hoop(0,.56,0,.249,.023,m);}
      else if(s==='reel'||s==='wheel'){
        const r=s==='wheel'?.37:.29,y=r+.09;hoop(0,y,0,r,.029,m);rays(0,y,.019,r,12,a);
        for(let i=0;i<12;i++){const t=i*tau/12;rod([0,y,0],[r*.60*Math.sin(t),y+r*.60*Math.cos(t),0],.012,m);
          if(s==='wheel')b(r*Math.sin(t),y+r*Math.cos(t)-.042,.031,.078,.067,.09,a,'glass');}
        disk(0,y,0,.07,.091,m);for(const k of [-1,1])rod([k*.20,.03,.097],[0,y,.085],.027,m);
      }else if(s==='ankh'){hoop(0,.63,0,.138,.03,m,false,1.25);rod([0,.05,0],[0,.48,0],.036,m);rod([-.18,.43,0],[.18,.43,0],.038,a);}
      else if(s==='boomerang'){face([[-.47,.19],[-.36,.17],[0,.42],[.42,.21],[.49,.245],[.03,.57],[-.06,.55]],-.035,.068,m);path([[-.38,.209,.04],[0,.486,.04],[.39,.264,.04]],.009,a);}
      else if(s==='doll'){lathe([[0,.025],[.16,.025],[.185,.081],[.139,.35],[.115,.48],[0,.50]],m,'wood');o(0,.641,0,.214,.205,.193,m,'wood');o(0,.728,-.011,.213,.136,.19,ink,'wood');for(const k of [-1,1])o(k*.066,.64,.178,.021,.011,.012,ink);motif(0,.22,.149,.10);}
      else{for(let j=0;j<2;j++){const x=(j-.5)*.40,h=s==='dice'?.30:.47,d=s==='dice'?.28:.103;
        b(x,h/2+.04,j*.03,.31,h,d,m,'glaze');const front=j*.03+d/2+.008;
        if(s==='tiles')b(x,h/2+.04,front,.268,.013,.014,a);
        for(let i=0;i<(j?5:3);i++){const dx=[-.081,.078,0,-.081,.078][i],dy=[-.099,.099,0,.099,-.099][i];disk(x+dx,h/2+.04+dy,front,.025,.011,a);}
        if(s==='dice')for(let k=0;k<j+1;k++)cyl(x-.05+k*.10,h+.043,j*.03,.023,.023,.008,a,8);}}
    }else throw Error('Missing souvenir model '+item.id);
  }
}
