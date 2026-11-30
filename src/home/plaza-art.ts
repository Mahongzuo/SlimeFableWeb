import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {homeSurfaceMaterial} from './architecture-surfaces';
import {pillarOffset} from './layout';
import {PORTAL_ARCH_H, PORTAL_BASE, PORTAL_STEP_TOP} from './portal-vfx';
import {SERIF, tagTexture} from './paper';

export const landmarkBronze = new T.MeshStandardMaterial({color: 0xd0a456, metalness: .59, roughness: .31});
export const landmarkSlate = homeSurfaceMaterial('stone', 0x52706b);
const limestone = homeSurfaceMaterial('stone', 0xb4baa5, {mapping: 'face'});
const lacquer = homeSurfaceMaterial('paint', 0x794435, {mapping: 'vertical'});
const ceramic = homeSurfaceMaterial('clay', 0x486d69);
const spring = PORTAL_BASE + PORTAL_ARCH_H;

function archBand(inner: number, outer: number, start: number, end: number, depth: number, divisions = 5) {
  const path = new T.Shape();
  for (let i = 0; i <= divisions; i++) {
    const a = T.MathUtils.lerp(start, end, i / divisions);
    const x = outer * Math.cos(a), y = outer * Math.sin(a);
    if (i) path.lineTo(x, y); else path.moveTo(x, y);
  }
  for (let i = divisions; i >= 0; i--) {
    const a = T.MathUtils.lerp(start, end, i / divisions);
    path.lineTo(inner * Math.cos(a), inner * Math.sin(a));
  }
  path.closePath();
  return new T.ExtrudeGeometry(path, {depth, bevelEnabled: false}).translate(0, 0, -depth / 2);
}

let frameParts: {geometry:T.BufferGeometry; material:T.Material}[] | undefined;
function sharedFrame() {
  if (frameParts) return frameParts;
  const bins = new Map<T.Material,T.BufferGeometry[]>();
  const part = (geometry:T.BufferGeometry, material:T.Material, x=0, y=0, z=0) => {
    const shape = geometry.index ? geometry.toNonIndexed() : geometry;
    if (shape !== geometry) geometry.dispose();
    shape.translate(x,y,z);
    const list = bins.get(material) ?? [];
    list.push(shape);
    bins.set(material,list);
  };
  const box = (mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) =>
    part(new T.BoxGeometry(w,h,d),mat,x,y,z);
  const lathe = (profile:number[][],material:T.Material) =>
    part(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),material);
  lathe([[0,0],[1.46,0],[1.47,.045],[1.45,.09],[1.37,.14],[1.36,.182],[1.32,.22],[0,.22]],landmarkSlate);
  lathe([[1.446,.055],[1.458,.068],[1.444,.087]],landmarkBronze);
  lathe([[0,.214],[1.26,.214],[1.296,.238],[1.295,.263],[1.258,PORTAL_STEP_TOP],[0,PORTAL_STEP_TOP]],limestone);

  for(const sign of [-1,1]){
    const x=sign*pillarOffset;
    box(landmarkSlate,x,.357,0,.528,.154,.528);
    box(landmarkBronze,x,.449,0,.406,.028,.406);
    box(lacquer,x,1.65,0,.374,2.38,.374);
    box(landmarkBronze,x,2.853,0,.408,.036,.408);
    box(landmarkSlate,x,2.922,0,.454,.098,.45);
    for(const back of [-1,1]){
      const z=back*.19;
      for(const dx of [-.141,.141])box(landmarkBronze,x+dx,1.66,z,.021,2.23,.017);
      for(const y of [.62,2.7])box(landmarkBronze,x,y,z,.254,.027,.022);
      for(const y of [.78,2.53]){
        part(new T.BoxGeometry(.105,.105,.024).rotateZ(Math.PI*.25),landmarkBronze,x,y,z+back*.006);
      }
    }
  }
  const count=13;
  for(let i=0;i<count;i++){
    part(archBand(.955,1.346,i*Math.PI/count+.008,(i+1)*Math.PI/count-.008,.352),
      i%3===1?landmarkSlate:limestone,0,spring);
  }
  for(const z of [-.183,.183]){
    part(archBand(.977,1.008,0,Math.PI,.033,44),landmarkBronze,0,spring,z);
    part(archBand(1.278,1.307,0,Math.PI,.019,44),landmarkBronze,0,spring,z);
    for(let i=0;i<6;i++){
      for(const side of [-1,1]){
        const y=.93+i*.27;
        part(new T.BoxGeometry(.042,.042,.014).rotateZ(Math.PI/4),landmarkBronze,side*pillarOffset,y,z+Math.sign(z)*.023);
      }
    }
  }

  const roofProfile = new T.Shape();
  roofProfile.moveTo(-1.68,.14);
  roofProfile.quadraticCurveTo(-1.12,-.07,0,.262);
  roofProfile.quadraticCurveTo(1.12,-.07,1.68,.14);
  roofProfile.lineTo(1.68,.215);
  roofProfile.quadraticCurveTo(1.14,.07,0,.385);
  roofProfile.quadraticCurveTo(-1.14,.07,-1.68,.215);
  roofProfile.closePath();
  const roof = new T.ExtrudeGeometry(roofProfile,{depth:.91,bevelEnabled:false,curveSegments:20}).translate(0,4.085,-.455);
  part(roof,ceramic);
  box(lacquer,0,4.008,0,2.82,.143,.37);
  for(const z of [-.468,.468]){
    const line=new T.CurvePath<T.Vector3>();
    line.add(new T.QuadraticBezierCurve3(new T.Vector3(-1.67,4.255,z),new T.Vector3(-1.1,4.055,z),new T.Vector3(0,4.39,z)));
    line.add(new T.QuadraticBezierCurve3(new T.Vector3(0,4.39,z),new T.Vector3(1.1,4.055,z),new T.Vector3(1.67,4.255,z)));
    part(new T.TubeGeometry(line,28,.022,5,false),landmarkBronze);
    for(const side of [-1,1]){
      part(new T.OctahedronGeometry(.076).scale(1,.76,.72),landmarkBronze,side*1.61,4.315,z);
    }
  }
  frameParts = Array.from(bins,([material,geometries])=>{
    const merged=mergeGeometries(geometries)!;
    for(const geometry of geometries)geometry.dispose();
    return {geometry:merged,material};
  });
  return frameParts;
}

let numberAtlas:T.Texture|undefined;
const slotPlaque = new T.MeshStandardMaterial({color:0x274c4c,roughness:.34,metalness:.28});
const plateGeometry=new T.BoxGeometry(.493,.230,.072);
const plaqueMaterial=new T.MeshStandardMaterial({roughness:.56});

export function buildTimePortalFrame(slot:number) {
  const root=new T.Group();
  root.name='time-portal-architecture';
  for(const {geometry,material} of sharedFrame()){
    const mesh=new T.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
  }
  numberAtlas??=tagTexture(T,(g,w,h)=>{
    const cell=w/6;
    for(const [i,n] of [...'壹贰叁肆伍陆'].entries()){
      const x=cell*i;
      g.fillStyle='#233f3e';g.fillRect(x,0,cell,h);
      g.strokeStyle='#d6b271';g.lineWidth=3;g.strokeRect(x+5,6,cell-10,h-12);
      g.fillStyle='#f2d28e';g.textAlign='center';g.font=`700 42px ${SERIF}`;
      g.fillText(n,x+cell/2,h*.74);
    }
  },768,72);
  if(!plaqueMaterial.map){plaqueMaterial.map=numberAtlas;plaqueMaterial.needsUpdate=true;}
  const faceGeo=new T.PlaneGeometry(.453,.207);
  const uv=faceGeo.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)*.982+slot-1+.009)/6);
  for(const side of [-1,1]){
    const plaque=new T.Mesh(plateGeometry,slotPlaque);
    plaque.position.set(0,4.048,side*.303);
    const face=new T.Mesh(faceGeo,plaqueMaterial);
    face.position.set(0,4.048,side*.342);
    face.rotation.y=side===1?0:Math.PI;
    root.add(plaque,face);
  }
  const inlay=new T.MeshStandardMaterial({color:0x8acad0,emissive:0x81d9df,emissiveIntensity:.45,roughness:.26,metalness:.24});
  const accents=new T.InstancedMesh(new T.OctahedronGeometry(.057).scale(.72,1.3,.55),inlay,14);
  const matrix=new T.Matrix4();
  let cursor=0;
  for(const back of [-1,1]){
    for(let i=1;i<7;i++){
      const a=i*Math.PI/7;
      accents.setMatrixAt(cursor++,matrix.makeTranslation(Math.cos(a)*1.14,spring+Math.sin(a)*1.14,back*.192));
    }
    accents.setMatrixAt(cursor++,matrix.makeTranslation(0,4.253,back*.329));
  }
  accents.name='time-portal-gem-inlays';
  accents.layers.set(1);
  root.add(accents);
  return {root,inlay};
}
