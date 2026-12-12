import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import type {PortalSlot} from './layout';
import type {PortalVfxUniforms} from './portal-vfx';

const gold = 0xffb32c, honey = 0xac531a, cream = 0xffe6a6, pearl = 0xfff5d6;
const jade = 0x0cd7c8, ink = 0x10152d, blue = 0x124777, ruby = 0xd62550;
const tau = Math.PI * 2;
const {sin,cos,PI} = Math;

// One draw per moving part. Finish 0 = painted, 1 = polished, 2 = glass, 3 = light.
class Casting {
  private shapes: T.BufferGeometry[] = [];
  add(geo: T.BufferGeometry, color: number, x=0,y=0,z=0, finish=1) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x,y,z);
    g.deleteAttribute('uv');
    const count = g.getAttribute('position').count;
    const tint = new T.Color(color), data = new Float32Array(count*4);
    for (let i=0;i<count;i++) {
      tint.toArray(data,i*4);
      data[i*4+3] = finish;
    }
    g.setAttribute('tint',new T.BufferAttribute(data,4));
    this.shapes.push(g);
  }
  bead(x:number,y:number,z:number,w:number,h:number,d:number,color:number,finish=1) {
    this.add(new T.SphereGeometry(1,14,10).scale(w,h,d),color,x,y,z,finish);
  }
  block(x:number,y:number,z:number,w:number,h:number,d:number,color:number,finish=1) {
    this.add(new RoundedBoxGeometry(w,h,d,1,Math.min(w,h,d)*.21),color,x,y,z,finish);
  }
  cut(x:number,y:number,z:number,w:number,h:number,d:number,color:number,finish=2) {
    this.add(new T.OctahedronGeometry().scale(w,h,d),color,x,y,z,finish);
  }
  relief(shape:T.Shape,depth:number,bevel:number,color:number,z:number,finish=1) {
    this.add(new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,
      bevelSegments:2,curveSegments:9}),color,0,0,z,finish);
  }
  line(points:number[][],r:number,color:number,finish=1) {
    const curve = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    this.add(new T.TubeGeometry(curve,Math.max(5,points.length*3),r,6),color,0,0,0,finish);
  }
  bake() {
    return mergeGeometries(this.shapes,false);
  }
}

function jewelMaterial(u:PortalVfxUniforms) {
  return new T.ShaderMaterial({
    uniforms:{uRim:u.uRim,uHover:u.uHover,uTime:u.uTime},
    vertexShader: /* glsl */ `
      attribute vec4 tint;
      varying vec4 vTint;
      varying vec3 vN,vEye;
      void main(){
        vec4 eye = modelViewMatrix * vec4(position,1.);
        vec3 n = normalMatrix * normal;
        vN = normalize(n);
        vEye = -eye.xyz;
        vTint = tint;
        gl_Position = projectionMatrix*eye;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vTint;
      varying vec3 vN,vEye;
      uniform vec3 uRim;
      uniform float uHover,uTime;
      void main(){
        vec3 N=normalize(vN), V=normalize(vEye);
        vec3 L=normalize(vec3(-.46,.78,.52));
        vec3 R=reflect(-V,N);
        float face=max(0.,dot(N,V));
        float edge=pow(1.-face,3.);
        float key=max(0.,dot(N,L));
        float glass=step(1.5,vTint.a);
        float crystal=step(3.5,vTint.a);
        float polished=step(.5,vTint.a);
        float sun=pow(max(0.,dot(normalize(L+V),N)),mix(36.,82.,glass));
        float band=pow(max(0.,1.-abs(R.y-.34-.13*sin(uTime*1.9+R.x*3.))),19.);
        vec3 c=vTint.rgb;
        vec3 col=c*(.23+.72*key+.17*N.y+glass*.28);
        col+=c*(.85*band+.16*max(0.,-R.y))*polished;
        col+=mix(c,vec3(1.),.72)*sun*(1.9+.7*uHover)*polished;
        col+=mix(uRim,vec3(1.,.82,.47),.48)*edge*(.13+.33*glass);
        col+=c*glass*.5*max(0.,-N.y);
        if(crystal>.5) {
          float flash = smoothstep(.86,.99,sin(dot(R,vec3(3.,3.9,1.7))+uTime*1.72));
          col=c*(.13+1.03*key+.31*max(0.,-R.y)+.55*band)
              + vec3(.86,1.,1.)*(.17*edge+.89*sun+.33*flash)
              + c.bgr*(.08+.12*band)*max(0.,-N.x);
        } else if(vTint.a>2.5) col=c*(2.3+uHover);
        // Encode HDR in an RGBA8 atlas. Alpha remains coverage.
        gl_FragColor=vec4(col*.333333,1.);
      }`
  });
}

type Part = (name:string, build:(p:Casting)=>void, parent?:T.Object3D)=>T.Mesh;
type Pose = (t:number)=>void;

function book(part:Part):Pose {
  const cover=part('binding',p=>{
    for(const s of [-1,1]){
      const slab=(w:number,h:number,d:number,z:number,color:number,finish:number)=>{
        const g=new RoundedBoxGeometry(w,h,d,2,.015).translate(s*w*.5,0,z);
        p.add(g.rotateY(-s*.35),color,0,-.055,0,finish);
      };
      slab(.52,.68,.063,-.155,ruby,0);
      slab(.51,.65,.035,-.106,gold,1);
      slab(.48,.6,.094,-.04,cream,0);
      slab(.47,.59,.018,.015,pearl,0);
      for(let i=0;i<4;i++)p.line([[.08*s,.092-i*.07,.061],[.25*s,.112-i*.07,.123],[.365*s,.09-i*.07,.166]],.009,0xad6b38,0);
    }
    p.block(0,-.065,-.107,.105,.69,.14,honey);
    p.block(.28,-.324,.146,.08,.24,.028,ruby,0);
    p.cut(.28,-.448,.147,.045,.066,.026,gold);
  });
  const page=part('leaf',p=>{
    const paper=new RoundedBoxGeometry(.42,.558,.014,1,.005).translate(.21,0,0);
    p.add(paper,pearl,0,0,0,0);
    for(const side of [-1,1])for(let j=0;j<3;j++)p.block(.206,.098-j*.067,side*.009,.255,.012,.007,honey,0);
  },cover);
  page.position.set(0,-.055,.065);
  const spark=part('guiding-star',p=>{
    p.cut(0,0,0,.092,.199,.09,gold);
    p.cut(0,0,0,.163,.061,.078,cream);
    p.cut(0,0,.072,.042,.086,.038,pearl,3);
    for(const s of [-1,1])p.cut(.22*s,-.024,0,.027,.055,.026,cream,3);
  });
  return t=>{
    cover.rotation.x=-.34+.08*sin(t*1.9);
    page.rotation.y=-PI/2+1.18*Math.tanh(2.2*sin(t*1.94));
    spark.position.set(.038*sin(t*2),.429+.049*sin(t*3),.211);
    spark.rotation.y=.64*sin(t*2.5);
  };
}

function scroll(part:Part):Pose {
  const paper=part('decree',p=>{
    p.block(0,0,0,.594,.72,.068,cream,0);
    for(const s of [-1,1]){
      p.add(new T.CylinderGeometry(.083,.083,.694,24).rotateZ(PI/2),pearl,0,.35*s,.018,0);
      for(const j of [-1,1]){
        p.add(new T.CylinderGeometry(.098,.098,.067,16).rotateZ(PI/2),gold,j*.346,.35*s,.018);
        p.cut(j*.406,.35*s,.018,.066,.059,.059,jade);
      }
      p.block(s*.244,0,.039,.012,.58,.018,honey);
    }
    for(let j=0;j<4;j++)p.block(-.03,.15-j*.076,.043,.31-.03*j,.017,.022,0x90482b,0);
    p.add(new T.CylinderGeometry(.092,.092,.038,10).rotateX(PI/2),ruby,-.139,-.196,.054);
    p.cut(-.139,-.196,.083,.04,.056,.028,gold);
  });
  paper.rotation.z=.22;
  paper.position.x=-.065;
  const feather=part('quill',p=>{
    const vane=new T.Shape();
    vane.moveTo(0,.14);vane.bezierCurveTo(-.21,.36,-.133,.62,.055,.825);
    vane.quadraticCurveTo(.16,.62,.1,.47);vane.lineTo(.042,.409);vane.lineTo(.105,.432);
    vane.quadraticCurveTo(.09,.272,0,.14);
    p.relief(vane,.034,.013,jade,0,2);
    p.line([[0,0,.026],[0,.31,.062],[0,.55,.065],[.05,.803,.048]],.015,gold);
    p.cut(0,.062,.04,.032,.096,.028,cream);
    for(let i=0;i<4;i++)p.line([[0,.28+i*.076,.061],[-.079,.386+i*.064,.052]],.008,pearl);
  });
  return t=>{
    feather.position.set(.066+.114*sin(2.35*t),-.194+.035*sin(10*t)+.094*cos(2.35*t),.13);
    feather.rotation.set(.09+.12*cos(2.35*t),.24*sin(t*3),-.47+.18*sin(t*2.35));
  };
}

function slime(p:Casting,warm=false){
  const body=new T.SphereGeometry(1,28,18), pos=body.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i), k=1-.21*y;
    pos.setXYZ(i,.263*pos.getX(i)*k,.226*y+.066*Math.pow(Math.max(0,y),24),.231*pos.getZ(i)*k);
  }
  body.computeVertexNormals();
  p.add(body,warm?0xff891e:0x04e6ca,0,0,0,2);
  for(const s of [-1,1]){
    p.bead(.087*s,.008,.218,.026,.052,.022,ink,0);
    p.bead(.087*s-.004,.03,.239,.009,.014,.006,pearl,3);
    p.bead(.153*s,-.049,.195,.038,.018,.014,0xff7d87,0);
  }
  p.line([[-.031,-.033,.234],[0,-.054,.232],[.031,-.033,.234]],.009,ink,0);
  p.bead(-.107,.133,.142,.052,.024,.022,pearl,3);
}

function tower(part:Part):Pose {
  part('keep',p=>{
    p.add(new T.CylinderGeometry(.281,.36,.43,10),cream,0,-.196,0,0);
    for(const [y,r,h,c] of [[-.427,.398,.082,gold],[-.36,.378,.057,blue],[-.067,.323,.061,blue],[.003,.373,.08,gold]])
      p.add(new T.CylinderGeometry(r,r,h,12),c,0,y,0);
    for(let i=0;i<8;i++){
      const a=tau*i/8;
      p.add(new RoundedBoxGeometry(.137,.143,.12,1,.018).rotateY(a),pearl,.30*sin(a),.095,.30*cos(a),0);
    }
    p.block(0,-.249,.322,.168,.196,.074,ink,0);
    p.bead(0,-.169,.321,.084,.081,.034,ink,0);
    p.line([[-.1,-.34,.369],[-.1,-.165,.355],[0,-.082,.344],[.1,-.165,.355],[.1,-.34,.369]],.018,gold);
    p.cut(0,.032,.386,.069,.095,.047,jade);
  });
  const guard=part('lookout',p=>slime(p));
  return t=>{
    const jump=Math.max(0,sin(t*2.68)), squash=Math.pow(1-jump,6);
    guard.position.set(.036*sin(t*2),.266+.145*jump-.045*squash,.024);
    guard.scale.set(.88+.08*squash,.87+.08*jump-.2*squash,.88);
    guard.rotation.set(-.12,.46*sin(t*2.68),.13*sin(t*2));
  };
}

function jewels(part:Part):Pose {
  const gems=[0xff9f0c,0x158bff,0xf52261].map(c=>part('brilliant',p=>{
    const profile=[[0,-.18],[.24,-.038],[.24,.035],[.139,.15],[0,.191]];
    const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),8).toNonIndexed();
    geo.computeVertexNormals();
    p.add(geo.rotateX(PI/2),c,0,0,0,4);
    p.add(new T.CylinderGeometry(.251,.251,.047,8,1,true).rotateX(PI/2),gold);
    p.add(new T.TorusGeometry(.145,.009,5,8),cream,0,0,.151);
  }));
  return t=>{
    const angle=t*.73-.20*sin(t*2.19);
    for(let i=0;i<3;i++){
      const a=angle+i*tau/3,r=.321+.029*sin(t*2.19);
      gems[i].position.set(r*sin(a),r*cos(a),.147*cos(a+.54));
      gems[i].rotation.set(.36*sin(2*a),.49*cos(a),t*.84+i);
    }
  };
}

function twins(part:Part):Pose {
  const pair=[part('dew',p=>slime(p)),part('sun',p=>slime(p,true))];
  return t=>{
    for(let i=0;i<2;i++){
      const a=t*1.46+i*PI;
      const x=.315*cos(a),y=.227*sin(a);
      const m=pair[i];
      m.position.set(.89*x-.46*y,.46*x+.89*y,.203*sin(a));
      m.rotation.set(-.13+.18*cos(a),-.31*sin(a),-.18*cos(a));
      m.scale.setScalar(.96+.05*sin(2*a));
    }
  };
}

function shield(part:Part):Pose {
  const plate=part('aegis',p=>{
    const contour=(r:number)=>{
      const shape=new T.Shape();
      shape.moveTo(0,.416*r);
      shape.quadraticCurveTo(.172*r,.296*r,.324*r,.296*r);
      shape.bezierCurveTo(.311*r,-.066*r,.232*r,-.317*r,0,-.494*r);
      shape.bezierCurveTo(-.232*r,-.317*r,-.311*r,-.066*r,-.324*r,.296*r);
      shape.quadraticCurveTo(-.172*r,.296*r,0,.416*r);
      return shape;
    };
    p.relief(contour(1),.112,.031,honey,-.119);
    p.relief(contour(.99),.056,.026,gold,.007);
    p.relief(contour(.82),.042,.018,blue,.088);
    p.relief(contour(.69),.026,.009,ink,.145,0);
    p.cut(0,-.024,.172,.193,.316,.126,gold,1);
    p.cut(0,-.024,.223,.147,.259,.172,jade,4);
    for(const s of [-1,1])p.bead(.243*s,.229,.139,.028,.028,.019,cream);
    p.cut(0,.439,.025,.071,.118,.062,cream,1);
  });
  const wings=[-1,1].map(s=>{
    const wing=part('pinion',p=>{
      for(let i=0;i<3;i++){
        const shape=new T.Shape(), w=s*(.368-.04*i),y=.24-.09*i;
        shape.moveTo(0,-i*.11);
        shape.quadraticCurveTo(w*.58,.018-i*.108,w,y-i*.11);
        shape.quadraticCurveTo(w*.86,-.14-i*.11,0,-.168-i*.11);
        p.relief(shape,.046,.016,i===1?gold:pearl,-.035*i);
      }
      p.bead(0,0,.034,.075,.096,.051,gold);
    });
    wing.position.set(.239*s,.109,-.019);
    return wing;
  });
  return t=>{
    plate.rotation.y=.135*sin(t*1.65);
    for(let i=0;i<2;i++){
      const a=t*3.46-.29*cos(t*3.46),s=i*2-1;
      wings[i].rotation.set(0,s*.405*cos(a),s*(.07+.325*sin(a)));
      wings[i].position.z=-.019-s*.239*sin(plate.rotation.y);
    }
  };
}

const poses=[book,scroll,tower,jewels,twins,shield];
const common = new Map<string,T.BufferGeometry>();
function shared(name:string,build:(p:Casting)=>void) {
  let geometry=common.get(name);
  if (!geometry) {
    const p=new Casting();
    build(p);
    geometry=p.bake();
    common.set(name,geometry);
  }
  return geometry;
}

function dial(p:Casting) {
  for(let i=0;i<4;i++){
    const a=i*PI/2;
    p.add(new T.TorusGeometry(.667,.012,7,32,1.32).rotateZ(a+.125),gold);
    p.add(new T.TorusGeometry(.702,.006,6,24,1.04).rotateZ(a+.266),cream);
    p.add(new T.OctahedronGeometry().scale(.115,.061,.055).rotateZ(a),gold,.668*cos(a),.668*sin(a),0);
    p.add(new T.OctahedronGeometry().scale(.071,.03,.039).rotateZ(a),pearl,.668*cos(a),.668*sin(a),.031,3);
    for(let j=-2;j<3;j++){
      const k=a+PI/4+j*.117;
      p.cut(.737*cos(k),.737*sin(k),0,.014,.014,.014,cream,3);
    }
  }
}

function comets(p:Casting) {
  for(let i=0;i<2;i++){
    const a=i*PI;
    p.cut(.759*cos(a),0,0,.048,.102,.049,cream,3);
    p.cut(.759*cos(a),0,0,.099,.028,.029,pearl,3);
    // The taper follows a tilted circular orbit, including the return behind the model.
    const v:number[]=[],idx:number[]=[];
    for(let j=0;j<=48;j++){
      const f=j/48,b=a-f*1.96,r=.759,w=.022*Math.pow(1-f,1.4)+.001;
      for(let h=0;h<5;h++){
        const d=tau*h/5;
        v.push((r+w*cos(d))*cos(b),(r+w*cos(d))*sin(b),w*sin(d));
        if(j){
          const k=5*j+h,l=5*j+(h+1)%5;
          idx.push(k-5,k,l,k-5,l,l-5);
        }
      }
    }
    const trail=new T.BufferGeometry();
    trail.setAttribute('position',new T.Float32BufferAttribute(v,3));
    trail.setIndex(idx);
    trail.computeVertexNormals();
    p.add(trail,i?0x66fffa:0xffb52e,0,0,0,3);
  }
}

export function createPortalSculpture(slot:PortalSlot,u:PortalVfxUniforms) {
  const root=new T.Group(), hub=new T.Group(), orbit=new T.Group();
  root.name='fx-portal-sculpture';
  root.add(hub,orbit);
  const material=jewelMaterial(u);
  const attach=(name:string,geo:T.BufferGeometry,parent:T.Object3D)=>{
    const mesh=new T.Mesh(geo,material);
    mesh.name='fx-portal-'+name;
    mesh.layers.set(1);
    parent.add(mesh);
    return mesh;
  };
  const part:Part=(name,build,parent=hub)=>{
    const p=new Casting();
    build(p);
    return attach(name,p.bake(),parent);
  };
  const pose=poses[slot.slot-1](part);
  const ring=attach('dial',shared('dial',dial),root);
  const streak=attach('comets',shared('comets',comets),orbit);
  root.traverse(o=>{o.userData.walkThrough=true;o.userData.skipHeightBake=true;});
  // The window is z=0. Scale the parts about their own pivots so opening
  // the iris never pulls the miniature forwards through the glass.
  return {root, hub, ring, orbit, update(time:number,open:number,focus:number){
    root.visible=open>.01;
    if(!root.visible)return;
    const t=time+slot.slot*1.13;
    root.position.y=2.07+.061*sin(t*1.92);
    hub.position.z=-1.44+.029*sin(t*1.52);
    hub.scale.setScalar(1.095);
    hub.rotation.set(-.09+.089*sin(t*1.31),.193*sin(t*1.45),.047*sin(t*1.68));
    pose(t);
    ring.position.z=-.45+.024*sin(t*1.68);
    ring.rotation.set(.179*sin(t*1.14),.108*cos(t*1.21),-.359*t-.42*focus);
    orbit.position.z=-1.19;
    orbit.rotation.set(.61*cos(t*.84),.61*sin(t*.84),0);
    streak.rotation.z=t*1.94+focus*.84;
  }};
}
