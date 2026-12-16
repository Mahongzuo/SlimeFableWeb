import {mobile} from '../../../game/mobile';
import * as T from 'three';
import {plantLevel,type PlantLevel} from '../outer/plant-detail';
import type {Build} from './build';
import layout from './layout.json';
import {palace,radius} from './sites';
import {nursery} from './nursery';

export type Species='plane'|'pine'|'pink'|'spire'|'hedge'|'lavender'|'vine'|'fern'|'meadow'|'roses'|'palm';
export type Plant={matrix:T.Matrix4;x:number;z:number;level?:PlantLevel};
const V=T.Vector3,cos=Math.cos,sin=Math.sin;
function noise(seed:number){return ()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;}

// Reuse the channel layout of the outer islands' twelve-tile canopy atlas.
// All four silhouettes grow from the same branch junctions.
function specimen(kind:Species,lod:PlantLevel){
  const positions:number[]=[],normals:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  const random=noise(703),leaves=noise(139);
  const green=new T.Color(0x4c792b),cool=new T.Color(0x25583f),twig=new T.Color(0x513425);
  const blossom=new T.Color(kind==='lavender'?0x976ce4:kind==='vine'?0xec709f:kind==='pink'?0xff91b7:0xff5369);
  function vertex(p:T.Vector3,n:T.Vector3,c:T.Color,u:number,v:number,t:number){
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);uv.push(u,v,t);colors.push(c.r,c.g,c.b);
  }
  function limb(a:T.Vector3,b:T.Vector3,r:number,end:number){
    const axis=b.clone().sub(a).normalize(),x=new V(0,0,1).cross(axis).normalize(),z=axis.clone().cross(x);
    const k=positions.length/3,N=lod>1?4:6;
    for(let j=0;j<N;j++){
      const angle=6.283185*j/N,n=x.clone().multiplyScalar(cos(angle)).addScaledVector(z,sin(angle));
      vertex(a.clone().addScaledVector(n,r),n,twig,0,0,-1);vertex(b.clone().addScaledVector(n,end),n,twig,0,0,-1);
      const i=k+j*2,f=k+(j+1)%N*2;indices.push(i,f,i+1,f,f+1,i+1);
    }
  }
  function card(p:T.Vector3,x:T.Vector3,y:T.Vector3,n:T.Vector3,t:number,col:T.Color){
    const k=positions.length/3;
    for(let i=0;i<4;i++)vertex(p.clone().addScaledVector(x,i&1?1:-1).addScaledVector(y,i&2?1:-1),n,col,i&1,i>>1,t);
    indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  function cluster(p:T.Vector3,r:number,h:number,count:number,size:number,tile:number,color:T.Color){
    const n=Math.ceil(count*[1,.49,.23,.115][lod]);
    for(let i=0;i<n;i++){
      const a=leaves()*6.283,b=leaves()*2-1,s=Math.sqrt(1-b*b),q=.25+.75*Math.sqrt(leaves());
      const dir=new V(s*cos(a),b,s*sin(a)),v=p.clone().add(new V(dir.x*r,b*h,dir.z*r).multiplyScalar(q));
      const normal=dir.clone();normal.y+=.85;normal.normalize();
      const u=a+leaves()*1.32-.66,d=size*(.75+.52*leaves())*[1,1.32,1.74,2.15][lod];
      const x=new V(sin(u)*d,0,-cos(u)*d),f=b*.92;
      const y=new V(-cos(u)*f,1-Math.abs(f)*.48,-sin(u)*f).normalize().multiplyScalar(d);
      const c=color.clone().multiplyScalar((.54+.66*q)*(.79+.29*b+.22*leaves()));
      card(v,x,y,normal,tile,c);
    }
  }
  if(kind==='plane'||kind==='pink'||kind==='pine'){
    const pine=kind==='pine',bloom=kind==='pink',h=pine?7:bloom?2.6:4.3;
    const knee=new V(pine?.43:.09,h*.56,.18),fork=new V(pine?1.42:-.16,h,0);
    limb(new V(0,-.3,0),knee,.39,.29);limb(knee,fork,.3,.21);
    for(let i=0;i<10;i++){
      const a=2.4*i,span=(i===9?.42:2.55+random()*1.65)*(bloom?.8:1);
      const mid=fork.clone().lerp(knee,i%3*.31);
      const elbow=mid.clone().add(new V(span*.58*cos(a),1.1+random(),span*.58*sin(a)));
      const end=new V(fork.x+span*cos(a)+(pine?1:0),h+(pine?.9:2.4)+random()*2+i*.15,span*sin(a));
      limb(mid,elbow,.164,.093);limb(elbow,end,.1,.035);
      for(let j=-1;j<=1;j++){
        const point=end.clone().add(new V(j*1.05*sin(a),j===0?.68:-.1,-j*1.05*cos(a)));
        if(!lod&&j)limb(elbow,point,.056,.018);
        cluster(point,1.37,pine?.59:1.49,pine?31:28,pine?.8:.66,pine?2:bloom&&j!==1?4:1,pine?cool:green);
      }
    }
  }else if(kind==='spire'){
    limb(new V(0,0,0),new V(0,7,0),.19,.045);
    for(let j=0;j<11;j++){
      const r=.91-.69*(j/10)**2;
      cluster(new V(0,1.16+j*.73,0),r,.78,39,r*.57+.19,3,cool);
    }
  }else if(kind==='hedge'){
    for(let i=0;i<7;i++)cluster(new V((i-3)*.54,.47,0),.63,.42,36,.36,i%2?5:1,green);
  }else if(kind==='vine'){
    for(let j=0;j<7;j++){
      const h=.6+random()*1.24;
      for(let i=0;i<5;i++)cluster(new V(.18*j-.54,-i*h*.2,.06*sin(i)),.17,.21,4,.24,j%3?6:9,cool);
    }
  }else if(kind==='fern'){
    for(let j=0;j<21;j++){
      const a=j*2.4,r=.44+.82*random(),h=.52+random();
      for(let i=0;i<(lod<2?5:2);i++){
        const step=lod<2?.2:.5,t=(i+.5)*step;
        const pos=(t:number)=>new V(r*cos(a)*t,h*t*(1.96-1.47*t),r*sin(a)*t);
        const x=new V(-sin(a),0,cos(a)).multiplyScalar(.153*sin(Math.PI*t));
        const y=pos(t+step*.5).sub(pos(t-step*.5)).multiplyScalar(.55);
        card(pos(t),x,y,new V(cos(a),1,sin(a)).normalize(),-2,(j%2?cool:green).clone().multiplyScalar(.68+t*.6));
      }
    }
  }else{
    const rose=kind==='roses',wild=kind==='meadow';
    cluster(new V(0,.24,0),.56,.21,37,.31,wild?0:rose?5:7,green);
    if(rose&&lod<=1){
      // Open corollas, inner petals and a golden centre, only at arm's length.
      for(let i=0;i<9;i++){
        const a=i*2.4,at=new V(.41*cos(a),.43+random()*.24,.41*sin(a));
        const n=new V(.66*cos(a),.78,.66*sin(a)).normalize(),x=new V(-sin(a),0,cos(a)),y=n.clone().cross(x);
        const tint=i%4===1?new T.Color(0xffd4aa):blossom;
        for(let j=0;j<7;j++){
          const t=j*2.4,r=j<4?.061:.038;
          const v=x.clone().multiplyScalar(cos(t)).addScaledVector(y,sin(t));
          const w=n.clone().cross(v);
          card(at.clone().addScaledVector(v,r),w.multiplyScalar(r*.87),v.clone().addScaledVector(n,.68).multiplyScalar(r*.77),n,-3,tint.clone().multiplyScalar(.78+.08*j));
        }
        card(at,x.multiplyScalar(.026),y.multiplyScalar(.026),n,-3,new T.Color(0xffbf38));
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,data] of [['position',positions],['normal',normals],['leafUV',uv],['color',colors]] as const)g.setAttribute(name,new T.Float32BufferAttribute(data,3));
  g.setIndex(indices);g.computeBoundingSphere();return g;
}

function populate(b:Build){
  const batches=new Map<Species,Plant[]>(),rng=noise(1742),pose=new T.Object3D();
  function add(kind:Species,x:number,y:number,z:number,size=1,rot=rng()*6.28){
    // Keep the log entrance, bowling lane and observation ledge visible.
    if((kind==='meadow'||kind==='roses'||kind==='lavender')&&
       (b.id===palace?x< -73&&x> -90&&z>3&&z<27:x< -89&&z>5&&z<15))return;
    pose.position.set(x,y,z);pose.rotation.y=rot;pose.scale.setScalar(size);pose.updateMatrix();
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind)!.push({matrix:pose.matrix.clone(),x,z});
  }
  function tree(type:'plane'|'pink'|'pine'|'palm',x:number,z:number,k:number){
    add(type,x,2.4,z,k,type==='pine'?rng()*.72-.36:rng()*6.28);
    b.hit(x,2.4+1.65*k,z,.73*k,3.3*k,.73*k);
  }
  if(b.id===palace){
    const p=layout.plants;
    for(const [x,y,z,a,k] of p.grove)add(rng()<.31?'pink':'plane',x,y,z,k,a);
    for(const [x,y,z,a,k] of p.cypress)add('spire',x,y,z,k,a);
    for(const [x,y,z] of p.border){
      add('hedge',x,y,z,1,0);
      for(let i=-2;i<=2;i++)add('roses',x+i*.77,y+.58,z+.26*sin(x+i),.81+rng()*.32);
      for(let i=-1;i<=1;i++)add('lavender',x+i*1.25,y+.04,z+.92,.83+rng()*.35);
    }
    for(const [x,y,z,a,k] of p.pots)add('fern',x,y+.76*k,z,k*1.06,a);
    for(const [x,y,z] of p.urn)add('roses',x,y+1.16,z,1.08);
    for(const s of [-1,1]){
      for(const x of [18,26,34,42,50,58,66])for(const z of [-10,-28]){
        add('roses',x*s,10.94,z,1.15);add('vine',x*s,10.84,z+.52,.85,0);
      }
      for(let i=0;i<15;i++){
        const x=s*(9.75+i*4.5);
        add('vine',x,4.87,37.11,1.2+rng()*.56,0);
        if(i%2)add('vine',x,7.48,8.91,1.42,0);
      }
      for(const x of [15,31,44,65]){
        for(let i=0;i<22;i++){
          const a=i*6.283/22;
          add(i%4?'lavender':'roses',s*(x+5*cos(a)),2.4,59+2.25*sin(a),1.05+rng()*.36);
        }
        tree(x===31?'plane':'pink',s*x,59,.71+rng()*.24);
        for(let i=0;i<14;i++)add('meadow',s*(x+3*cos(i*2.4)),2.4,59+1.27*sin(i*2.4),1.22);
      }
      for(let j=0;j<19;j++)add('roses',s*(8.32+.46*sin(j)),2.4,44+j*.98,.94);
    }
  }else{
    for(let j=0;j<81;j++){
      const x=j<38?-91+rng()*179:j<55?-87+rng()*16:j<71?27+rng()*7:93+rng()*6;
      const z=j<38?-46-rng()*16:j<55?-39+rng()*62:-30+rng()*54;
      if(Math.hypot(x,z)>radius(b.id,Math.atan2(z,x))-7||x>30&&z> -34&&z<19&&x<96)continue;
      tree('pine',x,z,.58+rng()*.78);
    }
    for(const x of [37,44,49,73,81,91]){
      tree(x===44||x===73||x===91?'palm':'pine',x,22+rng()*11,.46+rng()*.75);
      for(let j=0;j<10;j++)add(j%3?'meadow':'lavender',x+6*cos(j),2.4,32+7*sin(j*2.4),1+rng()*1.6);
    }
    for(let j=0;j<39;j++){
      const x=36+j*1.36;
      if(Math.abs(x-62)<6)continue;
      add('vine',x,10.48,13.04,1.4+rng()*.6,0);
      add(j%3?'lavender':'roses',x,10.4,12,1+rng()*.52);
    }
    for(const x of [-50,-42,-34,-26,-18,-10,-6,6,12]){
      add('fern',x,4.88,22.09,1.2);
      add('roses',x,4.88,22.09,.93);
    }
    for(const x of [46,56,68,78])for(const z of [2.38,-10.8]){
      add('fern',x,11.4,z,1.66);
      add('roses',x,11.4,z,1.08);
    }
    for(let j=0;j<186;j++){
      const x=24+rng()*66,z=19+rng()*6;
      if(Math.abs(x-62)<6.1)continue;
      add(j%5?'meadow':'lavender',x,2.39,z,.68+rng()*1.79);
      if(j%3===0)b.part('stone',0x756c58,x,2.16,z-1.08,.58+rng(),.46+rng()*.8,.76+rng()*.5,.51,j,.12);
    }
    for(let i=0;i<112;i++){
      const x=-59+rng()*51;
      add(i%4?'meadow':'lavender',x,2.37,30.18+rng()*.42,.47+rng()*.52);
    }
  }
  // Woodland margins are kept off the cross paths and away from the bathing deck.
  if(b.id===palace)for(const [x,y,z] of layout.plants.grove){
    if(z< -54||Math.abs(z-47)<2.6)continue;
    for(let j=0;j<8;j++){
      const a=j*2.4,d=.64+rng()*1.55;
      add(j%4?'meadow':'roses',x+cos(a)*d,y-.03,z+sin(a)*d,.84+rng()*1.12);
    }
  }
  for(let i=0;i<650;i++){
    const a=rng()*6.283,r=radius(b.id,a)-6.7-rng()*6,x=r*cos(a),z=r*sin(a);
    if(z>0&&Math.abs(x)<9||b.id!==palace&&(x>-62&&x<21&&z> -32&&z<31||x>6&&x<68&&z>41&&z<49))continue;
    add(i%7?'meadow':'lavender',x,2.36,z,.49+rng()*.83);
  }
  return batches;
}


// The colour and shadow pass use identical wind deformation and alpha cutout.
export function landscape(b:Build){
  const batches=populate(b);
  if(!b.ctx)return;
  const state=b.root.userData,abort=new AbortController();
  const beds=nursery(b,batches,abort.signal);
  state.gardenReady=false;
  const clock={value:0},atlas={value:new T.Texture()},quality={value:0};
  const base=atlas.value;
  let fine:T.Texture|undefined,requested=false;
  async function load(high:boolean){
    const res=await fetch(new URL('ocean/cangque/canopy'+(high?'-high':'')+'.webp',document.baseURI),{signal:abort.signal});
    if(!res.ok)throw Error('Foliage '+res.status);
    const img=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
    if(abort.signal.aborted){img.close();return;}
    const tex=high?(fine=new T.Texture()):base;
    tex.image=img;tex.flipY=false;tex.anisotropy=high?4:2;tex.needsUpdate=true;
    if(!high)state.gardenReady=true;
  }
  function fallback(e:unknown){if(!abort.signal.aborted){console.warn(e);state.gardenReady=true;}}
  load(false).catch(fallback);
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.73});
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  for(const material of [mat,depth]){
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{gardenAtlas:atlas,gardenT:clock,gardenQ:quality,gardenSun:b.ctx.U.uSunDir,gardenDay:b.daylight});
      shader.vertexShader='attribute vec3 leafUV; varying vec3 gardenUV,gardenPos; uniform float gardenT;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        gardenUV=leafUV;gardenPos=position;
        vec3 pt=(instanceMatrix*vec4(position,1.)).xyz;
        float w=sin(dot(pt.xz,vec2(.57,.21))+gardenT*1.78)+.31*sin(pt.y*3.1+gardenT*3.2);
        if(leafUV.z!=-1.)transformed.x+=w*(.012+.009*min(8.,abs(position.y)))*(.6+.4*leafUV.y);
      `);
      shader.fragmentShader='uniform sampler2D gardenAtlas;uniform vec3 gardenSun;uniform float gardenDay,gardenQ;varying vec3 gardenUV,gardenPos;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        float leafId=floor(gardenUV.z+.5);
        vec2 edge=abs(gardenUV.xy*2.-1.);
        if(leafId==-3.&&dot(edge,edge)>1.)discard;
        if(leafId>=0.){
          vec2 cell=vec2(mod(leafId,4.),floor(leafId/4.));
          vec4 leaf=texture2D(gardenAtlas,(cell+gardenUV.xy*.98+.01)/vec2(4.,3.));
          float mask=1.-smoothstep(.81,1.,max(edge.x,edge.y));
          if(leaf.a*mask<(gardenQ<.45?.30:.39))discard;
          ${material===mat?`
          vec3 bloom=leafId==7.?vec3(.46,.18,.86):leafId==5.?mix(vec3(.42,.27,.88),vec3(.73,.12,.38),smoothstep(.09,.28,diffuseColor.g)):vec3(.82,.125,.29);
          float blush=.5+.5*sin(gardenPos.x*4.+gardenPos.z*2.7+gardenPos.y*2.1);
          bloom=mix(bloom,vec3(1.,.66,.65),smoothstep(.46,1.,blush)*.48);
          if(leaf.g>.5)diffuseColor.rgb=bloom*clamp(4.7*diffuseColor.g,.28,1.);
          diffuseColor.rgb*=.86+.19*blush;
          diffuseColor.rgb*=(.56+.88*leaf.r);
          `:''}
        }
      `);
      if(material===mat)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(leafId==-1.){
          float u=gardenPos.x*.71+gardenPos.z*.84;
          float ridges=sin(92.*u+2.*sin(26.*u+gardenPos.y*3.)+2.35*sin(gardenPos.y*2.));
          float coarse=sin(31.*u+gardenPos.y+sin(gardenPos.y*4.));
          float f=1.-smoothstep(.02,.16,fwidth(u));
          outgoingLight*=vec3(.78,.92,1.01)*(.85+f*(.19*coarse+.13*ridges));
          outgoingLight*=mix(vec3(.34,.54,.36),vec3(1.),smoothstep(.1,1.43,gardenPos.y+.15*coarse));
        }
        float back=pow(max(0.,dot(normalize(vViewPosition),-normalize(mat3(viewMatrix)*gardenSun))),3.);
        outgoingLight+=diffuseColor.rgb*(vec3(.93,1.,.58)*back*gardenDay*.72+vec3(.042,.065,.11)*(1.-gardenDay));
        #include <opaque_fragment>
      `);
    };
  }
  const groups=new T.Group();groups.name='Botanical layers';b.root.add(groups);
  const meshes=new Map<string,T.InstancedMesh>();
  let lastX=Infinity,lastZ=Infinity,lastQ=-1,revision=-1;
  b.animate.push(t=>{
    clock.value=t;
    const cam=b.ctx.camera?.position;
    const x=cam?cam.x-b.root.position.x:b.viewer[0],z=cam?cam.z-b.root.position.z:b.viewer[2];
    const q=quality.value=b.ctx.U.uGrassDensity.value;
    if(q>=.65&&!requested){requested=true;load(true).catch(fallback);}
    atlas.value=q>=.65&&fine?fine:base;
    groups.visible=!!atlas.value.image;
    if(lastQ===q&&revision===beds.revision&&Math.hypot(x-lastX,z-lastZ)<3)return;
    revision=beds.revision;beds.begin();
    lastX=x;lastZ=z;lastQ=q;
    for(const [kind,plants] of batches){
      const large=kind==='pink'||kind==='palm';
      const bins:T.Matrix4[][]=[[],[],[],[]];
      for(const p of plants){
        const d=Math.hypot(p.x-x,p.z-z);
        if(!large&&d>(kind==='meadow'?(mobile?34:73):(mobile?70:145)))continue;
        if(beds.detail(kind,p,d,q))continue;
        p.level=plantLevel(d*(large?1.75:3.35)*(mobile?1.55:1),q,p.level);
        bins[p.level].push(p.matrix);
      }
      bins.forEach((bin,i)=>{
        const key=kind+i;
        let mesh=meshes.get(key);
        if(!mesh&&bin.length){
          mesh=new T.InstancedMesh(specimen(kind==='palm'?'pine':kind,i as PlantLevel),mat,plants.length);
          mesh.name=kind+' foliage '+i;mesh.customDepthMaterial=depth;
          mesh.receiveShadow=true;mesh.castShadow=large&&i<=1;
          if(!large)mesh.layers.set(3);
          meshes.set(key,mesh);groups.add(mesh);
        }
        if(!mesh)return;
        mesh.count=bin.length;mesh.visible=!!mesh.count;
        if(mesh.visible){bin.forEach((m,j)=>mesh!.setMatrixAt(j,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
      });
    }
    beds.finish();
  });
  b.cleanup.push(()=>{
    abort.abort();depth.dispose();if(!meshes.size)mat.dispose();
    for(const tex of [base,fine]){tex?.image?.close();tex?.dispose();}
  });
}
