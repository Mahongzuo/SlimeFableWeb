import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const tau = 2*Math.PI;
const polar = (a:number,r:number,y:number) => new T.Vector3(Math.sin(a)*r,y,Math.cos(a)*r);
const finish = (color:number,metalness=0,roughness=.52) =>
  new T.MeshStandardMaterial({color,metalness,roughness});
function surface(p:number[],colors:number[],indices:number[]){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
function batch(root:T.Object3D,parts:T.BufferGeometry[],material:T.Material,name:string){
  const mesh=new T.Mesh(mergeGeometries(parts),material);
  mesh.name=name;mesh.receiveShadow=true;root.add(mesh);
  return mesh;
}
function lathe(points:number[][]){
  return new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),64);
}
function bead(r:number,x:number,y:number,z:number){
  return new T.SphereGeometry(r,14,10).translate(x,y,z);
}

// A single cut leaf with a shallow central dimple, fluted margin and rolled lip.
export function lilyGeometry(){
  const p:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[];
  const steps=112, rows=14;
  for(let i=0;i<=steps;i++){
    const a=.10+(tau-.20)*i/steps;
    const r=.948+.022*Math.sin(5*a)+.019*Math.sin(9*a+1)+.009*Math.sin(17*a);
    const wave=.02*Math.sin(5*a)+.012*Math.sin(9*a+2)+.006*Math.sin(16*a);
    for(let j=0;j<=rows;j++){
      const v=Math.min(1,j/12),lip=Math.max(0,j-12);
      const radius=r*v*(1-.007*lip);
      const h=-.024*(1-v)**4+(.022+wave)*v**5+.004*Math.cos(a*15)*v-.018*lip;
      const pt=polar(a,radius,h);
      p.push(...pt.toArray());uv.push(.5+pt.x*.5,.5+pt.z*.5);
      const tint=new T.Color(0x20694d).lerp(new T.Color(0x73ac52),v**2*.78)
        .lerp(new T.Color(0xc3d76a),Math.exp(-v*12));
      if(j===12)tint.lerp(new T.Color(0xbdd467),.66);
      tint.multiplyScalar((1+.075*Math.cos(a*15)+.04*Math.sin(4*a))*(lip?.64:1));
      colors.push(...tint.toArray());
      const n=i*(rows+1)+j;
      if(i&&j){indices.push(n-rows-2,n-rows-1,n);if(j>1)indices.push(n-rows-2,n,n-1);}
    }
  }
  const g=surface(p,colors,indices);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g;
}
function leafMap(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#91aaa0';ctx.fillRect(0,0,512,512);
  ctx.translate(256,256);
  for(let k=0;k<15;k++){
    ctx.rotate(tau/15);
    ctx.lineCap='round';ctx.strokeStyle='#edffd5';ctx.lineWidth=3.7;
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(8,100,0,205);ctx.stroke();
    for(let i=0;i<9;i++){
      const y=39+i*20;
      for(const s of [-1,1]){
        ctx.lineWidth=1.7;ctx.strokeStyle='#dae5bcaa';ctx.beginPath();
        ctx.moveTo(3,y);ctx.quadraticCurveTo(1+s*y*.06,y+18,s*(y*.2+4),y+30);ctx.stroke();
        for(let j=1;j<4;j++){
          ctx.lineWidth=.85;ctx.strokeStyle='#cfddbb88';ctx.beginPath();
          ctx.moveTo(2+s*j*y*.036,y+j*6);ctx.lineTo(2+s*(j+.7)*y*.036,y+j*6+13);ctx.stroke();
        }
      }
    }
  }
  const map=new T.CanvasTexture(canvas);map.anisotropy=4;
  return map;
}

// Curved, pointed petals arranged in staggered whorls. The two palettes
// share the same profile, with longer outer petals on the ice lotus.
function corolla(ice=false){
  const p:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let layer=0;layer<3;layer++){
    const count=[12,10,7][layer];
    for(let i=0;i<count;i++){
      const a=tau*i/count+layer*.83,reach=[1,.79,.57][layer]*(.97+.035*Math.sin(i*7));
      const rise=ice?[.24,.39,.58][layer]:[.42,.71,.97][layer];
      for(let j=0;j<=12;j++)for(let k=0;k<=8;k++){
        const v=j/12,u=k/4-1;
        const width=(.012+.25*Math.sin(Math.PI*v**.84)**.76)*(1-.1*layer);
        const r=.09+reach*(v*.93+.10*Math.sin(v*Math.PI));
        const h=.03*layer+rise*(v*v*.76+.24*v)+width*u*u*.36+.032*v*Math.sin(8*i);
        const pt=polar(a,r,h).add(polar(a+Math.PI/2,width*u,0));
        const c=new T.Color(ice?0x0b6985:0xe6816a).lerp(new T.Color(ice?0x82e5fa:0xffedcf),Math.min(1,v*2.4))
          .lerp(new T.Color(ice?0xe4ffff:0xee4c89),v**3*.94+u*u*.055)
          .multiplyScalar(.78+.21*v+.06*Math.cos(11*u));
        const n=p.length/3;
        p.push(...pt.toArray());colors.push(...c.toArray());
        if(j&&k)indices.push(n-10,n-1,n,n-10,n,n-9);
      }
    }
  }
  const mesh=new T.Mesh(surface(p,colors,indices),new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:ice?.28:.48,metalness:ice?.16:0,
  }));
  mesh.name='lotus-flower-petals';mesh.receiveShadow=true;
  return mesh;
}
function pearlMaterial(color:number){
  return new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.24,roughness:.09,metalness:.18});
}
export function lotusPlants(){
  const leaf=new T.Mesh(lilyGeometry(),new T.MeshStandardMaterial({
    map:leafMap(),vertexColors:true,side:T.DoubleSide,roughness:.54,
  }));
  leaf.name='water-lotus-leaf';leaf.receiveShadow=true;
  const drops=batch(leaf,[[.34,.36,.046],[.43,.31,.02],[-.48,-.36,.029],[-.42,-.4,.014],[.08,-.65,.024]]
    .map(([x,z,r])=>bead(r,x,r*.68+.006,z)),pearlMaterial(0xb5f7e7),'leaf-dewdrops-fx');
  drops.scale.y=.86;
  const flower=corolla();
  const stamens=[lathe([[0,.12],[.14,.2],[.18,.37],[.13,.4],[0,.41]])];
  for(let i=0;i<26;i++){
    const v=polar(i*2.4,.21+.068*(i%2),.33+.049*Math.sin(i*13));
    stamens.push(new T.SphereGeometry(.036,8,6).scale(1,2.9,1).translate(v.x,v.y,v.z));
  }
  batch(flower,stamens,finish(0xffb72e,.14),'lotus-flower-hearts');
  return {leaf,flower};
}

export function lotusDew(){
  const root=new T.Group();root.name='lake-center-lotus-fx';
  const drop=new T.Mesh(lathe([[0,0],[.05,.009],[.086,.043],[.096,.09],[.088,.13],[.049,.182],[.018,.233],[0,.292]]),
    pearlMaterial(0x70e9ff));
  root.add(drop);
  batch(root,[bead(.023,.048,.13,-.065),bead(.012,-.072,.085,-.063)],finish(0xffffff),'dew-glint-fx');
  return root;
}

function mistTexture(){
  const pixels=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const d=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
    pixels.set([255,255,255,Math.round(255*Math.max(0,1-d*d)**3)],4*i);
  }
  const tex=new T.DataTexture(pixels,64,64);
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}

export function frostCasket(root:T.Group,solved:boolean){
  const jade=finish(0x14607b,.26,.25),gold=finish(0xdf9f39,.48,.28);
  const flower=corolla(true);flower.scale.setScalar(1.04);flower.position.y=-.058;root.add(flower);
  const box=new T.Group();box.position.y=.17;root.add(box);
  const lid=new T.Group();lid.position.set(0,.505,.408);box.add(lid);
  const bowl=batch(box,[lathe([[0,-.055],[.31,-.05],[.373,.02],[.414,.13],[.421,.45],[.409,.495],[.35,.495],[.337,.12],[0,.12]])],jade,'lotus-casket-bowl');
  bowl.castShadow=true;
  const trim=[lathe([[.39,.088],[.426,.11],[.426,.14],[.405,.15]]),
    lathe([[.418,.416],[.436,.435],[.436,.473],[.415,.498],[.346,.498],[.346,.46]])];
  const jewels:T.BufferGeometry[]=[];
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    const curve=[[-.254,.16],[-.15,.26],[0,.37],[.15,.26],[.254,.16]].map(([da,h])=>polar(a+da,.422,h));
    trim.push(new T.TubeGeometry(new T.CatmullRomCurve3(curve),16,.011,6,false));
    const pos=polar(a,.423,.235);
    jewels.push(new T.SphereGeometry(.046,10,8).scale(.76,1.48,.56).rotateY(a).translate(pos.x,pos.y,pos.z));
  }
  batch(box,trim,gold,'lotus-gold-filigree');
  batch(box,jewels,pearlMaterial(0x42d6ca),'lotus-inlay');
  const cap=lathe([[0,.01],[.37,.01],[.43,.035],[.421,.09],[.38,.14],[.3,.188],[.16,.22],[0,.23]]);
  batch(lid,[cap.translate(0,0,-.408)],jade,'lotus-casket-lid').castShadow=true;
  const crown=[lathe([[.4,.012],[.443,.016],[.443,.048],[.427,.067],[.41,.068]]),
    lathe([[.145,.21],[.16,.227],[.15,.246],[.06,.273],[0,.273]])];
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    crown.push(new T.TubeGeometry(new T.CatmullRomCurve3([[.14,.224],[.30,.189],[.38,.142],[.427,.082]]
      .map(([r,y])=>polar(a,r,y))),10,.009,6,false));
  }
  batch(lid,crown.map(g=>g.translate(0,0,-.408)),gold,'lotus-crown');
  const seal=pearlMaterial(0x8aeaff);
  batch(lid,[new T.SphereGeometry(.104,20,16).scale(1,1.3,1).translate(0,.32,-.408)],seal,'ice-seal-fx');
  batch(box,[new T.CylinderGeometry(.044,.044,.31,16).rotateZ(Math.PI/2).translate(0,.503,.409)],gold,'lotus-hinge');
  const hinges:T.BufferGeometry[]=[];
  for(const sign of [-1,1]){
    hinges.push(new T.TorusGeometry(.122,.021,10,36).translate(0,.475,sign*.439));
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      hinges.push(new T.CylinderGeometry(.011,.011,.11,6).translate(0,.055,0).rotateZ(a).translate(0,.475,sign*.45));
    }
  }
  const lock=batch(box,hinges,gold,'lotus-snow-seal');
  const treasure=new T.Group();treasure.name='lotus-prize-fx';box.add(treasure);
  const drops=[[-.164,.406,.04],[0,.463,-.079],[.155,.417,.03]].map(([x,y,z])=>
    lathe([[0,0],[.061,.02],[.074,.07],[.055,.123],[0,.21]]).translate(x,y,z));
  batch(treasure,drops,pearlMaterial(0x55dceb),'lotus-prize-dew');
  batch(lid,[new T.TorusGeometry(.219,.012,8,32).rotateX(Math.PI/2).translate(0,.001,-.408),
    ...Array.from({length:8},(_,i)=>new T.SphereGeometry(.031,10,8).scale(1,.5,2.6)
      .translate(0,.002,.118).rotateY(tau*i/8).translate(0,0,-.408))],gold,'lotus-heirloom');
  const haze=new T.SpriteMaterial({map:mistTexture(),transparent:true,opacity:.31,color:0xb2efff,depthWrite:false});
  const wisps=Array.from({length:12},()=>{
    const m=new T.Sprite(haze);root.add(m);return m;
  });
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.022),new T.MeshBasicMaterial({color:0xe1ffff}),26);
  sparks.frustumCulled=false;root.add(sparks);
  const dummy=new T.Object3D();
  let opened=solved?-Infinity:Infinity;
  function update(t:number,done:boolean){
    if(done&&opened===Infinity)opened=t;
    const v=T.MathUtils.smoothstep(t-opened,0,1.05);
    lid.rotation.x=v*1.92;
    lock.visible=v<.1;
    treasure.visible=v>.04;
    treasure.position.y=v*.095;
    seal.emissiveIntensity=.48+.36*Math.sin(3*t);
    haze.color.setHex(done?0xffac50:0x9cdeff);
    haze.opacity=(done?.77:.49)*(1-v);
    sparks.material.color.setHex(done?0xffbc42:0xe1ffff);
    for(const [i,m] of wisps.entries()){
      m.visible=!done||v<1;if(!m.visible)continue;
      const a=i*2.4+t*.58;
      m.position.copy(polar(a,.59+.36*v,.36+.14*Math.sin(i*13+t*1.8)+v*.44));
      m.scale.set(.94,.39+.15*Math.sin(a),1);
    }
    sparks.visible=v<1;
    if(!sparks.visible)return;
    for(let i=0;i<sparks.count;i++){
      const k=(i*.618+t*.4)%1;
      dummy.position.copy(polar(i*2.4-t*.63,.49+.22*Math.sin(i*5)+v*.6,.19+k*.93+v*.58));
      dummy.scale.set(.8,1.9,.8).multiplyScalar(Math.sin(k*Math.PI)*(1-v));
      dummy.updateMatrix();sparks.setMatrixAt(i,dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
  }
  update(0,solved);
  return update;
}
