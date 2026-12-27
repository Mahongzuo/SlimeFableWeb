import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const tau=Math.PI*2;
function paint(g:T.BufferGeometry,base:number,light?:number){
  const v=g.attributes.position,colors:number[]=[];
  g.computeBoundingBox();
  const {min,max}=g.boundingBox!;
  const a=new T.Color(base),b=new T.Color(light??base);
  for(let i=0;i<v.count;i++){
    const t=(v.getY(i)-min.y)/(max.y-min.y||1);
    colors.push(...a.clone().lerp(b,t*t).toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}
function oval(x:number,y:number,z:number,rx:number,ry:number,rz:number,base:number,light?:number){
  return paint(new T.SphereGeometry(1,12,8),base,light).scale(rx,ry,rz).translate(x,y,z);
}
function profile(shape:number[][],base:number,light:number,steps=28){
  return paint(new T.LatheGeometry(shape.map(([x,y])=>new T.Vector2(x,y)),steps),base,light);
}
function blade(w:number,h:number,bow:number,base:number,light:number){
  const g=new T.PlaneGeometry(1,1,2,5),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const v=p.getY(i)+.5,u=p.getX(i)*2;
    p.setXYZ(i,u*w*(.025+Math.sin(Math.PI*v**.78)),h*v,bow*v*v+Math.abs(u)*w*.29);
  }
  g.computeVertexNormals();
  return paint(g,base,light);
}
function pineCone(){
  const parts=[profile([[0,0],[.083,.017],[.12,.17],[.096,.33],[.022,.45],[0,.46]],0x462319,0x895031)];
  for(let i=0;i<68;i++){
    const t=(i+.45)/68,a=i*2.39996;
    const r=.048+.073*Math.sin(Math.PI*t**.77);
    const w=.026+.033*Math.sin(Math.PI*t**.8);
    const scale=paint(new T.SphereGeometry(1,9,7),0x3e1e13,[0xc08042,0x91502a,0xb67236][i%3]);
    const p=scale.attributes.position;
    for(let j=0;j<p.count;j++){
      const y=p.getY(j);
      p.setXYZ(j,p.getX(j)*w*(1+.4*y),y*.066,p.getZ(j)*.027+.02*y*y);
    }
    scale.computeVertexNormals();
    parts.push(scale.rotateX(.85-.42*t).translate(0,.048+t*.388,r).rotateY(a));
  }
  return mergeGeometries(parts);
}
function nuts(){
  const cone=pineCone();
  const parts=[cone.clone().rotateZ(-.27).translate(.025,.069,.085),
    cone.scale(.8,.8,.8).rotateZ(.99).rotateY(.45).translate(-.055,.127,.036)];
  for(let i=0;i<13;i++){
    const a=i*2.4,r=.129+(i%4)*.044;
    const seed=profile([[0,0],[.03,.008],[.044,.04],[.037,.091],[.016,.134],[0,.145]],
      i%3?0xbe722f:0x6e311c,i%3?0xffe8a6:0xcc8345,14);
    parts.push(seed.scale(1.12,1,.78).rotateX(1.36+.16*Math.cos(i)).rotateY(a+.72)
      .translate(r*Math.sin(a),.146-.1*r,r*Math.cos(a)));
  }
  for(let k=0;k<4;k++)for(let j=0;j<12;j++){
    const a=k*1.55;
    parts.push(blade(.009,.16+.046*Math.sin(j),.038,0x244333,0x98b748)
      .rotateX(1.08+.28*Math.sin(j)).rotateY(a+.9*Math.sin(j*13))
      .translate(.25*Math.sin(a),.095,.25*Math.cos(a)));
  }
  return parts;
}
function mushrooms(){
  const parts:T.BufferGeometry[]=[];
  for(const [x,z,s,tilt] of [[.012,.05,1,-.09],[-.2,-.08,.74,.19],[.2,-.12,.58,-.25]]){
    const group=[
      profile([[0,-.05],[.09,-.04],[.104,.084],[.078,.21],[.063,.34],[.093,.39],[0,.4]],0xb18658,0xffe7b7),
      profile([[.073,.276],[.116,.24],[.104,.276],[.079,.308],[.069,.318]],0xaa7744,0xffdfab),
      profile([[0,.368],[.13,.348],[.216,.339],[.238,.35],[.23,.393],[.207,.443],[.15,.49],[.084,.513],[0,.519]],0x69351e,0xbb713b,48),
    ];
    const cap=group[2],p=cap.attributes.position,c=cap.attributes.color;
    for(let k=0;k<p.count;k++){
      const a=Math.atan2(p.getX(k),p.getZ(k)),d=Math.hypot(p.getX(k),p.getZ(k));
      const f=.94+.09*Math.cos(a*13)+.06*Math.cos(a*7+d*33);
      c.setXYZ(k,c.getX(k)*f,c.getY(k)*f,c.getZ(k)*f);
      p.setY(k,p.getY(k)+d*(.014*Math.sin(5*a)+.012*Math.cos(9*a)));
    }
    cap.computeVertexNormals();
    for(let j=0;j<36;j++){
      const a=j*tau/36;
      group.push(oval(0,.346,.136,.007,.011,.085,0xffdfae).rotateY(a));
      const t=(j*.618)%1,r=.212*Math.sqrt(t);
      const y=.523-.126*t**1.46;
      group.push(oval(0,0,0,.009+.004*Math.cos(j),.009,.024,j%3?0xe7b478:0x7a4121).rotateX(.89*t).translate(0,y,r).rotateY(2.4*j));
    }
    parts.push(mergeGeometries(group).scale(s,s,s).rotateZ(tilt).translate(x,.106,z));
  }
  return parts;
}
function moss(){
  const parts:T.BufferGeometry[]=[];
  for(let i=0;i<40;i++){
    const a=i*2.4,r=.34*Math.sqrt(i/40),h=.24-.12*i/40;
    const x=r*Math.sin(a),z=r*Math.cos(a);
    parts.push(oval(x,h-.068,z,.103,.094,.095,0x225b41,i%2?0x90be46:0x6eb651));
    for(let k=0;k<4;k++)parts.push(blade(.028,.093,.048,0x286d45,0xbad653)
      .rotateY(k*1.57+a).translate(x,h,z));
  }
  for(let i=0;i<9;i++){
    const a=i*2.4;
    parts.push(blade(.067,.22,.164,0x176348,0x84dd83).rotateY(a).translate(0,.18,0));
  }
  return parts;
}

export function forageModels(){
  const finish=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78});
  const models=new Map<string,T.Group>();
  for(const [id,make] of [['pine-nut',nuts],['matsutake',mushrooms],['moss-dew',moss]] as const){
    const root=new T.Group();
    const parts=make();
    // A mossy cushion keeps the harvest visible among grass without levitating it.
    parts.push(oval(0,.021,0,.398,.117,.333,0x393321,0x667331));
    for(let i=0;i<31;i++){
      const a=i*2.4,r=.3+.054*Math.sin(i*3.67);
      const x=r*Math.sin(a),z=.88*r*Math.cos(a);
      parts.push(oval(x,.053,z,.071,.053+.019*Math.sin(i),.065,0x283422,0x597935));
      for(let j=0;j<3;j++){
        parts.push(blade(.022,.082+.041*Math.cos(i+j),.065,0x1d4129,i%3?0x6c9b39:0xb4bf51)
          .rotateY(a+j*2.1).translate(x,.073,z));
      }
    }
    const harvest=new T.Mesh(mergeGeometries(parts),finish);
    harvest.name='forest-'+id+'-fx';harvest.castShadow=harvest.receiveShadow=true;
    root.add(harvest);
    if(id==='moss-dew'){
      const water=profile([[0,0],[.07,.017],[.104,.06],[.114,.112],[.098,.16],[.047,.223],[0,.317]],0x148993,0xaefff4);
      const pearl=new T.Mesh(mergeGeometries([water.translate(0,.312,0),
        oval(.15,.294,-.11,.042,.04,.042,0x118e98,0xccffff),
        oval(.046,.46,-.084,.021,.024,.018,0xffffff)]),
        new T.MeshStandardMaterial({vertexColors:true,emissive:0x0e5958,roughness:.09,metalness:.12}));
      pearl.name='forest-dew-fx'; root.add(pearl);
    }
    models.set('forage-'+id,root);
  }
  return models;
}

// Small ground scatter shares a dark core and five staggered rows of scales.
export function woodlandScatter(cones:boolean){
  if(!cones){
    const parts:T.BufferGeometry[]=[];
    for(let i=0;i<13;i++){
      const a=2.4*i,r=.57*Math.sqrt(i/13);
      parts.push(blade(.14,.51,.24,0x714631,[0xd2903f,0xbe6131,0xe3bf65][i%3])
        .rotateX(1.47-i*.036).rotateY(a+.56).translate(r*Math.sin(a),.14-i*.042,r*Math.cos(a)));
    }
    return mergeGeometries(parts);
  }
  const core=profile([[0,-1],[.5,-.89],[.68,-.52],[.66,.08],[.44,.58],[.18,.88],[0,1]],0x321a10,0x6a3820,8);
  const scales:T.BufferGeometry[]=[];
  for(let j=0;j<5;j++)for(let k=0;k<6;k++){
    const t=j/4,a=tau*(k+.5*j)/6,r=[.69,.89,.86,.69,.43][j];
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([
      0,-.29,r*.54, -.47*r,.035,r*.86, -.32*r,.205,r,
      0,.27,r*1.07, .32*r,.205,r, .47*r,.035,r*.86, 0,.033,r*.998,
    ],3));
    g.setIndex([0,6,1, 1,6,2, 2,6,3, 3,6,4, 4,6,5, 5,6,0]);
    g.computeVertexNormals();
    paint(g,0x48220e,k%2?0xa65b27:0x864823);
    scales.push(g.rotateY(a).translate(0,t*1.37-.663,0));
  }
  core.deleteAttribute('uv');
  return mergeGeometries([core,...scales]);
}
