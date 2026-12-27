import {activeAnimal} from '../../home/ecology/seasons';
import {weatherBudget,WeatherLoad} from '../../world/weather/field';
import {precipitation} from '../../world/weather/precipitation';
import { seasonNames, weatherNames, type HomeClimate } from '../../home/climate';
import type { WorldAtlas } from '../travel/atlas';

export function lightFor(sky:HomeClimate['sky'],nightShow:boolean){
  const night=nightShow?1:1-sky.daylight;
  const tint=nightShow?0:sky.twilight*(sky.east>0?-1:1);
  return {night,tint,day:1-night};
}

// Spring petals and autumn leaves keep their own independent seasonal batch.
function seasonalMesh(T:any){
  const geo=new T.InstancedBufferGeometry();
  geo.copy(new T.PlaneGeometry(1,1));
  const seeds=new Float32Array(76*3);
  for(let j=0;j<seeds.length;j++)seeds[j]=((j+7)*.61803399+(j*j%647)*.127)%1;
  geo.setAttribute('aSeed',new T.InstancedBufferAttribute(seeds,3));
  geo.instanceCount=76;
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uMode:{value:2},uT:{value:0},uLight:{value:1},uDrift:{value:0}},
    vertexShader:`
    attribute vec3 aSeed;
    uniform float uT,uDrift;
    varying vec2 vUv; varying float vAlpha,vHue;
    void main(){
      float t=uT*(.77+.42*aSeed.z);
      float swing=sin(aSeed.y*60.+t*2.);
      vec3 span=vec3(32.,20.,32.);
      vec3 q=aSeed*span+vec3(uDrift*(.77+.42*aSeed.z)*2.8,-t*.91,t*.45);
      q.xz+=vec2(swing,cos(t*1.8+aSeed.x*90.))*.58;
      vec3 offset=mod(q-cameraPosition+span*.5,span)-span*.5;
      vec4 p=viewMatrix*vec4(cameraPosition+offset,1.);
      float a=t*2.+aSeed.z*65.;
      vec2 xy=position.xy*vec2(.6+.4*abs(swing),1.)*.14*(.6+aSeed.x);
      p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*xy;
      vAlpha=(1.-smoothstep(10.,16.,length(offset.xz)))*smoothstep(.5,2.6,-p.z);
      vUv=uv*2.-1.;vHue=aSeed.y;
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`
    uniform float uLight,uMode;
    varying vec2 vUv;varying float vAlpha,vHue;
    void main(){
      float d=dot(vUv,vUv)+abs(vUv.x)*.53;
      vec3 c=uMode<2.5?vec3(1.,.48+.38*vHue,.7):vec3(.96,.19+.47*vHue,.029);
      gl_FragColor=vec4(c*uLight,(1.-smoothstep(.12,1.,d))*vAlpha*.92);
    }`
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.frustumCulled=false;mesh.renderOrder=50;
  return mesh;
}
export function installClimate(a:WorldAtlas){
  const stage=a.stage,{G,world,T,scene,renderer,camera}=stage;
  const climate:HomeClimate=a.game.app.director;
  G.uMeadowWind={value:0};
  const front=precipitation(T,scene,false,(x,z)=>Math.max(
    a.s.world.support(x,z,Infinity,true)??-Infinity,a.s.world.fluid(x,z)??-Infinity));
  const localSun=new T.Vector3();
  const load=new WeatherLoad();
  const mesh=seasonalMesh(T),u=mesh.material.uniforms;
  scene.add(mesh);
  const direction=new T.Vector3(),lastSun=G.uSunDir.value.clone(),inv=new T.Quaternion();
  let previous=-1,bakedAt=-100,shadeCheck=-1,sheltered=false,leaves=false;
  // Static sets cache their visibility signature. Restore from instance count on thaw.
  const fauna=[...world.sets,...world.dynamics].filter(([name])=>/^[ab]:/.test(name));
  stage.climate={
    wildlife(){
      for(const [name,set] of fauna){
        const available=activeAnimal(name.slice(2));
        for(const {run} of set.levels)if(run?.mesh)run.mesh.visible=available&&run.geo.instanceCount>0;
      }
    },
    draw(){
      const {sky,weather:w}=climate;
      const now=w.time,local=a.local;
      const {night,day,tint}=lightFor(sky,local?.ninth?.side===2);
      a.night=night>.52;
      const dt=previous<0?1:Math.max(0,now-previous);
      previous=now;
      const rain=local?.shadows?.life.rainOverride??w.rain;
      G.uMeadowWind.value=w.wind;
      const overcast=Math.max(w.cloud,rain*.91,w.snow*.78);
      if(stage.magicOrigin){
        G.uAtlasGrid.value.z=stage.magicOrigin.x;
        G.uAtlasGrid.value.w=stage.magicOrigin.y;
      }
      const pressure=load.sample(dt,a.game.graphics.setting==='auto');
      G.uSkyTier.value=Math.min(weatherBudget[a.game.graphics.preset].tier,pressure>=3?-1:pressure>=2?1:3);
      G.uNight.value=night;
      G.uFront.value.set(sky.season,overcast,Math.max(w.fog,-tint*.26),w.rainbow*day);
      G.uWeather.value.set(rain,w.cover,Math.max(w.wet,rain*.65),tint);
      G.uBreeze.value.x=w.wind;
      G.uBreeze.value.w*=Math.exp(-dt*4);
      G.uLampGain.value=2.6+night*12;
      const sun=G.uSunDir.value, color=G.uSunColor.value;
      direction.set(sky.east,Math.max(.17,Math.abs(sky.up)), -sky.north).normalize();
      sun.copy(direction);
      const strength=day*(1.-.83*overcast);
      color.set(.18*night+strength*(3.8+.86*tint),.28*night+strength*(3.48-1.58*Math.abs(tint)),.56*night+strength*(3.12-2.24*Math.max(0,tint)));
      if(lastSun.dot(sun)<.9994&&(now-bakedAt>1.1||lastSun.dot(sun)<.95)){
        G.uOldSun.value=G.uSunHeight.value;
        G.uSunHeight.value=world.terrain._bakeSun(renderer);
        lastSun.copy(sun);bakedAt=now;
        world.forceShadow=true;
      }
      G.uSunBlend.value=Math.min(1,(now-bakedAt)/.95);
      if(stage.keyLight){
        stage.keyLight.position.copy(sun).multiplyScalar(17);
        stage.keyLight.intensity=.25+strength*2.2;
        stage.fill.intensity=.48+day*1.22;
      }
      if(local?.keyLight){
        inv.copy(world.wedges[local.t.r.i].group.quaternion).invert();
        local.keyLight.position.copy(sun).applyQuaternion(inv).multiplyScalar(17);
        local.keyLight.intensity=.26+strength*2.1;
        local.fill.intensity=.54+day*1.16;
      }
      const [x,y,z]=a.s.position;
      if(now>shadeCheck){
        shadeCheck=now+.2;
        sheltered=!!a.s.world.cast([x,y+.52,z],[x,y+45,z],.02);
        leaves=!!a.terrain?.trees(x,z,18).length;
        a.game.ui.setSkyStatus(sky.date,seasonNames[sky.season],weatherNames[climate.target]);
      }
      const eye=a.ctx.camera.position;
      const underwater=!stage.spectate&&eye.y<(a.s.world.fluid(eye.x,eye.z)??-Infinity);
      const seasonal=leaves&&(sky.season===0||sky.season===2)&&!a.heli&&!stage.spectate;
      // Integrate wind so an old front cannot jump sideways on a long visit.
      u.uDrift.value+=dt*w.wind;
      const amount=Math.min(1,rain+w.snow);
      const blocked=underwater||(!stage.spectate&&sheltered);
      const sector=stage.spectate?null:stage.sector;
      localSun.copy(sun);
      if(sector)localSun.applyQuaternion(inv.copy(sector.quaternion).invert());
      front.update(camera,sector?eye:camera.position,sector,renderer.domElement.height,a.game.graphics.preset,
        dt,w.wind,day,localSun,w.snow,rain,blocked,pressure);
      mesh.visible=amount<=.025&&seasonal&&!blocked;
      if(mesh.visible){
        u.uT.value=now;u.uLight.value=.32+.68*day;
        u.uMode.value=sky.season===0?2:3;
        mesh.position.copy(camera.position);
        mesh.updateMatrixWorld(true);
      }
    },
    release(){
      front.dispose();
      mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
      for(const target of world.terrain.sunMaps??[])target.dispose();
      stage.climate=undefined;
    }
  };
}
