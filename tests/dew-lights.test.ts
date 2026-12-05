import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {gardenLanterns,lamplight,lampMap,lamps,parkPosts} from '../src/home/lantern-light';
import {homeSurfaceMaps} from '../src/home/home-surface-maps';
import {IslandHorizon,setHorizonQuality} from '../src/home/islands/horizon';

test('灯光切片跟随灯源高度，场外与边缘不漏光',()=>{
  const atlas=lampMap(),{data,width:n}=atlas.image;
  assert.equal(atlas,lampMap());
  const at=(x:number,z:number,k:number)=>data[4*(Math.floor((z+32)*4)*n+Math.floor((x+64)*4))+k];
  for(const [x,z] of parkPosts){
    assert.ok(at(x,z,0)>0);
    assert.ok(at(x,z,2)>at(x,z,0));
  }
  assert.ok(at(-21,23,0)>0);
  assert.equal(at(40,40,0),0);
  for(let i=0;i<n;i++)for(const j of [i,n*(n-1)+i,i*n,i*n+n-1])
    for(let k=0;k<4;k++)assert.equal(data[4*j+k],0);
  for(const l of lamps())assert.ok(at(l.x,l.z,Math.round(l.y/2))>0);
});

test('昼夜平滑开灯，回到白天无残光，庭灯不参加碰撞烘焙',()=>{
  const rig=gardenLanterns(()=>0);
  assert.ok(rig.root.userData.skipHeightBake);
  const levels=[1,.42,.25,.12,0,1].map(day=>{rig.update(day);return lamplight.value;});
  assert.equal(levels[0]+levels[1]+levels[5],0);
  assert.ok(0<levels[2]&&levels[2]<levels[3]&&levels[3]<1&&levels[4]===1);
  assert.equal(rig.root.getObjectByName('lantern-halos')?.visible,false);
});

test('树皮有深裂与浅皮，颜色、法线及粗糙度共用可平铺的细节尺度',()=>{
  const {map,normalMap,roughnessMap}=homeSurfaceMaps('bark');
  let lo=255,hi=0;
  for(const tex of [map,normalMap,roughnessMap]){
    assert.equal(tex.wrapS,T.RepeatWrapping);assert.equal(tex.wrapT,T.RepeatWrapping);
    assert.equal(tex.image.width,map.image.width);assert.ok(tex.generateMipmaps);
  }
  const pixels=map.image.data;
  for(let i=0;i<pixels.length;i+=4){lo=Math.min(lo,pixels[i]);hi=Math.max(hi,pixels[i]);}
  assert.ok(hi-lo>125);
});

test('山色仅挂在常驻远景，保留海岸交接遮罩与近岛材质',()=>{
  const h=new IslandHorizon(new T.Scene(),'cangque',0,0);
  const near=new T.MeshStandardMaterial();h.bind(near);
  for(const m of [h.mesh.material,near]){
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    m.onBeforeCompile(shader as any,{} as any);
    assert.match(shader.fragmentShader,/islandCoverageGrain/);
    assert.equal(shader.fragmentShader.includes('ridgeInk'),m===h.mesh.material);
    if(m===h.mesh.material)assert.equal((shader.uniforms as any).uRidgeDetail,h.coverage);
  }
  h.dispose();near.dispose();
});

test('中高画质共用细分山脊，保留水线、朝向和连通边，切回低画质复用原网格',()=>{
  for(const id of ['cangque','atlantis','four-harbors'] as const){
    const scene=new T.Scene(),h=new IslandHorizon(scene,id,0,0),base=h.mesh.geometry;
    setHorizonQuality(scene,.85);
    const fine=h.mesh.geometry,p=fine.getAttribute('position'),index=fine.index!;
    assert.ok(p.count>base.attributes.position.count&&p.count<=14500);
    const edges=new Map<number,number>();
    for(let i=0;i<index.count;i+=3){
      const tri=[0,1,2].map(j=>index.getX(i+j));
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3];
        assert.ok(a<p.count&&a!==b);
        const key=Math.min(a,b)*p.count+Math.max(a,b);
        edges.set(key,(edges.get(key)??0)+(a<b?1:-1));
      }
    }
    for(const [key,balance] of edges)if(balance!==0)
      assert.ok(Math.max(p.getY(Math.floor(key/p.count)),p.getY(key%p.count))<=0);
    for(let i=base.attributes.position.count;i<p.count;i++)assert.ok(p.getY(i)>=32);
    setHorizonQuality(scene,.25);assert.equal(h.mesh.geometry,base);
    setHorizonQuality(scene,.55);assert.equal(h.mesh.geometry,fine);
    h.dispose();
  }
});
