import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {activity,seed,type Worker} from '../../content/workshops';

export function makeDevice(p:Worker,index:number,setting?:'street'|'field'){
  const root=new T.Group(),moving=new T.Group(),signal=new T.Group(),body=new T.Group();
  root.add(body,moving,signal);root.userData.walkThrough=true;
  const piles=new Map<T.Group,T.BufferGeometry[]>(),wood=0x986b49,brass=0xd0aa60,paper=0xe8dfbb,iron=0x465761,teal=0x51878a,red=0xab554b;
  const tint=new T.Color().setHSL((seed(p.id)%1000)/1000,.38,.47).getHex();
  const put=(g:T.BufferGeometry,pos:number[],color:number,holder=body,angles=[0,0,0])=>{
    g.rotateX(angles[0]);g.rotateY(angles[1]);g.rotateZ(angles[2]);g.translate(pos[0],pos[1],pos[2]);
    const geom=g.index?g.toNonIndexed():g;if(geom!==g)g.dispose();geom.deleteAttribute('uv');
    const rgb=new T.Color(color),v=geom.getAttribute('position'),colors=new Float32Array(v.count*3);
    for(let i=0;i<v.count;i++){const k=.97+.035*Math.sin(v.getX(i)*9+v.getY(i)*3);colors.set([rgb.r*k,rgb.g*k,rgb.b*k],i*3);}
    geom.setAttribute('color',new T.BufferAttribute(colors,3));const bin=piles.get(holder)??[];bin.push(geom);piles.set(holder,bin);
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c=wood,holder=body,ang=[0,0,0])=>put(new T.BoxGeometry(w,h,d),[x,y,z],c,holder,ang);
  const ball=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,holder=body)=>{const g=new T.SphereGeometry(1,12,7);g.scale(w,h,d);put(g,[x,y,z],c,holder);};
  const cyl=(x:number,y:number,z:number,r:number,b:number,h:number,c:number,holder=body,n=12,ang=[0,0,0])=>put(new T.CylinderGeometry(r,b,h,n),[x,y,z],c,holder,ang);
  const wheel=(x:number,y:number,z:number,r:number,c:number,holder=body)=>{
    put(new T.TorusGeometry(r,.032,5,20),[x,y,z],c,holder);
    for(let i=0;i<4;i++)box(x,y,z,.022,2*r,.023,c,holder,[0,0,i*Math.PI/4]);};
  const pivot=(x:number,y:number,z:number)=>moving.position.set(x,y,z);
  if(setting&&index===0){
    if(setting==='street'){
      for(const x of [-1.28,1.28]){cyl(x,1.1,-.68,.047,.06,2.2,wood);ball(x,2.37,-.68,.077,.09,.077,brass);}
      for(let j=0;j<7;j++){const col=j%2?paper:tint;box((j-3)*.36,2.28,-.18,.358,.045,1.20,col,body,[-.13,0,0]);box((j-3)*.36,2.14,.40,.355,.14,.035,col);}
      box(0,2.18,-.69,2.65,.09,.08,wood);
    }else{
      for(const x of [-1.18,-.53])box(x,.23,-.62,.075,.46,.48,wood);
      for(let j=0;j<4;j++)box(-.855,.1+j*.093,-.84,.72,.08,.046,wood);
      box(-.855,.48,-.62,.77,.042,.49,teal);
      for(let j=0;j<3;j++)cyl(-1+j*.13,.55,-.62,.049,.054,.105,brass);
    }
  }
  const a=activity(p),form=a.form;
  // The two or three implements at a site have different jobs: a specimen,
  // an adjustable instrument and (on the islands) a separate recording stand.
  const piece=index===3||index===2&&!['garden','aquarium','lamps'].includes(p.work)?'record':form;
  const height=.83;
  if(piece!=='frame'||p.work!=='garden'){
    for(const x of [-.58,.58])for(const z of [-.29,.29])box(x,.39,z,.10,.78,.10,wood);
    box(0,.785,0,1.44,.09,.79,wood);box(0,.51,-.29,1.16,.09,.07,iron);
  }
  let movement:'spin'|'turn'|'slide'|'raise'|'tilt'='slide';
  const sample=index===0;
  if(piece==='model'){
    for(let j=0;j<4;j++)for(const z of [-.21,.21])cyl((j-1.5)*.25,1.09,z,.036,.042,.49,red);
    box(0,1.27,0,.92,.082,.51,teal);pivot(0,1.34,0);
    cyl(0,.085,0,.14,.61,.20,tint,moving,4,[0,Math.PI/4,0]);box(0,.208,0,.53,.042,.08,brass,moving);
    movement=sample?'raise':'slide';
  }else if(piece==='bridge'){
    for(const x of [-.5,.5]){box(x,1.005,0,.28,.35,.42,iron);box(x,1.21,0,.30,.065,.52,paper);}
    pivot(0,1.2,0);box(0,0,0,.74,.071,.44,wood,moving);for(const z of [-.21,.21]){box(0,.153,z,.74,.028,.025,teal,moving);for(const x of [-.29,0,.29])box(x,.08,z,.025,.15,.024,teal,moving);}
    box(0,1.33,0,.16,.09,.13,red,signal);for(const x of [-.06,.06])for(const z of [-.067,.067])cyl(x,1.278,z,.029,.029,.024,iron,signal,9,[Math.PI/2,0,0]);movement=sample?'raise':'slide';
  }else if(piece==='mechanism'||piece==='reel'){
    pivot(0,1.24,.095);const r=piece==='reel'?.30:.246;wheel(0,0,0,r,brass,moving);
    if(p.work==='clock'){cyl(0,1.24,.063,.285,.285,.043,paper,body,24,[Math.PI/2,0,0]);box(0,.108,.033,.019,.216,.015,red,moving);}
    else {wheel(-.38,1.085,.07,.15,iron);box(0,1.01,-.02,.66,.25,.23,tint);}
    if(p.work==='doll'){cyl(.41,1.22,.02,.072,.115,.24,red,signal);ball(.41,1.393,.02,.094,.101,.091,paper,signal);box(.41,1.26,.115,.168,.028,.09,brass,signal);}
    movement='spin';
  }else if(piece==='camera'){
    for(const x of [-.24,.24])box(x,1.01,0,.04,.37,.052,wood,body,[0,0,x*.6]);box(0,1.25,0,.44,.32,.26,tint);
    for(let j=0;j<4;j++)box(0,1.25,.13+j*.046,.28-j*.019,.245-j*.015,.028,iron);
    pivot(0,1.25,.31);cyl(0,0,0,.112,.125,.09,brass,moving,16,[Math.PI/2,0,0]);cyl(0,0,.054,.084,.084,.012,teal,moving,16,[Math.PI/2,0,0]);
    if(!sample)box(-.43,1.12,-.19,.33,.35,.027,paper);movement='turn';
  }else if(piece==='stone'){
    pivot(0,1.025,0);ball(0,0,0,.37,.19,.22,0x9b8c74,moving);
    if(p.work==='fossil'){
      // Lay the shell along the curved front face so grazing light catches the whorls.
      const trace:T.Vector3[]=[];
      for(let j=0;j<=44;j++){
        const theta=j*.28,r=.013+.0048*j,x=r*Math.cos(theta),y=.02+.61*r*Math.sin(theta);
        const z=.22*Math.sqrt(1-(x/.37)**2-(y/.19)**2);
        trace.push(new T.Vector3(x,y,z+.003));
      }
      put(new T.TubeGeometry(new T.CatmullRomCurve3(trace),44,.012,5,false),[0,0,0],0xd3ad78,moving);
    }else if(p.work==='rubbing'){const pts:T.Vector3[]=[];for(let j=0;j<26;j++){const t=j*.39,r=.016+j*.005;pts.push(new T.Vector3(Math.sin(t)*r,.17,Math.cos(t)*r));}
      put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),28,.012,5,false),[0,0,0],brass,moving);}
    else for(let j=0;j<5;j++)ball((j-2)*.077,.175,.02*Math.sin(j),.057,.018,.029,tint,moving);
    movement='turn';
  }else if(piece==='tank'){
    const y=1.04;box(0,.89,0,.91,.10,.55,teal);for(const x of [-.41,.41])for(const z of [-.225,.225])box(x,1.17,z,.036,.50,.036,brass);
    for(const z of [-.23,.23])box(0,1.43,z,.86,.036,.033,brass);
    for(let i=0;i<7;i++)box(-.43,1.0+i*.054,.246,i%2?.055:.085,.011,.018,paper);
    pivot(0,1.35,0);box(0,0,-.16,.67,.26,.03,tint,moving);ball(.05,y+.04,.04,.11,.084,.080,0xe4a68b,signal);
    for(let j=0;j<5;j++)ball(.10+j*.026,y-.015,.055+j*.012,.021,.039,.018,red,signal);movement=sample?'raise':'slide';
  }else if(piece==='lamp'){
    pivot(0,1.18,0);cyl(0,.07,0,.116,.15,.24,brass,moving,10,[Math.PI/2,0,0]);cyl(0,.07,.134,.109,.109,.022,paper,moving,10,[Math.PI/2,0,0]);box(0,1,0,.075,.31,.075,iron);
    for(let j=0;j<4;j++)box((j-1.5)*.19,.868,.24,.14,.031,.056,j===index?brass:tint,p.work==='lamps'?body:signal);
    if(p.work==='lamps'){
      box(0,.849,.02,1.15,.034,.27,teal);ball(0,.898,.02,.11,.040,.054,wood,signal);
      box(0,.954,.02,.012,.11,.012,brass,signal);box(.032,.969,.02,.056,.064,.008,paper,signal);
    }
    if(p.work==='lamps'){cyl(-.40,1.15,-.22,.055,.12,.60,ivory());ball(-.40,1.5,-.22,.083,.09,.083,red);};movement='turn';
  }else if(piece==='frame'){
    const big=p.work==='garden',w=big?1.58:.93,y=big?1.3:1.22,h=big?1.95:.69;
    const frame=big?moving:body,base=big?0:y;
    for(const k of [-1,1]){box(k*w/2,base,0,.082,h,.093,tint,frame);box(0,base+k*h/2,0,w+.082,.08,.09,tint,frame);}
    pivot(0,y,0);if(big){box(0,0,.019,.068,h-.08,.052,brass,moving);box(0,0,.018,w-.09,.064,.05,wood,moving);}
    else for(let j=0;j<4;j++)box((j-1.5)*.188,0,.02,.15,.51,.021,j%2?tint:brass,moving,[0,0,(j%2-.5)*.16]);
    movement=big?'slide':'tilt';
  }else if(piece==='loom'){
    for(const k of [-1,1])box(k*.44,1.17,0,.081,.70,.09,wood);box(0,1.49,0,.94,.075,.09,wood);
    for(let j=-5;j<=5;j++)box(j*.069,1.20,0,.012,.51,.018,paper);
    pivot(0,1.09,.045);for(let j=0;j<5;j++)box(0,j*.044,0,.75,.036,.025,j%2?tint:brass,moving);movement=sample?'slide':'raise';
  }else{
    box(0,.874,0,.87,.058,.53,paper);pivot(0,.925,0);box(0,0,0,.61,.057,.37,tint,moving);
    for(let j=-2;j<=2;j++)box(j*.10,.038,0,.050,.022,.23,j%2?brass:paper,moving,[0,j*.15,0]);
    if(piece==='press'){for(const x of [-.41,.41])box(x,1.11,0,.065,.52,.10,iron);box(0,1.38,0,.91,.064,.093,iron);}
    movement=piece==='record'?'tilt':sample?'raise':'slide';
  }
  if(['print','press','loom','stone','frame'].includes(form)&&p.work!=='garden'){
    // The finished proof remains on the bench and can be inspected after returning.
    box(-.48,.851,.19,.32,.016,.26,paper,signal);
    for(let j=0;j<4;j++)box(-.58+j*.061,.864,.19,.037,.008,.15-j*.018,tint,signal);
  }
  function ivory(){return 0xdfd9ba;}
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.13});
  for(const [holder,gs] of piles){const mesh=new T.Mesh(mergeGeometries(gs)!,material);gs.forEach(g=>g.dispose());mesh.castShadow=mesh.receiveShadow=true;holder.add(mesh);}
  const origin=moving.position.clone();
  function set(v:number,done=false){
    moving.position.copy(origin);moving.rotation.set(0,0,0);
    if(movement==='slide')moving.position.x+=(v-.5)*.58;
    if(movement==='raise')moving.position.y+=v*.32;
    if(movement==='turn')moving.rotation.y=(v-.5)*2.4;
    if(movement==='tilt')moving.rotation.z=(v-.5)*.85;
    if(movement==='spin')moving.rotation.z=v*2*Math.PI;
    if(p.work==='doll'){signal.position.x=.22*v-.12;signal.rotation.z=done?-.19:Math.sin(v*Math.PI*4)*.05;}
    else if(p.work==='bridge'||p.work==='lamps'){signal.position.x=(v-.5)*1.03;}
    else if(['print','press','loom','stone','frame'].includes(form))signal.visible=done||v>.65;
    else signal.position.x=(done?.8:v-.5)*.32;
  }
  set(.1);return {root,set,dispose(){root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});material.dispose();root.removeFromParent();},height};
}
