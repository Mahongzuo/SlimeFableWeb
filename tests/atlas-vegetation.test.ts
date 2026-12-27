import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {VegetationMotion} from '../src/world-atlas/climate/vegetation';
import {tuftAtlas} from '../src/home/foliage/meadow-lod.js';
import {adaptClimate} from '../scripts/atlas-climate.mjs';

function setup(){
  const G={uTouchMap:{value:null},uTouchWindow:{value:new T.Vector4()}};
  const plants={t:{stage:{T,G}},bed:(x:number)=>x>1200?undefined:3};
  const field=new VegetationMotion(plants as any);
  const actor={position:[1000,3,-128],velocity:[0,0,0],element:1,spread:0,mode:'play',swimming:false,grounded:true,cling:false};
  const at=(x=1000,z=-128)=>{
    const win=G.uTouchWindow.value;
    const k=4*(Math.floor((x-win.x)*5)+256*Math.floor((z-win.y)*5));
    return Array.from(field.pixels.slice(k,k+4));
  };
  const area=()=>field.pixels.filter((x,i)=>i%4===3&&x>0).length;
  return {field,actor,G,at,area};
}

test('grounded motion follows the body, widens, crosses a texture boundary and decays in two seconds',()=>{
  const {field,actor,at,area,G}=setup();
  actor.position[0]=999.5;
  field.update(.02,actor);
  const normal=area();
  actor.spread=1;
  field.update(.02,actor);
  assert.ok(normal>0&&area()>normal*2);
  actor.position[0]=1001;
  field.update(.05,actor);
  for(let x=999.5;x<=1001;x+=.1)assert.ok(at(x)[3]>100);
  actor.grounded=false;actor.velocity[1]=5;
  field.update(1,actor);
  assert.ok(at()[3]>30&&at()[3]<140);
  field.update(1.1,actor);
  assert.equal(area(),0);
  assert.equal(G.uTouchWindow.value.w,0);
  actor.velocity[1]=-9;field.update(.016,actor);
  actor.grounded=true;actor.velocity[1]=0;
  field.update(.016,actor);field.update(.16,actor);field.update(.016,actor);
  assert.equal(at(1002.35)[2],13);
  field.dispose();
  assert.equal(G.uTouchMap.value,null);
});

test('no contact through a deck, on water, while flying, clinging, or across a warp',()=>{
  const {field,actor,at,area}=setup();
  field.update(.1,{...actor,position:[1000,6,-128]});
  field.update(.1,{...actor,swimming:true});
  field.update(.1,{...actor,cling:true});
  field.update(.1,undefined);
  field.update(.1,{...actor,grounded:false});
  assert.equal(area(),0);
  field.update(.1,actor);
  actor.position[0]+=14;
  field.update(.1,actor);
  assert.equal(at(1007)[3],0);
  assert.ok(at(1014)[3]>0);
});

test('six cosmetic contact codes, inward pull, nearby active impacts and no off-ground scorch',()=>{
  for(const [element,kind] of ['frost','growth','fire','volt','pull','smash'].entries()){
    const {field,actor,at}=setup();
    actor.element=element;
    field.update(.02,actor);
    assert.equal(at()[2],element);
    assert.equal(at(1000.3)[0]<128,element===4);
    field.spell(kind,1003,3,-128,1.2);
    field.spell(kind,1006,40,-128,1.2);
    field.update(.02,actor);
    assert.equal(at(1003)[2],element+8);
    assert.equal(at(1006)[3],0);
    field.update(1,actor);field.update(.02,actor);
    assert.equal(at(1003)[3],0);
  }
});

test('melee stops at cover and a sphere stays centred on its actual impact',()=>{
  const {field,actor,at}=setup();
  const ev={element:3,origin:[1000,3,-128],forward:[1,0,0],range:6,radius:.6,shape:'Line',exec:'Slash',comboIndex:1,isFinisher:false} as const;
  field.strike({...ev,origin:[...ev.origin],forward:[...ev.forward]},()=>.5);
  field.strike({...ev,origin:[1008,3,-128],forward:[...ev.forward],shape:'Sphere'},()=>1);
  field.update(.02,actor);
  assert.equal(at(1002)[2],11);
  assert.equal(at(1005)[3],0);
  assert.equal(at(1008)[2],11);
});

test('native grass rings share each world threshold with their parent and keep the biome mask',()=>{
  const src=readFileSync('src/world-atlas/series/world-slices/upstream/src/world/grass.js','utf8').replaceAll('\r','');
  const patched=adaptClimate('grass.js',src,(s:string,a:string,b:string)=>{assert.ok(s.includes(a));return s.replace(a,()=>b)});
  const rings=[...patched.matchAll(/ring\(([.\d]+),.*?\[(.*?)\]/g)].map(m=>[Number(m[1]),...m[2].split(',').map(Number)]);
  assert.equal(rings.length,3);
  for(let i=1;i<3;i++){
    assert.equal(rings[i][0],rings[i-1][0]*2);
    assert.deepEqual(rings[i].slice(1,3),rings[i-1].slice(3));
  }
  assert.match(patched,/amount<=0\./);
  assert.match(patched,/handoff\(floor\(cell\*\.5\)/);
  // Construct the patched buffer layout without a WebGL context. Exercise
  // desktop, phone and crossed cards, including the final triangle index.
  const makeRing=new Function('THREE','rng','uniforms','VERT','FRAG','tuftAtlas',
    patched.slice(patched.indexOf('function ring('),patched.indexOf('export function createGrass'))+';return ring;'
  )(T,()=>()=>.5,(u:unknown)=>u,'','',tuftAtlas);
  for(const [spacing,leaves,segments] of [[.34,7,3],[.43,4,2],[.68,2,1],[1.36,2,1],[.86,2,1]]){
    const mesh=makeRing(spacing,2,leaves,segments,[-2,-1,1,2],1);
    const geo=mesh.geometry,attr=geo.getAttribute('aBlade');
    assert.equal(attr.count,leaves*(segments===1?4:2*segments+1));
    assert.equal(geo.index.count,leaves*(segments===1?6:3*(2*segments-1)));
    assert.equal(Math.max(...geo.index.array),attr.count-1);
    assert.equal(attr.getY(attr.count-1),segments===1?1:0);
    geo.dispose();mesh.material.dispose();
  }
});
