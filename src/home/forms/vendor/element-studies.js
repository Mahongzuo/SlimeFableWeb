import { createRepertoire } from "./repertoire-effects.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { batch,billboards,groundMarks } from "./element-study-particles.js";

export const studyMotifs={guardian:"cage",phoebe:"comet",florolo:"lotus"};
const folder="/forms/element-studies/";
const tau=Math.PI*2, clamp=v=>Math.min(1,Math.max(0,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const random=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const bladeBase=new T.Vector3(),bladeTip=new T.Vector3();
const hot={guardian:0x6cdeff,phoebe:0xffb23f,florolo:0xeb62cd};

function bladeRibbon(scene){
  const max=72, rows=5,coords=new Float32Array(max*rows*3),uv=[],idx=[];
  for(let i=0;i<max;i++)for(let j=0;j<rows;j++){
    uv.push(i/(max-1),j/(rows-1));const n=i*rows+j;
    if(i && j)idx.push(n-rows-1,n-rows,n,n-rows-1,n,n-1);
  }
  const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position",attr);geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{strength:{value:1}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float strength;
    void main(){float center=exp(-abs(v.y-.79)*38.);float silk=pow(.5+.5*cos(v.y*73.+sin(v.x*15.)*1.7),5.);
    vec3 c=mix(vec3(1.,.31,.035),vec3(1.,.82,.39),v.y);
    c=mix(c,vec3(.68,.62,1.),smoothstep(.82,.97,v.y));c=mix(c,vec3(1.,.99,.82),center);
    float a=(.31*sin(v.y*3.14)+silk*.32+center*.93)*pow(v.x,.5)*strength;
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=7;scene.add(mesh);
  const path=[];
  return {mesh,reset(){path.length=0;mesh.visible=false;},push(time,base,tip){
    if(path.length && time<=path.at(-1).time)return;
    path.push({time,base:base.clone(),tip:tip.clone()});if(path.length>max)path.shift();
  },draw(time,returning){
    while(path.length && time-path[0].time>.30)path.shift();
    mesh.visible=path.length>1;if(!mesh.visible)return;
    for(let i=0;i<max;i++){
      const t=i*(path.length-1)/(max-1),a=path[Math.floor(t)],b=path[Math.ceil(t)],u=t%1;
      for(let j=0;j<rows;j++){
        const q=j/(rows-1),v=returning?(q*1.36-.12):(.34+q*.74);
        const n=(i*rows+j)*3;
        for(const [k,key] of ["x","y","z"].entries()) {
          const aa=a.base[key]+(a.tip[key]-a.base[key])*v, bb=b.base[key]+(b.tip[key]-b.base[key])*v;
          coords[n+k]=aa+(bb-aa)*u;
        }
      }
    }
    attr.needsUpdate=true;mat.uniforms.strength.value=clamp(1-(time-path.at(-1).time)/.30);
  }};
}

export async function createElementStudy(scene,renderer,key,actor,actors){
  const low=matchMedia("(pointer:coarse)").matches || renderer?.capabilities.maxTextureSize<8192;
  const tex=new T.TextureLoader();
  const [gltf,library,cloud,fracture,normal,rough,thick]=await Promise.all([
    new GLTFLoader().loadAsync(folder+key+".glb"),
    new GLTFLoader().loadAsync(folder+"repertoire.glb"),
    ...["rolling-mist","Fracture","MicroNormal","Roughness","Thickness"].map(n=>tex.loadAsync(folder+n+".png"))
  ]);
  for(const t of [fracture,normal,rough,thick])t.wrapS=t.wrapT=T.RepeatWrapping;
  const geometry=name=>gltf.scene.getObjectByName(name).geometry;
  // Use the island lighting without capturing a second arena or changing global renderer settings.
  const envProps={envMapIntensity:1.3};
  const banks=[];
  function make(geo,mat,count,shadows=false){const b=batch(scene,geo,mat,count,shadows);banks.push(b);return b;}
  const smoke=billboards(scene,cloud,true,low?36:110);
  const gleam=billboards(scene,cloud,false,low?80:320);
  const marks=groundMarks(scene,fracture);banks.push(smoke,gleam,marks);
  const sparkMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const sparks=make(new T.OctahedronGeometry(1),sparkMat,low?100:380);
  sparks.mesh.setColorAt(0,new T.Color());
  let core,knife,roots,bubbles,faults,chips,petals,anthers,stamens,fold,morphSampler,morphEnd,blade,trail;
  const tracks=gltf.animations.flatMap(a=>a.tracks);
  const growth=tracks.find(t=>t.name==="MainCrystal.scale");
  const iceSampler=growth?.createInterpolant();
  if(key==="guardian"){
    const shell=new T.MeshPhysicalMaterial({...envProps,color:0xc9f5ff,metalness:.09,roughness:.27,roughnessMap:rough,
      transmission:low?0:.91,thickness:.97,thicknessMap:thick,attenuationDistance:1.25,attenuationColor:0x5bbada,
      ior:1.31,clearcoat:1,clearcoatRoughness:.11,normalMap:normal,normalScale:new T.Vector2(.31,.31)});
    shell.onBeforeCompile=shader=>{
      shader.uniforms.faultMask={value:fracture};
      shader.fragmentShader='uniform sampler2D faultMask;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 parallax=normalize(vViewPosition).xy*.064;
        float deep=texture2D(faultMask,vNormalMapUv*1.21+parallax+vec2(.22,.36)).r;
        float skin=texture2D(faultMask,vNormalMapUv*.76-parallax*.3).r;
        vec2 cell=fract((vNormalMapUv+parallax)*vec2(37.,48.))-.5;
        float bubbles=(1.-smoothstep(.035,.105,length(cell)))*smoothstep(.68,.94,sin(floor(vNormalMapUv.y*48.)*9.8+floor(vNormalMapUv.x*37.)*2.2));
        totalEmissiveRadiance+=vec3(.27,.73,.9)*(deep*.38+skin*.13+bubbles*.6);
      `);
    };
    core=make(geometry("MainCrystal"),shell,42,true);
    if(!low){
      bubbles=make(geometry("AirSeeds"),new T.MeshStandardMaterial({...envProps,color:0xacdbe7,metalness:.68,roughness:.09}),42);
      faults=make(geometry("Cleavage"),new T.MeshStandardMaterial({...envProps,color:0x578798,metalness:.59,roughness:.22,side:T.DoubleSide}),42);
    }
    const edge=new T.MeshPhysicalMaterial({...envProps,color:0x73d9f6,metalness:.48,roughness:.17,clearcoat:1,
      iridescence:.28,normalMap:normal,normalScale:new T.Vector2(.24,.24)});
    knife=make(geometry("KnifeIce"),edge,100,true);
    roots=make(geometry("FrostRoot"),new T.MeshStandardMaterial({...envProps,color:0xb5d9df,roughness:.73,normalMap:normal}),95);
    chips=make(geometry("Chip"),edge,180);
  }else if(key==="florolo"){
    const veins=await tex.loadAsync(folder+"PetalVeins.png");
    const velvet=new T.MeshPhysicalMaterial({...envProps,color:0x751949,roughness:.78,metalness:.09,
      sheen:.58,sheenColor:0xab2977,sheenRoughness:.38,iridescence:.08,side:T.DoubleSide,roughnessMap:veins});
    velvet.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 q=vRoughnessMapUv;float rim=pow(abs(q.x*2.-1.),4.);
        float thread=texture2D(roughnessMap,q).r;
        diffuseColor.rgb=mix(vec3(.009,.001,.022),vec3(.115,.004,.048),smoothstep(.08,.92,1.-q.y));
        diffuseColor.rgb+=vec3(.14,.006,.055)*(rim+.57*thread);
      `).replace('#include <opaque_fragment>',`
        float border=min(min(q.x,1.-q.x),q.y);
        float lip=1.-smoothstep(.004,.027+fwidth(border),border);
        float grazing=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
        float silk=pow(.5+.5*cos(q.x*191.+q.y*q.y*8.),8.);
        outgoingLight*=vec3(.49,.18,.44);
        outgoingLight+=vec3(.20,.004,.063)*thread*(.32+.68*grazing);
        outgoingLight+=vec3(1.42,.085,.38)*(lip*(.35+.65*grazing)+rim*grazing*.42);
        outgoingLight+=vec3(.10,.016,.11)*silk*grazing;
        #include <opaque_fragment>
      `);
    };
    const obj=gltf.scene.getObjectByName("VelvetPetal");
    petals=make(obj.geometry,velvet,240,true);
    fold={morphTargetInfluences:[0]};
    petals.mesh.count=petals.capacity;petals.mesh.setMorphAt(0,fold);petals.mesh.count=0;
    const track=tracks.find(t=>t.name.endsWith('morphTargetInfluences'));
    morphSampler=track?.createInterpolant();
    morphEnd=track?.times.at(-1);
    anthers=make(geometry("Anther"),new T.MeshStandardMaterial({...envProps,color:0xffb56f,metalness:.53,roughness:.29,emissive:0xc2541f}),220);
    const stem=new T.CubicBezierCurve3(new T.Vector3(),new T.Vector3(.11,.4,.04),
      new T.Vector3(.03,.81,.38),new T.Vector3(-.08,.78,.68));
    stamens=make(new T.TubeGeometry(stem,14,.007,4,false),new T.MeshBasicMaterial({color:0xf787aa}),180);
  }else{
    chips=make(geometry("Ember"),new T.MeshStandardMaterial({...envProps,color:0xffb761,metalness:.7,roughness:.24,emissive:0xc1430b}),150);
    blade=actor.model.getObjectByName("BellfallSword");trail=bladeRibbon(scene);
  }
  const light=new T.PointLight(hot[key],0,7,2);scene.add(light);
  const receivers=new Set();
  for(const a of actors)a.model.traverse(o=>{if(o.material?.uniforms?.elementLight)receivers.add(o.material.uniforms);});
  const smokes=low?9:22;
  let power=0,lastCast;
  function setLight(x,y,z,intensity){
    if(intensity<power)return;power=intensity;light.position.set(x,y+scene.userData.elevation(x,z),z);
  }
  function syncLight(){
    light.intensity=power;
    for(const u of receivers){u.elementLight.value.copy(light.position);u.elementTint.value.copy(light.color).multiplyScalar(power*.16);}
  }
  function flower(x,z,r,open,yaw){
    for(let layer=0;layer<3;layer++){
      const count=[12,9,7][layer],phase=smooth((open-layer*.14)/.76);
      for(let i=0;i<count;i++){
        const a=yaw+tau*(i+.45*layer)/count,j=random(i+45*layer),sz=r*(1.12-.23*layer)*(.89+j*.21);
        const d=r*(.18-layer*.049);
        const index=petals.put(x+Math.sin(a)*d,.055+layer*.075*r,z+Math.cos(a)*d,
          -.08+.31*layer+.08*(j-.5),a+Math.PI,(j-.5)*.39,sz,sz*(1+.14*j),sz);
        if(index>=0){
          fold.morphTargetInfluences[0]=morphSampler?morphSampler.evaluate(phase*morphEnd)[0]:1-phase;
          petals.mesh.setMorphAt(index,fold);
        }
      }
    }
    for(let i=0;i<20;i++){
      const a=yaw+tau*i/20,k=random(i+99),h=r*(.78+.52*k)*open;
      const w=r*open*(.66+.55*random(i+36)),d=r*.18;
      if(h<.02)continue;
      const baseX=x+sin(a)*d,baseZ=z+cos(a)*d;
      stamens.put(baseX,.035,baseZ,0,a,0,w,h,w);
      const tx=baseX+w*(.68*sin(a)-.08*cos(a)),tz=baseZ+w*(.68*cos(a)+.08*sin(a)),ty=.035+.78*h;
      anthers.put(tx,ty,tz,1.19,a,.34,r*.36,r*.31,r*.36);
      gleam.puff(tx,ty,tz,.23*r,.23*r,a,0xffba70,0,.86*open,.52);
    }
  }
  function plume(x,z,t,r,color,seed,count=smokes,ring=0){
    for(let i=0;i<count;i++){
      const j=random(seed+i),k=random(seed+73+i),age=t-k*.20,life=.72+.84*j;
      const u=age/life;if(u<0 || u>1)continue;
      const a=tau*(i/count+.07*k),dist=r*(ring+(.12+.83*k)*u);
      const w=r*(.20+.39*j)*(.73+u*1.33);
      smoke.puff(x+Math.sin(a)*dist,.13+(.08+.28*j)*Math.sin(u*Math.PI),z+Math.cos(a)*dist,
        w*1.55,w*(.64+.34*k),.6*(k-.5)+u*(j-.5),color,(k*3+u*12)%15,
        Math.sin(Math.PI*u)**.71*.62,key==='guardian'?1.7:.63);
    }
  }
  function debris(x,y,z,t,count,scale,seed,yaw=0,directional=false){
    if(t<0 || t>1.32)return;
    const isGold=key==='phoebe',isIce=key==='guardian';
    for(let i=0;i<(low?Math.ceil(count*.45):count);i++){
      const j=random(i+seed),k=random(i+seed+91),a=yaw+(directional?(j-.5)*1.38:tau*j);
      const age=t-k*.14,life=.48+.74*j;if(age<0 || age>life)continue;
      const vel=scale*(.9+2.8*j),land=(vel+Math.sqrt(vel*vel+22*y))/11;
      const after=Math.max(0,age-land);
      const travel=scale*(.65+2.9*k)*(Math.min(age,land)+.34*after);
      const xx=x+Math.sin(a)*travel,zz=z+Math.cos(a)*travel;
      const yy=age<=land?y+vel*age-5.5*age*age:.025+Math.max(0,(11*land-vel)*.28*after-5.5*after*after);
      const fade=clamp((life-age)*7),size=(.052+.125*k)*scale*fade;
      if(i%5===0 && chips)chips.put(xx,yy,zz,age*6,a+age*4,i*.7,size*1.2,size*2,size*1.2);
      else{
        sparks.put(xx,yy,zz,Math.atan2(travel+.01,Math.max(.07,Math.abs(vel-11*age)*age)),a,0,
          size*.13,size*(directional?2.3:1.15),size*.13,isGold?0xffdf92:isIce?0xd8faff:0xffa3e2);
        if(i%3===1)gleam.puff(xx,yy,zz,size*2.7,size*2.7,a,hot[key],0,fade*.74,1);
      }
    }
  }
  function drawIce(c,t){
    const {x,z,yaw,beats}=c.cast, h=c.areas[0];const age=t-beats[0], end=t-beats[1];
    const fade=c.interrupted?1-smooth((t-c.stop)/.38):c.released.has(1)?1-smooth((end-.08)/.72):1;
    if(!c.interrupted || c.released.has(0)){
      for(let i=0;i<14;i++){
        const a=yaw+tau*(i+.06*sin(i))/14,j=random(i+11),rad=h.inner+.39+(h.radius-h.inner-.65)*j;
        const xx=h.x+Math.sin(a)*rad,zz=h.z+Math.cos(a)*rad;
        const phase=clamp((age+.16-i*.003)/.31);
        const grow=(phase && iceSampler?iceSampler.evaluate(phase*growth.times.at(-1))[1]:smooth(phase))*fade, sz=.82+.50*j;
        marks.stamp(xx,zz,a,1.07,1.35,0x9ce8f2,0,clamp((t-.1)*2)*fade);
        if(grow<=0)continue;
        core.put(xx,.012,zz,.16+.33*j,a,.12*(j-.5),sz*.9,grow*sz,sz*.84);
        bubbles?.put(xx,.012,zz,.16+.33*j,a,.12*(j-.5),sz*.9,grow*sz,sz*.84);
        faults?.put(xx,.012,zz,.16+.33*j,a,.12*(j-.5),sz*.9,grow*sz,sz*.84);
        for(let k=0;k<3;k++){
          const b=a+k*2.2,r=.26+j*.11;
          knife.put(xx+sin(b)*r,.01,zz+cos(b)*r,.41+j*.36,b,0,sz*.8,sz*grow*(.62+.28*k),sz*.79);
          roots.put(xx+sin(b)*r,.01,zz+cos(b)*r,.19,b,0,(.47+.26*j)*sz,(.35+.27*j)*grow,.71*sz);
        }
        if(i%3===0)gleam.puff(xx,.8*sz*grow,zz,.54,.54,a,0xb5f8ff,0,grow*.69,1);
      }
      if(c.released.has(0))plume(h.x,h.z,age,2.35,0x8cb9c9,32,smokes,1.03);
      if(t<beats[0])marks.stamp(x,z,yaw,1.5,1.5,0x90d9e6,0,smooth(t/.5));
    }
    if(c.released.has(1)){
      for(let k=0;k<2;k++){
        const h2=c.areas[k+1],cx=h2.x+h2.sn*h2.length/2,cz=h2.z+h2.cs*h2.length/2;
        const f=1-smooth((end-.28)/1.15);
        marks.stamp(cx,cz,h2.yaw,h2.width*1.7,h2.length,0xacffff,1,f);
        for(let i=0;i<9;i++){
          const j=random(i+k*19),along=(i+.5)*h2.length/9;
          const g=smooth((end+.06-j*.12)/.16)*f;
          knife.put(h2.x+h2.sn*along,.02,h2.z+h2.cs*along,.47,h2.yaw+i,0,.8,g*(.5+j),.83);
        }
      }
      debris(h.x,.17,h.z,end,92,1.35,12);plume(h.x,h.z,end-.04,2.25,0xb6cfdb,54);
      for(let i=0;i<8;i++){
        const a=yaw+tau*i/8;
        debris(h.x+sin(a)*2.46,.48,h.z+cos(a)*2.46,end-.025*i,8,.66,i*17,a,true);
      }
    }
    setLight(h.x,.8,h.z,6*Math.exp(-Math.abs(age)*5)+10*(c.released.has(1)?Math.exp(-end*6):0));
  }
  function drawLotus(c,t){
    const {beats,yaw}=c.cast,center=c.areas[3], age=t-beats[1],wave=t-beats[2];
    for(let i=0;i<3;i++){
      const h=c.areas[i],local=t-beats[0]-i*.065;
      if(c.interrupted && !c.released.has(0))continue;
      const s=smooth((local+.24)/.34)*(1-smooth((local-.6)/.68));
      if(s>.008){flower(h.x,h.z,.88*s,smooth(local/.49),yaw+i);marks.stamp(h.x,h.z,yaw,2.2,2.2,0x210d33,2,s*.88);}
    }
    if(c.released.has(1)){
      const size=(.41+.59*smooth(age/.31))*(1-smooth((age-1.10)/.64));
      if(size>.01)flower(center.x,center.z,1.62*size,smooth(age/.62),yaw);
      marks.stamp(center.x,center.z,yaw,4.3,4.3,0x260c32,2,size);
      plume(center.x,center.z,age,2.3,0x351333,43);
      debris(center.x,.6,center.z,age,50,.84,46);
      for(let i=0;i<(low?30:105);i++){
        const k=random(i+77),u=(age-k*.42)/1.32;
        if(u<=0 || u>=1)continue;
        const a=yaw+i*2.4+u*.95,r=.45+1.12*random(i+6)+u*.57;
        const glow=.06+.14*k;
        gleam.puff(center.x+sin(a)*r,.18+u*(.78+1.1*k),center.z+cos(a)*r,
          glow,glow,a,i%3?0xff9dbb:0xffdf82,0,sin(u*Math.PI)*.91,1.22);
      }
    }
    if(c.released.has(2)){
      const radius=Math.min(4.1,wave*4.6),fade=1-smooth((wave-.87)/.58);
      for(let i=0;i<(low?12:36);i++){
        const a=yaw+tau*i/(low?12:36),k=random(i+78),xx=center.x+sin(a)*radius,zz=center.z+cos(a)*radius;
        const w=.79+.72*k;
        smoke.puff(xx,.22+k*.20,zz,w*1.55,w*.78,k+wave*.3,0x541349,(k*5+wave*8)%15,
          .63*smooth(wave/.18)*fade,.72);
        if(i%2===0){
          const sz=(.17+.20*k)*fade;
          const n=petals.put(xx,.35+sin(Math.min(1,wave)*Math.PI)*(.34+k),zz,wave*4+k,a+wave*2,wave*5,sz,sz,sz);
          if(n>=0){fold.morphTargetInfluences[0]=.25;petals.mesh.setMorphAt(n,fold);}
        }
      }
    }
    const pulse=c.released.has(1)?8*Math.exp(-Math.abs(age-.16)*3):2*smooth(t/.65);
    setLight(center.x,.84,center.z,pulse);
  }
  function drawSword(c,t,s){
    const {beats,yaw}=c.cast;
    blade.updateWorldMatrix(true,false);
    bladeBase.set(0,0,.16).applyMatrix4(blade.matrixWorld);
    bladeTip.set(0,0,1.081).applyMatrix4(blade.matrixWorld);
    bladeBase.y-=scene.position.y;bladeTip.y-=scene.position.y;
    const at=t>beats[1]-.17?1:0,age=t-beats[at],armed=!c.interrupted && s.challenge.cast===c.cast;
    if(armed && age>-.14 && age<.21)trail.push(s.time,bladeBase,bladeTip);
    trail.draw(s.time,at===1);
    bladeTip.y-=scene.userData.elevation(bladeTip.x,bladeTip.z);
    const bright=armed?Math.exp(-Math.abs(age)*12):0;
    gleam.puff(bladeTip.x,bladeTip.y,bladeTip.z,1.05,1.05,yaw+.4,0xffe6a3,0,bright,1.6);
    setLight(bladeTip.x,bladeTip.y,bladeTip.z,bright*12);
    for(let i=0;i<2;i++){
      if(!c.released.has(i))continue;
      const h=c.areas[i],a=t-beats[i],len=h.length;
      const fade=1-smooth((a-.34)/1.08);
      marks.stamp(h.x+h.sn*len*.5,h.z+h.cs*len*.5,h.yaw,i?.58:.42,len,0x693822,1,fade);
      marks.stamp(h.x+h.sn*len*.5,h.z+h.cs*len*.5,h.yaw,i?.25:.19,len,0xffb75c,1,fade*.93);
      for(let k=0;k<7;k++){
        const u=(k+.5)/7;
        debris(h.x+h.sn*len*u,.04,h.z+h.cs*len*u,a-.13*u,9,.57,19*k,h.yaw,true);
      }
    }
  }
  const {sin,cos}=Math;
  const repertoire=createRepertoire({scene,library,key,actor,low,make,envProps,gleam,smoke,marks,
    core,knife,roots,bubbles,faults,petals,fold,blade,trail,debris,plume,setLight,random});
  function draw(s){
    repertoire.begin();
    for(const p of banks)p.begin();power=0;
    const {clips,hits,cast}=s.challenge;
    if(cast!==lastCast){trail?.reset();lastCast=cast;}
    if(trail)trail.mesh.visible=false;
    for(const c of clips){
      const t=s.time-c.start;

      if(c.interrupted && !c.released.size)continue;
      if(c.cast.move.motif!==studyMotifs[key])repertoire.draw(c,t,s);
      else if(key==='guardian')drawIce(c,t);
      else if(key==='florolo')drawLotus(c,t);
      else drawSword(c,t,s);
    }
    repertoire.finish();

    for(const e of hits){
      const t=s.time-e.time;
      debris(e.x,.84,e.z,t,48,1.12,97,e.yaw,key==='phoebe');
      gleam.puff(e.x,.86,e.z,1.25,1.25,.62,hot[key],0,Math.exp(-t*13),1.8);
    }
    if(petals?.mesh.morphTexture)petals.mesh.morphTexture.needsUpdate=true;
    for(const p of banks)p.finish();syncLight();
  }
  return {
    update:draw,
    reset(){repertoire.begin();repertoire.finish();lastCast=null;trail?.reset();power=0;syncLight();for(const p of banks){p.begin();p.finish();}}
  };
}
