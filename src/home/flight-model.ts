import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const ivory = 0xffefc6, teal = 0x18646c, red = 0xd45638, gold = 0xe7ac57, dark = 0x3b4747;

/** Riveted two-float touring plane. Local +Z is the nose and +Y is up. */
export function makeFloatplane() {
  const root = new T.Group();
  root.name = '潮燕号';
  const painted = new T.MeshStandardMaterial({vertexColors:true, roughness:.52, metalness:.18, side:T.DoubleSide});
  const parts: T.BufferGeometry[] = [];
  const matrix = new T.Matrix4(), identity = new T.Quaternion();
  function paint(g: T.BufferGeometry, color: number, at: Point = [0,0,0], scale: Point = [1,1,1], rot = identity) {
    g.applyMatrix4(matrix.compose(new T.Vector3(...at),rot,new T.Vector3(...scale)));
    if (g.index) { const expanded = g.toNonIndexed(); g.dispose(); g = expanded; }
    g.deleteAttribute('uv');
    const rgb = new T.Color(color), colors = new Float32Array(g.getAttribute('position').count*3);
    for (let i = 0; i < colors.length; i+=3) rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(g);
  }
  function rod(a: Point,b: Point,r: number,color: number) {
    const start=new T.Vector3(...a), end=new T.Vector3(...b), direction=end.clone().sub(start);
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.clone().normalize());
    paint(new T.CylinderGeometry(r,r,direction.length(),8),color,start.lerp(end,.5).toArray() as Point,[1,1,1],q);
  }
  // Loft closed cross sections. Colour individual panels directly on the hull surface.
  function loft(rings: Point[][], tint:(bay:number,face:number)=>number) {
    const pos:number[]=[], colors:number[]=[];
    const vertex=(p:Point,color:T.Color)=>{pos.push(...p);colors.push(color.r,color.g,color.b);};
    const sides=rings[0].length;
    for(let j=1;j<rings.length;j++)for(let k=0;k<sides;k++){
      const next=(k+1)%sides, a=rings[j-1],b=rings[j], color=new T.Color(tint(j-1,k));
      for(const p of [a[k],a[next],b[k],a[next],b[next],b[k]]) vertex(p,color);
    }
    for(const j of [0,rings.length-1]){
      const ring=rings[j],color=new T.Color(tint(j===0?0:j-1,0));
      for(let k=1;k<sides-1;k++)for(const p of j===0?[ring[0],ring[k+1],ring[k]]:[ring[0],ring[k],ring[k+1]])vertex(p,color);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();parts.push(g);
  }
  type Station=[number,number,number,number]; // length, centre height, beam, depth
  function hull(stations:Station[], x:number, floating:boolean) {
    const rings=stations.map(([z,y,w,h])=>Array.from({length:16},(_,i):Point=>{
      const a=i*Math.PI/8;
      return [x+Math.cos(a)*w,y+Math.sin(a)*h,z];
    }));
    loft(rings,(bay,face)=>floating?(face<8?ivory:teal):bay===stations.length-2?red:face>=8&&face<15?teal:face===0||face===7?gold:ivory);
  }
  hull([[-2.7,.38,.12,.18],[-1.8,.35,.32,.34],[-.7,.29,.58,.48],[.3,.3,.68,.56],[1.25,.28,.65,.53],[1.75,.29,.53,.47],[1.85,.29,.48,.43]],0,false);
  for(const side of [-1,1]) {
    hull([[-1.93,-.75,.055,.07],[-1.54,-.8,.22,.17],[-.36,-.84,.28,.22],[.55,-.82,.29,.24],[1.58,-.7,.24,.18],[2,-.53,.075,.07]],side*1.01,true);
    rod([side*.37,.02,.99],[side*1.01,-.65,1.05],.058,dark);
    rod([side*.37,.01,-.82],[side*1.01,-.67,-.97],.058,dark);
    rod([side*.96,-.65,-.91],[side*.45,.02,.92],.022,gold);
  }
  rod([-1,-.65,.36],[1,-.65,.36],.045,teal);
  // The tapered airfoils include chordwise camber and coloured tip panels.
  function wing(span:number,z:number,y:number,chord:number,side:number,tail=false) {
    const profile=[[.5,0],[.41,.09],[.12,.122],[-.28,.072],[-.51,.012],[-.5,-.016],[.04,-.035],[.39,-.028]];
    const rings=[0,.3,.7,.78,.82,.92,1].map(u=>profile.map(([f,h]):Point=>[
      side*(.05+span*u), y+u*u*(tail?.1:.27)+h*chord*(1-.42*u),
      z+f*chord*(1-.38*u-(u>.91?.35:0))-.28*u*u]));
    loft(side>0?rings:[...rings].reverse(),(j,k)=>{
      const index=side>0?j:rings.length-2-j;
      return index===5||index===2?red:index===3?gold:k>=5?teal:tail?ivory:0xf6e4bb;
    });
  }
  for(const side of [-1,1]) {
    wing(4.0,.25,.02,1.57,side);
    wing(1.53,-2.08,.48,.84,side,true);
    rod([side*.4,-.02,.06],[side*2.45,.13,.21],.039,teal);
    // Port and starboard navigation lamps.
    paint(new T.SphereGeometry(1,8,6),side===1?0xe14535:0x55c7ae,[side*4.0,.31,.05],[.08,.064,.08]);
  }
  const fin:Point[]=[[-.065,.46,-2.62],[-.065,1.49,-2.57],[-.065,1.62,-2.31],[-.065,1.49,-2.14],[-.065,.48,-1.55]];
  loft([fin,fin.map(([x,y,z])=>[-x,y,z])],()=>red);
  // Cockpit coaming surrounds the fluid pilot, with a curved forward windscreen.
  const oval=new T.TorusGeometry(1,.075,8,36).rotateX(Math.PI/2);
  paint(oval,0x80502e,[0,.82,-.18],[.48,.85,.59]);
  paint(new T.SphereGeometry(1,20,10),0x543c32,[0,.797,-.18],[.46,.075,.57]);
  const glass=new T.Mesh(new T.SphereGeometry(1,20,10,0,Math.PI,0,Math.PI/2),
    new T.MeshStandardMaterial({color:0x9cdbdb,transparent:true,opacity:.43,roughness:.17,side:T.DoubleSide,depthWrite:false}));
  glass.position.set(0,.81,.27);glass.scale.set(.51,.45,.34);root.add(glass);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
    rod([.51*Math.cos(a),.81+.45*Math.sin(a),.27],[.51*Math.cos(b),.81+.45*Math.sin(b),.27],.022,gold);
  }
  for(const side of [-1,1]) for(let i=0;i<4;i++)
    paint(new T.SphereGeometry(1,8,5),dark,[side*(.638-.018*i),.38,.66+.15*i],[.034,.075,.032]);
  paint(new T.SphereGeometry(1,16,10),gold,[0,.29,1.97],[.23,.23,.26]);
  const bodyGeo=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());parts.length=0;
  const body=new T.Mesh(bodyGeo,painted);body.castShadow=true;body.receiveShadow=true;root.add(body);
  const propeller=new T.Group();propeller.position.set(0,.29,2.01);
  for(const side of [-1,1]){
    const blade=new T.SphereGeometry(1,12,7);
    paint(blade,0x704632,[side*.49,.04*side,0],[.52,.105,.054]);
    paint(new T.SphereGeometry(1,10,6),ivory,[side*.94,side*.04,0],[.09,.057,.04]);
  }
  const blades=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());propeller.add(new T.Mesh(blades,painted));
  root.add(propeller);root.traverse(o=>o.layers.set(1));root.visible=false;
  return {root,propeller,dispose(){root.removeFromParent();bodyGeo.dispose();blades.dispose();painted.dispose();glass.geometry.dispose();glass.material.dispose();}};
}
