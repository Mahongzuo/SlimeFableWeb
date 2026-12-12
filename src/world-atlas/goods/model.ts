import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Specialty} from '../../../content/atlas-goods';
import {isKeepsake} from '../../../content/atlas-goods';
import {craft,type Surface} from './keepsake-model';

type Point=[number,number,number];
type Finish=Surface;
const finishes:Record<Finish,[number,number]>={food:[.83,0],glaze:[.26,0],china:[.31,.02],metal:[.28,.58],wood:[.82,0],glass:[.15,.07],cloth:[.98,0],stone:[.87,.03]};
const ivory='#f0e5ce',green='#61804a',red='#b64531',gold='#d4a55e',dark='#563a30';
const mixed=(a:string,b:string,n:number)=>'#'+new T.Color(a).lerp(new T.Color(b),n).getHexString();
const rad=Math.PI*2;

/** Bake coloured parts into one draw per surface finish. Coordinates are in serving-dish units. */
export function makeSpecialty(item:Specialty){
  const group=new T.Group();group.name=item.id;
  const bins=new Map<Finish,T.BufferGeometry[]>();
  const seed=Array.from(item.id).reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,7)>>>0;
  let salt=seed;
  const random=()=>((salt=(Math.imul(salt,1664525)+1013904223)>>>0)/4294967296);
  const main='#'+item.base,accent='#'+item.accent,shade=mixed(main,dark,.38);
  const trim=['#53797a','#8d6250','#596c8b','#759279','#956b46'][seed%5];
  function add(g:T.BufferGeometry,pos:Point,scale:Point,c:string,finish:Finish='food',angle:Point=[0,0,0]){
    g.scale(...scale);g.rotateX(angle[0]);g.rotateY(angle[1]);g.rotateZ(angle[2]);g.translate(...pos);
    const b=g.index?g.toNonIndexed():g;if(b!==g)g.dispose();
    b.deleteAttribute('uv');b.deleteAttribute('uv1');
    const p=b.getAttribute('position'),colors:number[]=[],base=new T.Color(c);
    for(let i=0;i<p.count;i++){
      const variation=.95+.055*Math.sin(p.getX(i)*13+p.getZ(i)*10+seed%61)+.015*Math.cos(p.getY(i)*23);
      colors.push(base.r*variation,base.g*variation,base.b*variation);
    }
    b.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const list=bins.get(finish)??[];list.push(b);bins.set(finish,list);
  }
  function ball(p:Point,s:Point,c:string,f:Finish='food',a:Point=[0,0,0],segments=9){add(new T.SphereGeometry(1,segments,5),p,s,c,f,a);}
  function chip(p:Point,s:Point,c:string,a:Point=[0,0,0],f:Finish='food'){add(new T.IcosahedronGeometry(1,0),p,s,c,f,a);}
  function box(p:Point,s:Point,c:string,a:Point=[0,0,0],f:Finish='food'){add(new T.BoxGeometry(1,1,1),p,s,c,f,a);}
  function disc(p:Point,r:number,h:number,c:string,f:Finish='food',z=1,n=16){add(new T.CylinderGeometry(r,r*.98,h,n),p,[1,1,z],c,f);}
  function turned(p:Point,profile:number[][],c:string,f:Finish='china',z=1,n=18){
    add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),p,[1,1,z],c,f);
  }
  function tube(points:Point[],radius:number,c:string,f:Finish='food',steps=10,sides=4){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),steps,radius,sides,false),[0,0,0],[1,1,1],c,f);
  }
  function ring(p:Point,r:number,t:number,c:string,f:Finish='food',z=1){
    const g=new T.TorusGeometry(r,t,5,18);g.rotateX(Math.PI/2);add(g,p,[1,1,z],c,f);
  }
  function poly(outline:number[][],p:Point,h:number,c:string,a=0){
    const path=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
    const g=new T.ExtrudeGeometry(path,{depth:h,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.012,bevelThickness:.012});g.rotateX(-Math.PI/2);
    add(g,p,[1,1,1],c,'food',[0,a,0]);
  }
  function plate(z=.87){
    turned([0,0,0],[[0,.035],[.32,.02],[.4,.045],[.75,.10],[.77,.13],[.74,.145],[.53,.095],[0,.083]],ivory,'china',z);
    ring([0,.141,0],.725,.009,trim,'glaze',z);
  }
  function garnish(y:number,style=item.finish,r=.43,amount=10,dx=0,dz=0){
    for(let i=0;i<amount;i++){
      const a=i*2.4+seed%13,dist=r*Math.sqrt((i+.4)/amount),x=dx+Math.sin(a)*dist,z=dz+Math.cos(a)*dist*.86;
      switch(style){
        case 'plain':case 'waist':case 'lid':return;
        case 'flower':
          for(let k=0;k<4;k++){const b=k*Math.PI/2+a;chip([x+.018*Math.cos(b),y+.014,z+.018*Math.sin(b)],[.023,.008,.014],'#e4af40',[0,-b,0]);}break;
        case 'banana':case 'kiwi':
          disc([x,y+.019,z],.071,.021,style==='kiwi'?'#83a958':'#f1da91','food',.8,10);
          chip([x,y+.032,z],[.017,.006,.013],style==='kiwi'?ivory:'#ac854d');break;
        case 'chili':case 'ginger':case 'onion':
          tube([[x-.04,y+.019,z-.025],[x,y+.03,z],[x+.036,y+.019,z-.011]],.012,style==='chili'?red:style==='ginger'?gold:ivory,'food',3);break;
        case 'fish':case 'sear':
          if(style==='fish')chip([x,y+.033,z],[.085,.038,.061],ivory,[0,a,0]);
          else chip([x,y+.014,z],[.060,.009,.013],shade,[0,.45,0]);break;
        case 'scallion':case 'herbs':case 'greens':case 'leaf':case 'nori':
          chip([x,y+.008,z],[.06,.011,.024],style==='nori'?'#363c32':i%2?green:'#86a966',[0,a,0]);break;
        case 'nuts':case 'beans':case 'grain':case 'sesame':case 'salt':case 'sugar':case 'coconut':case 'sprinkles':case 'chocolate':
          {const tiny=['sesame','sugar','salt','coconut','sprinkles','chocolate'].includes(style),v=tiny?.022:.058;
          chip([x,y+.012,z],[v,v*.48,v*.67],style==='sprinkles'?[red,gold,green,'#c47f9c'][i%4]:style==='beans'?'#815039':style==='chocolate'?dark:style==='nuts'?'#b28a55':ivory,[0,a,0]);}break;
        case 'berry':case 'pearls':case 'okra':case 'sausage':case 'blocks':case 'roots':case 'shoots':case 'peppers':case 'tomato':
          if(style==='blocks'||style==='roots'||style==='peppers')box([x,y+.028,z],[.095,.065,.075],i%3?accent:gold,[0,a,0]);
          else ball([x,y+.014,z],[.069,.036,.058],style==='pearls'?ivory:style==='berry'?'#7b4160':style==='tomato'?red:accent);break;
        default:chip([x,y+.012,z],[.035,.015,.019],i%3?accent:shade,[0,a,0]);
      }
    }
  }
  function citrus(x:number,y:number,z:number,c='#91a355'){
    const wedge=[[0,0],[.14,-.07],[.18,.025],[.14,.085]];
    poly(wedge,[x,y,z],.044,c);poly(wedge.map(([a,b])=>[a*.85,b*.85]),[x+.006,y+.047,z],.008,'#e5d995');
  }
  function dish(r=.59,y=.37,col=ivory,f:Finish='china'){
    turned([0,0,0],[[0,.018],[r*.42,.018],[r*.48,.07],[r*.74,y*.46],[r,y-.025],[r,y],[r*.94,y+.009],[r*.88,y*.75],[r*.52,.088],[0,.082]],col,f);
    ring([0,y+.002,0],r*.975,.012,f==='metal'?'#b5a894':trim,f);
  }
  function spiral(x:number,y:number,z:number,r:number,c:string,turns=2.7,thick=.025){
    const pts:Point[]=[];for(let i=0;i<28;i++){const a=i/27*rad*turns,r1=r*(1-i/31);pts.push([x+Math.cos(a)*r1,y+i*.0016,z+Math.sin(a)*r1*.85]);}tube(pts,thick,c,'food',34);
  }
  function shrimp(x:number,y:number,z:number,angle:number,size=.16){
    const pts:Point[]=[];for(let i=0;i<7;i++){const a=i/6*4.4+angle;pts.push([x+Math.cos(a)*size,y+.02*Math.sin(i/6*Math.PI),z+Math.sin(a)*size*.75]);}
    tube(pts,size*.31,'#e59a78','glaze',8,5);
    const tip=pts[6];chip(tip,[size*.48,.018,size*.39],'#bf6a4c',[0,angle,0]);
  }
  function shell(x:number,y:number,z:number,a:number,s=.27){
    ball([x,y,z],[s,.052,s*.68],'#526a63','glaze',[0,a,0]);ball([x,y+.048,z],[s*.87,.026,s*.55],'#c8c5ae','china',[0,a,0]);ball([x,y+.075,z],[s*.58,.035,s*.32],accent,'glaze',[0,a+.2,0]);
  }
  function egg(x:number,y:number,z:number){ball([x,y,z],[.21,.025,.16],ivory);ball([x+.02,y+.025,z],[.072,.038,.07],'#dfa537','glaze');}
  const shape=item.shape,id=item.id;
  if(isKeepsake(item.id)){craft(item,add);}
  else if(shape==='hotpot'||shape==='pan'||shape==='fondue'||shape==='tagine'){
    const h=shape==='pan'?.19:.35,r=.61;
    dish(r,h,shape==='tagine'?'#ae6847':shape==='fondue'?'#963e30':'#605b55',shape==='tagine'||shape==='fondue'?'china':'metal');
    disc([0,h-.055,0],r*.935,.018,main,'glaze');
    for(const k of [-1,1])tube([[k*.53,h-.075,-.15],[k*.79,h-.058,-.12],[k*.80,h-.055,.105],[k*.53,h-.074,.15]],.036,'#766959','metal',7);
    if(shape==='hotpot'){
      for(const axis of [0,1])for(const k of [-1,1])box(axis?[0,h-.006,k*.19]:[k*.19,h-.006,0],axis?[1.07,.085,.023]:[.023,.08,1.07],'#9a806c',[0,0,0],'metal');
      for(let i=0;i<9;i++){const x=(i%3-1)*.32,z=(Math.floor(i/3)-1)*.31;tube([[x-.08,h-.027,z-.035],[x,h+.01,z],[x+.073,h-.012,z+.048]],.026,i%2?'#b12d21':'#832d24','glaze',4);chip([x+.035,h-.025,z-.085],[.025,.021,.023],dark);}
    }else if(shape==='tagine'){
      turned([.60,.075,-.17],[[0,0],[.41,0],[.42,.04],[.34,.11],[.095,.49],[.087,.57],[.065,.59],[0,.60]],'#b47a4f','china',1,18);garnish(h-.02,'roots',.34,9);
    }else if(shape==='fondue'){
      tube([[-.25,h,.04],[.04,h+.12,.09],[.58,h+.32,.13]],.019,'#827c75','metal',3);
      box([.09,h+.17,.10],[.15,.11,.13],'#d0a169',[.1,.2,0]);garnish(h-.04,'herbs',.4,5);
    }else{shell(-.22,h,.06,.2,.17);shrimp(.22,h,.02,.3,.1);garnish(h-.027,'peppers',.45,10);}
  }else if(['bowl','stew','porridge','noodles','breadbowl'].includes(shape)){
    const bread=shape==='breadbowl',h=bread?.39:.34,r=.57;
    const tray=id==='local-zaru-soba',flat=['local-beef-chow-fun','local-pad-thai'].includes(id);
    if(tray){
      box([0,.056,0],[1.20,.08,.89],dark,[0,0,0],'wood');
      for(let i=0;i<15;i++)box([-.55+i*.078,.108,0],[.058,.031,.83],gold,[0,0,0],'wood');
    }else if(flat)plate();else{
      dish(r,h,bread?main:ivory,bread?'food':'china');
      disc([0,h-.059,0],r*.927,.024,bread?accent:shape==='noodles'?mixed(main,shade,.5):main,'glaze');
    }
    const y=tray?.147:flat?.13:h-.042;
    if(shape==='noodles'){
      for(let j=0;j<4;j++)spiral(Math.sin(j*2)*.085,y+.012*j,Math.cos(j*2)*.085,.39-j*.04,main,2.1,flat?.033:j%2?.019:.025);
      garnish(y+.086,item.finish,.32,11);
      if(item.finish==='egg')egg(.08,y+.098,-.03);
      if(item.finish==='lime'){citrus(.28,y+.03,.15);shrimp(-.16,y+.10,.06,.5,.092);}
      if(id==='local-beef-chow-fun')for(let i=0;i<4;i++)ball([-.22+i*.13,y+.089,Math.sin(i*2)*.14],[.098,.027,.068],'#91644a','glaze',[0,i,0]);
      if(id==='local-chongqing-xiaomian')garnish(y+.095,'greens',.20,7);
    }else if(id==='local-beijing-douzhi'){
      plate(1);ring([.55,.17,.34],.12,.045,'#ba8746','food',.88);
    }else if(id==='local-jinan-tianmo'){
      garnish(y+.008,'nuts',.39,9);garnish(y+.014,'greens',.34,8);
      for(let i=0;i<3;i++)tube([[-.27+i*.08,y+.02,.08],[-.11+i*.07,y+.015,.20],[.04+i*.085,y+.019,.135]],.010,'#b29a72','glaze',4);
    }else{garnish(y+.009,item.finish,.39,11);if(item.finish==='shrimp')shrimp(.08,y+.035,.03,1);if(item.finish==='shell')shell(.1,y+.04,-.03,.6,.18);if(item.finish==='lime')citrus(.17,y+.02,.09);if(item.finish==='cream')spiral(0,y+.006,0,.29,ivory,1.4,.013);}
  }else if(['glass','cup','goblet'].includes(shape)){
    const glass=shape!=='cup',waist=item.finish==='waist',h=glass?.73:.44,r=glass?.30:.34,foot=shape==='goblet'?.20:0;
    if(!glass||waist)plate(.8);
    if(foot){disc([0,.035,0],.25,.04,'#bdbaa7','glaze');disc([0,.14,0],.042,.22,'#cec6b2','glaze');}
    const outer=glass?mixed(main,'#f8edd6',.27):id.includes('chai')?'#b07450':ivory;
    turned([0,.08+foot,0],[[0,0],[r*.64,0],[r*.73,.06],[r*(waist?.68:.89),h*.5],[r,h],[r*.93,h+.006],[r*.87,h-.075],[0,h-.11]],outer,glass?'glass':'china');
    const y=.08+foot+h-.045;disc([0,y,0],r*.94,.012,main,'glaze');
    if(!glass&&!id.includes('cardamom'))tube([[r*.89,y-.025,0],[r*1.55,y-.01,0],[r*1.57,y-.18,0],[r*.82,y-.22,0]],.036,outer,'china',8);
    if(item.finish==='foam')spiral(0,y+.01,0,r*.76,ivory,2,.015);
    else if(item.finish==='cream'){ball([0,y+.055,0],[.20,.082,.19],ivory);ball([.035,y+.16,0],[.063,.055,.06],red,'glaze');}
    else if(item.finish==='shrimp'){for(let i=0;i<4;i++){const a=i*rad/4;shrimp(r*.86*Math.cos(a),y+.055,r*.86*Math.sin(a),a,.106);}}
    else if(item.finish==='ice'){for(let i=0;i<3;i++)box([Math.cos(i*2)*.12,y+.015,Math.sin(i*2)*.12],[.1,.06,.09],'#e5c9a0',[.12,i*.4,0],'glaze');}
    else if(item.finish==='lime')citrus(r*.58,y+.035,-.04);else garnish(y+.012,item.finish,r*.64,5);
  }else if(shape==='duck'){
    plate();const small=id.includes('squab'),c=main;
    ball([-.08,.286,0],[.405,.20,.25],c,'glaze',[0,.14,-.08],14);
    for(const k of [-1,1]){
      ball([-.14,.25,k*.202],[.213,.065,.097],shade,'glaze',[0,k*.29,-.11]);
      ball([.205,.23,k*.17],[.166,.093,.102],c,'glaze',[0,-k*.42,-.07]);
      tube([[.265,.215,k*.20],[.405,.165,k*.25],[.46,.161,k*.265]],.032,small?shade:'#dcb98c','food',4);
    }
    if(!small){for(let j=0;j<5;j++){const x=-.30+j*.112;ball([x,.173,.345],[.106,.049,.068],accent,'food',[.1,-.4,0]);tube([[x-.082,.187,.36],[x,.217,.35],[x+.066,.19,.31]],.017,main,'glaze',4);}garnish(.138,'scallion',.12,8,.42,-.17);}
  }else if(['pie','tarts','pudding','cake','wedge'].includes(shape)){
    plate();const tart=shape==='tarts',n=tart?3:1;
    for(let i=0;i<n;i++){
      const x=tart?Math.cos(i*2.1)*.27:0,z=tart?Math.sin(i*2.1)*.215:0,r=tart?.225:.51;
      if(shape==='cake'||shape==='wedge'){
        const outline=[[-.48,-.30],[.40,-.28],[.43,.27],[.28,.36]];
        const heights=shape==='wedge'?[.066,.026]:[.073,.122,.045,.115];
        let y=.11;for(const [j,height] of heights.entries()){poly(outline,[0,y,0],height,j===0?shade:j%2?main:accent);y+=height+.014;}
        if(item.finish==='lime'||item.finish==='kiwi')citrus(.17,y+.01,.01);
        else if(item.finish==='salami')for(let j=0;j<3;j++)disc([j*.13-.15,y+.012,j*.07-.1],.073,.017,accent,'glaze',1,9);
        else garnish(y+.015,item.finish,.17,9,.23,-.05);
      }else{
        const h=shape==='pudding'?.18:tart?.125:.21;
        turned([x,.105,z],[[0,0],[r*.83,0],[r,h],[r*.93,h+.012],[r*.85,h*.65],[0,h*.5]],shape==='pudding'?'#bc8d67':main,shape==='pudding'?'china':'food',1,tart?12:18);
        disc([x,.108+h-.025,z],r*.92,.018,accent,'glaze');const y=.105+h;
        if(item.finish==='lattice'){for(let j=-2;j<=2;j++){const d=j*r*.29,len=2*Math.sqrt(r*r*.78-d*d);box([x+d,y,z],[.039,.031,len],main);box([x,y+.019,z+d],[len,.032,.039],main);}}
        else if(['lid','cheese'].includes(item.finish)){ball([x,y-.005,z],[r*.93,.048,r*.93],main);garnish(y+.043,'sear',r*.4,4,x,z);}
        else garnish(y-.006,item.finish,r*.68,6,x,z);
      }
    }
  }else{
    plate();solid();
  }
  function solid(){
    const positions:Point[]=[[-.27,.15,.08],[.12,.15,.22],[.23,.15,-.15],[-.15,.15,-.23]];
    if(shape==='skewer'){
      const corn=item.finish==='corn',dog=item.finish==='mustard';
      tube([[-.57,.17,.05],[.66,.18,-.06]],.021,'#aa8655','wood',2);
      if(corn||dog){ball([-.02,.24,0],[.44,.135,.14],main);if(corn){for(let i=0;i<8;i++)for(let j=0;j<4;j++)chip([-.30+i*.083,.26+.095*Math.sin(j*.8),.119*Math.cos(j*.8)],[.044,.031,.039],j%2?gold:main);}else tube([[-.3,.34,0],[-.13,.37,.035],[.04,.38,-.035],[.22,.34,.035]],.018,'#d7a532','glaze',8);}
      else for(let i=0;i<5;i++){const p:Point=[-.39+i*.175,.225,.04-i*.014];if(item.finish==='glaze')ball(p,[.103,.103,.104],main,'glaze');else box(p,[.143,.132,.139],i%2?shade:main,[.13,i*.26,.06]);}
    }else if(['dumplings','buns','fried','fruit','cluster'].includes(shape)){
      const steam=shape==='dumplings',count=shape==='cluster'?8:shape==='fruit'?5:4;
      if(steam){turned([0,.09,0],[[.47,0],[.59,.01],[.59,.18],[.55,.18],[.54,.05],[.47,.04]],'#b99158','wood');}
      for(let i=0;i<count;i++){
        const p=positions[i%4],x=p[0]*(i>3?.67:1)+(i>3?.045:0),z=p[2]*(i>3?.72:1),y=(i>3?.35:.20)+(steam?.048:0),r=count>4?.142:.172;
        ball([x,y,z],[r*(shape==='fruit'?1.1:1),r*.86,r*.9],main,item.finish==='glaze'?'glaze':'food',[0,i*.7,0]);
        if(steam||item.finish==='pleat'){for(let j=0;j<7;j++){const a=j*rad/7;tube([[x+Math.cos(a)*r*.88,y+.045,z+Math.sin(a)*r*.83],[x+Math.cos(a+.19)*r*.56,y+.11,z+Math.sin(a+.19)*r*.48],[x+.012,y+.134,z]],.009,mixed(main,accent,.47),'food',3);}}
        else if(item.finish==='point')add(new T.ConeGeometry(r*.76,.18,8),[x,y+.147,z],[1,1,1],main);
        else if(item.finish==='split'){ball([x,y+.116,z],[.066,.02,.028],accent);}
        else garnish(y+r*.78,item.finish,r*.58,4,x,z);
      }
    }else if(['slices','shrimp','shells','sushi'].includes(shape)){
      const n=shape==='shells'?3:5;
      for(let i=0;i<n;i++){const x=-.37+i*(.74/(n-1)),z=Math.sin(i*1.3)*.12;
        if(shape==='shells')shell(x,.166,z,i*1.8,.215);
        else if(shape==='shrimp')shrimp(x,.16,z,i*.8,.126);
        else if(shape==='sushi'&&id.includes('nigiri')){ball([x,.167,z],[.105,.074,.15],ivory);ball([x,.236,z],[.113,.029,.164],main,'glaze');box([x,.264,z],[.014,.009,.115],accent,[0,.35,0]);}
        else if(shape==='sushi'){disc([x,.184,z],.105,.144,ivory);disc([x,.259,z],.068,.009,'#495342');disc([x,.27,z],.049,.012,accent);}
        else{ball([x,.173+i*.014,z],[.123,.046,.255],main,'glaze',[0,-.37,.13]);tube([[x-.046,.208+i*.014,z-.15],[x,.218+i*.014,z],[x+.044,.208+i*.014,z+.15]],.012,accent,'food',4);}
      }
    }else if(['blocks','rolls','leaves','turnovers','folds'].includes(shape)){
      for(let i=0;i<3;i++){const x=(i-1)*.27,z=(i%2-.5)*.20,y=.117;
        if(shape==='blocks'){box([x,y+.075,z],[.23,.15,.25],main,[0,.09*i,0]);if(item.finish==='layers')box([x,y+.055,z],[.234,.032,.253],accent,[0,.09*i,0]);if(item.finish==='pips'){for(let j=0;j<=i;j++)disc([x-.055+j*.052,y+.155,z-.033+j*.035],.017,.008,ivory);}else garnish(y+.155,item.finish,.085,4,x,z);}
        else if(shape==='rolls'){ball([x,y+.078,z],[.113,.084,.178],main);ball([x,y+.078,z+.145],[.083,.062,.021],ivory);
          const pts:Point[]=[];for(let j=0;j<16;j++){const a=j*.67,r=.058*(1-j/18);pts.push([x+Math.cos(a)*r,y+.078+Math.sin(a)*r*.78,z+.168]);}tube(pts,.009,accent,'food',17);}
        else if(id==='local-fortune-cookies'){
          const g=new T.SphereGeometry(1,12,6,0,Math.PI);add(g,[x,y+.015,z],[.136,.112,.127],main,'food',[0,.4*i,0]);
          tube([[x-.12,y+.03,z],[x-.075,y+.067,z+.086],[x,y+.121,z+.062],[x+.074,y+.063,z+.081],[x+.12,y+.03,z]],.015,accent,'food',7);
          box([x+.106,y+.024,z+.057],[.078,.009,.029],ivory,[0,-.44,0]);
        }
        else if(shape==='leaves'){chip([x,y+.026,z],[.18,.02,.23],green,[0,i,0]);ball([x,y+.089,z],[.123,.082,.145],main);tube([[x-.08,y+.10,z],[x,y+.168,z],[x+.08,y+.1,z]],.012,accent,'food',4);}
        else{poly([[-.132,-.16],[.131,-.10],[.093,.17]], [x,y,z],shape==='turnovers'?.104:.045,main,i*.25);if(shape==='folds')poly([[-.119,-.138],[.122,-.09],[.087,.157]],[x+.003,y+.061,z],.024,accent,i*.25);else garnish(y+.123,item.finish,.065,3,x,z);}
      }
    }else if(['pancakes','cookies','waffles','rings','pretzel','coils','twists','crescent'].includes(shape)){
      if(shape==='rings'){for(let i=0;i<2;i++)ring([-.19+i*.35,.196+i*.039,0],.168,.076,main);garnish(.28,item.finish,.25,9);}
      else if(shape==='pretzel'){tube([[-.27,.15,-.26],[.24,.18,.22],[.45,.16,.01],[.24,.15,-.31],[0,.16,-.37],[-.33,.16,-.28],[-.45,.16,.02],[-.27,.18,.26],[.27,.24,-.24]],.073,main,'glaze',36,6);garnish(.23,'salt',.32,10);}
      else if(shape==='twists'){for(let k=0;k<2;k++)for(let j=0;j<2;j++){const pts:Point[]=[];for(let i=0;i<=14;i++){const a=i*.95+j*Math.PI;pts.push([-.43+i*.061,.182+Math.sin(a)*.037,(k-.5)*.28+Math.cos(a)*.047]);}tube(pts,.041, j?main:mixed(main,accent,.33),'food',18);}}
      else if(shape==='crescent'){for(let i=-3;i<=3;i++){const a=i*.36,s=.92-Math.abs(i)*.17;ball([Math.sin(a)*.45,.155+s*.09,(1-Math.cos(a))*.44-.10],[.14*s,.16*s,.23*s],i%2?main:mixed(main,accent,.3),'food',[0,-a,0]);}}
      else if(shape==='coils'){for(let i=0;i<2;i++)spiral(-.22+i*.44,.162,0,.218,main,2.8,.051);}
      else if(shape==='pancakes'){for(let i=0;i<4;i++)disc([i*.008,.14+i*.051,0],.384-i*.012,.053,i%2?main:mixed(main,accent,.2));if(item.finish==='butter')box([.05,.335,-.04],[.13,.039,.12],'#f2cf79');else garnish(.327,item.finish,.23,10);}
      else for(let i=0;i<3;i++){const x=positions[i][0],z=positions[i][2];if(shape==='waffles'){
        poly([[-.16,-.08],[-.17,-.15],[-.08,-.20],[0,-.14],[.08,-.2],[.16,-.15],[.16,-.065],[0,.19]],[x,.12,z],.053,main);
        for(let j=-1;j<=1;j++){box([x+j*.053,.189,z-.035],[.013,.014,.13],shade);box([x,.196,z+j*.05-.04],[.13,.012,.011],shade);}}
        else {disc([x,.15,z],.17,.078,main,'food',.85);if(item.finish==='halves')poly([[-.155,0],[.155,0],[.12,.083],[0,.131],[-.12,.08]],[x,.195,z],.009,accent);else if(item.finish==='layers')disc([x,.20,z],.158,.026,accent);garnish(.195,item.finish,.12,6,x,z);}}
    }else if(['hotdog','sandwich','tacos','wrap','boat','loaf'].includes(shape)){
      if(shape==='hotdog'||shape==='boat'){for(const k of [-1,1])ball([0,.23,k*.125],[.49,.142,.108],main);ball([0,.265,0],[.48,.094,.082],shape==='hotdog'?'#a35d43':accent,'glaze');garnish(.35,item.finish,.27,8);}
      else if(shape==='tacos'||shape==='wrap'){for(let i=0;i<2;i++){const z=(i-.5)*.32;ball([0,.218,z],[.40,.109,.127],main);ball([.33,.225,z],[.064,.083,.094],accent);for(const k of [-1,1])ball([0,.277,z+k*.085],[.36,.086,.034],main,'food',[k*.28,0,0]);garnish(.30,'herbs',.14,5,0,z);}}
      else if(shape==='sandwich'){for(let i=0;i<5;i++){const c=[main,accent,ivory,shade,main][i];box([i*.006,.152+i*.049,0],[.79-i*.004,.057,.375],c,[0,i*.015,0]);}garnish(.379,item.finish,.22,6);}
      else{ball([0,.235,0],[.51,.155,.217],main);for(let i=-2;i<=2;i++)tube([[i*.144-.039,.351,-.083],[i*.144,.386,-.002],[i*.144+.047,.352,.07]],.012,accent,'food',4);if(item.finish==='cream'||item.finish==='tomato')garnish(.391,item.finish==='cream'?'pearls':'tomato',.22,8);}
    }else if(shape==='fish'){
      ball([-.06,.215,0],[.359,.114,.161],main);
      if(item.finish!=='fries'){
        poly([[0,0],[.19,-.129],[.18,.13]],[.25,.161,0],.061,main);chip([-.30,.264,.086],[.024,.018,.016],dark);
        for(let i=0;i<3;i++)tube([[-.16+i*.09,.305,-.065],[-.11+i*.09,.327,0],[-.16+i*.09,.309,.061]],.011,shade,'food',4);
      }else{garnish(.306,'grain',.17,9);citrus(.25,.124,-.19);}
      if(item.finish==='fries'){for(let i=0;i<7;i++)box([-.15+i*.063,.14+random()*.024,.284],[.046,.043,.209],gold,[0,(random()-.5)*.6,0]);}else garnish(.317,'sear',.22,7);
    }else if(shape==='rice'||shape==='salad'){
      ball([0,.18,0],[.40,.18,.338],main);garnish(.335,shape==='salad'?'greens':'grain',.225,15);
      if(item.finish==='egg')egg(.08,.368,-.02);
      else if(item.finish==='mango'){for(let i=0;i<5;i++)ball([-.29+i*.129,.16,.30],[.117,.035,.105],accent);}
      else if(item.finish==='chicken'){ball([.11,.351,0],[.168,.087,.127],accent);tube([[.18,.36,.023],[.32,.391,.103]],.029,ivory);}
      else if(item.finish==='feta'){for(const p of positions)box([p[0],.233,p[2]],[.106,.09,.104],ivory,[0,p[0],0]);}
      else garnish(.354,item.finish,.25,9);
    }else if(shape==='cone'){
      add(new T.ConeGeometry(.195,.48,12),[0,.351,0],[1,1,1],main,'food',[Math.PI,0,0]);ball([0,.601,0],[.219,.177,.211],accent);ball([-.065,.792,.012],[.16,.14,.157],item.finish==='berry'?'#cc9290':'#dfbd85');garnish(.918,item.finish,.09,5,-.065);
    }else throw new Error('Missing specialty silhouette: '+shape);
  }
  let triangles=0;
  for(const [finish,parts] of bins){
    const geometry=mergeGeometries(parts)!;for(const p of parts)p.dispose();
    const [roughness,metalness]=finishes[finish];
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness});
    const mesh=new T.Mesh(geometry,mat);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);triangles+=geometry.getAttribute('position').count/3;
  }
  group.userData.triangles=triangles;group.userData.walkThrough=true;
  return group;
}
export function disposeSpecialty(group:T.Group){
  group.traverse(obj=>{if(obj instanceof T.Mesh){obj.geometry.dispose();obj.material.dispose();}});group.removeFromParent();
}
