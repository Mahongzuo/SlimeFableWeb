import type {Box} from '../slime/types';
import {propCollisionParts,BUILD_ITEMS} from './build-catalog';
import {climateMaterial} from './climate-material';
import {homeSurfaceMaterial} from './architecture-surfaces';
import {spawnPackModel} from './model-pack';
import {valleyWater} from '../zones/lake-water';
import {inland} from '../world/map';
import type {GroundFinish} from '../life/state';

import {quayPavilion} from './layout';
import {courtInlay} from './court-inlay';
import {planters,screens} from './garden-borders';
import {gardenPlanting,planterTop,screenCoping} from './garden-planting';
const finishMaps = new Map<GroundFinish, any>();

/** Tile joints and moss are painted into one surface, including the stone margins. */
function finishMap(T: any, finish: GroundFinish) {
  if (finishMaps.has(finish)) return finishMaps.get(finish);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const stone = finish === 'stone', planted = finish === 'border';
  g.fillStyle = stone ? '#9e9b89' : planted ? '#76836a' : '#ad9675';
  g.fillRect(0, 0, 256, 256);
  let seed = 491;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  if (stone) {
    // Warm sunlit limestone ashlar slabs harmonized with Voronoi flagstones (zero greenish tint!)
    const shades = ['#dbd3bf','#d1c8b3','#e2dac8','#cbc3af','#d6cdb8'];
    for (let row = 0; row < 5; row++) {
      const y = row * 51.2;
      for (let col = -1; col < 3; col++) {
        g.fillStyle = shades[Math.floor(rand()*shades.length)];
        g.fillRect(col*128 + (row%2)*64+1.5,y+1.5,125,48.2);
      }
    }
  }
  for(let i=0;i<1100;i++) {
    g.fillStyle = rand()>.5 ? 'rgba(47,65,52,.10)' : 'rgba(247,242,210,.14)';
    g.fillRect(rand()*256,rand()*256,1+rand()*4,1+rand()*2);
  }
  const t = new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping; finishMaps.set(finish,t); return t;
}

const materials = new Map<GroundFinish, any>();
function createFeatheredTileMaterial(T: any, finish: GroundFinish) {
  const mat = new T.MeshStandardMaterial({
    map: finishMap(T, finish),
    roughness: finish === 'stone' ? 0.58 : 0.92,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -4,
  });
  climateMaterial(mat, 'terrain');
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : 'tile';
  mat.onBeforeCompile = (shader: any, renderer: any) => {
    if (prevCompile) prevCompile.call(mat, shader, renderer);
    shader.vertexShader = 'varying vec3 vTileW; varying vec2 vTileUv;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vTileW = (modelMatrix * vec4(transformed, 1.0)).xyz; vTileUv = uv;',
      );
    const featherSnippet = `
      // Organic noise-feathered edge + soft damp earth rim so player paving blends naturally into turf
      vec2 edgeD = abs(vTileUv - 0.5) * 2.0;
      float boxD = max(edgeD.x, edgeD.y);
      float n1 = sin(vTileW.x * 3.8 + sin(vTileW.z * 3.1)) * 0.5 + 0.5;
      float n2 = cos(vTileW.z * 7.4 - vTileW.x * 5.9) * 0.5 + 0.5;
      float nEdge = (n1 * 0.65 + n2 * 0.35 - 0.5) * 0.16;
      float alphaMask = 1.0 - smoothstep(0.76 + nEdge, 0.99 + nEdge * 0.5, boxD);
      float dampRim = smoothstep(0.64 + nEdge, 0.88 + nEdge, boxD);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.74, 0.70, 0.58), dampRim * 0.52);
      diffuseColor.a *= alphaMask;
      if (diffuseColor.a < 0.03) discard;`;
    shader.fragmentShader = 'varying vec3 vTileW; varying vec2 vTileUv;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + featherSnippet);
  };
  mat.customProgramCacheKey = () => prevKey + `-feathered-tile-${finish}-v1`;
  return mat;
}

export function groundTile(ctx:any, finish:GroundFinish, x:number,z:number, height:(x:number,z:number)=>number) {
  const T=ctx.THREE;
  if(!materials.has(finish)) materials.set(finish, createFeatheredTileMaterial(T, finish));
  const group=new T.Group();
  const geometry=new T.PlaneGeometry(2.12,2.12,6,6).rotateX(-Math.PI/2);
  const pos=geometry.attributes.position;
  const y=height(x,z);
  for(let i=0;i<pos.count;i++) pos.setY(i,height(x+pos.getX(i),z+pos.getZ(i))-y+.016);
  geometry.computeVertexNormals();
  const top=new T.Mesh(geometry,materials.get(finish)); top.layers.set(1); top.receiveShadow=true;group.add(top);
  if(finish==='border'){
    const leaf=new T.IcosahedronGeometry(1,0), green=ctx.mats.toon(0x81976a);
    const clumps=new T.InstancedMesh(leaf,green,16), dummy=new T.Object3D();
    for(let i=0;i<16;i++){
      const dx=(i%4-1.5)*.46+.06*Math.sin(i), dz=(Math.floor(i/4)-1.5)*.46;
      dummy.position.set(dx,height(x+dx,z+dz)-y+.12,dz); dummy.scale.set(.24,.16+.05*Math.cos(i),.22);
      dummy.rotation.y=i*2.4;dummy.updateMatrix();clumps.setMatrixAt(i,dummy.matrix);
    }
    clumps.receiveShadow=clumps.castShadow=true;clumps.layers.set(1);group.add(clumps);
  }
  group.position.set(x,y,z);
  return {group,dispose(){group.removeFromParent();geometry.dispose();for(const n of group.children)if(n.isInstancedMesh){n.geometry.dispose();n.dispose();}}};
}

export function buildQuay(ctx:any) {
  const treeBoxes:Box[]=[];
  const T=ctx.THREE, root=new T.Group();root.name='props-book-quay';
  const stone=homeSurfaceMaterial('stone',0x95a59e);
  function block(mat:any,x:number,y:number,z:number,w:number,h:number,d:number) {
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat); m.position.set(x,y,z);
    m.receiveShadow=m.castShadow=true;root.add(m);
  }
  // The paved court is painted directly into the valley floor.
  const wet={value:ctx.weather.rain};
  const base=ctx.scene.getObjectByName('ground-harbor');
  base?.traverse((mesh:any)=>{
    if(!mesh.isMesh || Array.isArray(mesh.material) || mesh.material.transparent)return;
    const source=mesh.material, mat=source.clone(), original=source.onBeforeCompile;
    mat.onBeforeCompile=(shader:any,renderer:any)=>{
      original.call(source,shader,renderer);
      shader.uniforms.quayRain=wet;
      shader.uniforms.uCourtInlay={value:courtInlay()};
      shader.vertexShader='varying vec3 vQuayPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n vQuayPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
      const quaySnippet = `
        vec2 q=vQuayPoint.xz-vec2(10.,17.);
        float r=length(q);
        float area=(1.-smoothstep(9.55,9.72,r))*(1.-smoothstep(.03,.08,abs(vQuayPoint.y)));
        float slab=slabFace(vQuayPoint.xz,vec2(1.52,.78),.027);
        vec3 pattern=texture2D(uCourtInlay,q*.05+.5).rgb;
        float laid=dot(pattern,vec3(1.));
        float mottling=(.84+.32*mineral.r)*(.94+.12*patchN);
        vec3 stone=mix(vec3(.21,.26,.26),vec3(.42,.425,.388),slab);
        vec3 inlay=pattern.r*vec3(.055,.144,.155)
                  +pattern.g*vec3(.78,.465,.128)
                  +pattern.b*vec3(.60,.552,.426);
        stone=(stone*(1.-laid)+inlay*mix(.74,1.,slab))*mottling;
        plazaCoverage=area;
        reliefHeight=mix(reliefHeight,.006*mineral.b+.010*slab+.002*pattern.g,area);
        stoneFinish=mix(stoneFinish,mix(mix(.94,max(.73,mineral.g),slab),.49,pattern.g),area);
        finishWeight=max(finishWeight,area);
        diffuseColor.rgb=mix(diffuseColor.rgb,stone*(1.-.12*quayRain),area);`;
      const anchor = '// __TERRAIN_SPLAT_END__';
      if(!shader.fragmentShader.includes(anchor))return;
      shader.fragmentShader='varying vec3 vQuayPoint; uniform float quayRain; uniform sampler2D uCourtInlay;\n'+shader.fragmentShader.replace(anchor, anchor + '\n' + quaySnippet);
    };
    mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-book-quay-v3';
    mesh.material=mat;
  });
  // Limewashed garden walls frame the skyline behind the doors. The circular
  // openings go through the full wall thickness, with a single continuous coping.
  // Keep the existing solid wall colliders and exclude decorative trim
  // from the height bake.
  const lime=homeSurfaceMaterial('plaster',0xe3dfce,{mapping:'face',vertexColors:true});
  const tile=homeSurfaceMaterial('clay',0x405b60,{mapping:'box',vertexColors:true});
  const trim=homeSurfaceMaterial('stone',0x52696b,{mapping:'face'});
  const lip=homeSurfaceMaterial('stone',0xa0ada0,{mapping:'face'});
  const wall=(x:number,z:number,yaw:number,length:number,wallIdx:number)=>{
    const frame=new T.Group();frame.position.set(x,0,z);frame.rotation.y=yaw;frame.userData.skipHeightBake=true;root.add(frame);
    const outline=new T.Shape();outline.moveTo(-length/2,.18);outline.lineTo(length/2,.18);
    outline.lineTo(length/2,1.84);outline.lineTo(-length/2,1.84);outline.closePath();
    const opening=new T.Path();opening.absarc(0,1.15,.512,0,Math.PI*2,true);outline.holes.push(opening);
    const slab=new T.Mesh(new T.ExtrudeGeometry(outline,{depth:.24,bevelEnabled:false}),lime);
    // Vertical wash on the original plaster, shaded under the coping and
    // at the footing. The moulding passes through the cutout in one piece.
    const pos=slab.geometry.getAttribute('position'),wash:number[]=[];
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),x=pos.getX(i);
      const shade=.13*Math.exp(-Math.abs(y-1.84)*5)+.25*Math.exp(-Math.abs(y-.18)*4);
      const value=1-shade+.018*Math.sin(3*x);
      wash.push(value,value+.025*shade,value+.23*shade);
    }
    slab.geometry.setAttribute('color',new T.Float32BufferAttribute(wash,3));
    slab.position.z=-.12;frame.add(slab);
    const rim=new T.Shape(),hole=new T.Path();
    rim.absarc(0,0,.573,0,Math.PI*2,false);hole.absarc(0,0,.472,0,Math.PI*2,true);
    rim.holes.push(hole);
    const ring=new T.Mesh(new T.ExtrudeGeometry(rim,{depth:.296,curveSegments:32,
      bevelEnabled:true,bevelThickness:.009,bevelSize:.008,bevelSegments:2}),trim);
    ring.position.set(0,1.15,-.148);frame.add(ring);
    for(const side of [-1,1]){
      const bead=new T.Mesh(new T.TorusGeometry(.536,.013,7,64),lip);
      bead.position.set(0,1.15,side*.162);frame.add(bead);
    }
    const cap=new T.Mesh(screenCoping(length+.24),tile);
    frame.add(cap);
    const foot=new T.Mesh(new T.BoxGeometry(length+.12,.19,.37),stone);
    foot.position.y=.095;frame.add(foot);
    frame.traverse((n:any)=>{if(n.isMesh)n.receiveShadow=n.castShadow=true;});
    // Single clean oriented solid collider per garden wall: avoids multi-layer pier/coping ledge traps
    // that previously caused heavy fluid draping and high particle-mesh rebuild cost.
    const w = length + .16, d = .36;
    treeBoxes.push({name:`quay-wall-${wallIdx}`,min:[x-w/2,0,z-d/2],max:[x+w/2,1.98,z+d/2],yaw,camera:true});
  };
  screens.forEach(([x,z,yaw,w],i)=>wall(x,z,yaw,w,i));
  let gardenIdx=0;
  function garden(x:number,z:number,width:number,depth:number){
    const idx=gardenIdx++;
    const gGroup=new T.Group();gGroup.userData.skipHeightBake=true;root.add(gGroup);
    const base=new T.Mesh(new T.BoxGeometry(width,.36,depth),stone);
    base.position.set(x,.18,z);base.receiveShadow=base.castShadow=true;
    const top=planterTop(width,depth,trim);top.position.set(x,0,z);
    gGroup.add(base,top);
    treeBoxes.push({name:`quay-planter-${idx}-curb`,min:[x-width/2,0,z-depth/2],max:[x+width/2,.36,z+depth/2],camera:false});
    treeBoxes.push({name:`quay-planter-${idx}-soil`,min:[x-(width-.12)/2,.36,z-(depth-.12)/2],max:[x+(width-.12)/2,.46,z+(depth-.12)/2],camera:false});
  }
  for(const [x,z,w,d] of planters)garden(x,z,w,d);
  root.add(gardenPlanting(inland,ctx.U?.uSlimePos));
  const pavilion=spawnPackModel(T,'pack-pavilion',quayPavilion.width,{castShadow:true,outline:false});
  pavilion.group.position.set(quayPavilion.x,0,quayPavilion.z);root.add(pavilion.group);
  const pavDef=BUILD_ITEMS['pack-pavilion'];
  if(pavDef?.solid){
    treeBoxes.push(...propCollisionParts({
      id:'quay-pavilion',itemId:'pack-pavilion',
      x:quayPavilion.x,y:0,z:quayPavilion.z,yaw:0,
      scale:quayPavilion.width/Math.max(pavDef.width,pavDef.depth),
    }));
  }
  for(const [id,x,z,width] of [['nature-willow',-.4,25.5,4.5],['nature-bamboo',.7,30.3,2.2],
    ['nature-willow',2.2,11.3,4.6],['nature-willow',24.8,12.2,5.0],
    ['nature-bamboo',25.4,17.2,3.3],['nature-bamboo',25.4,23.3,3.6],
    ['nature-willow',24.7,28.8,4.5],
    ['waterside-shore-stones',-9,9.5,2.1],['waterside-reeds',-8.4,9.1,1.25]] as const) {
    const plant=spawnPackModel(T,id,width,{castShadow:true,outline:false});
    plant.group.position.set(x,Math.max(-.49,inland(x,z)),z);root.add(plant.group);
    const def=BUILD_ITEMS[id];
    if(def?.solid)treeBoxes.push(...propCollisionParts({id:'quay-'+x+'-'+z,itemId:id,
      x,y:plant.group.position.y,z,yaw:0,scale:width/Math.max(def.width,def.depth)}));
  }
  const shapes=ctx.puddles.map((patch:any)=>{
    const shape=new T.Shape();
    for(let i=0;i<=40;i++){
      const a=i/40*Math.PI*2,r=1+.10*Math.sin(a*3)+.06*Math.cos(a*5);
      const dx=Math.cos(a)*patch.rx*r,dz=Math.sin(a)*patch.rz*r,c=Math.cos(patch.rot),s=Math.sin(patch.rot);
      const x=patch.x+dx*c+dz*s,y=-(patch.z-dx*s+dz*c);
      if(!i)shape.moveTo(x,y);else shape.lineTo(x,y);
    }
    return shape;
  });
  const puddles=valleyWater(ctx,new T.ShapeGeometry(shapes),0,.018,0);
  puddles.material.transparent=true;puddles.material.depthWrite=false;
  puddles.material.uniforms.wetness=wet;
  puddles.material.fragmentShader='uniform float wetness;\n'+puddles.material.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.a=.14+.53*wetness;\n#include <tonemapping_fragment>');
  puddles.material.polygonOffset=true;puddles.material.polygonOffsetFactor=-2;puddles.material.polygonOffsetUnits=-2;
  root.add(puddles);
  ctx.onUpdate(()=>{wet.value=ctx.weather.wet??ctx.weather.rain;});
  ctx.scene.add(root);
  return treeBoxes;
}
