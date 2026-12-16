import {Mesh,type Scene} from 'three';
import {groundGLSL,groundUniforms} from '../../foliage/meadow-ground';
import type {HomeMeadows} from '../../foliage/grass-ism';
import type {Build} from './build';
import {deck,palace,type GlassId} from './sites';

const fade=(v:number)=>Math.min(1,Math.max(0,v));

// Distance in metres from the planted side of the kerb. Keep the half-metre
// interpolation stencil off the paving, even where the path texture meanders.
export function lawnCover(id:GlassId,x:number,z:number){
  const ax=Math.abs(x);
  let edge=Infinity;
  if(id===palace){
    if(z>=-52.5&&z<=8.6)edge=ax-98.5;
    if(z>8.6&&z<=37.5)edge=ax-(z>=16.7?75.5:8);
    if(z>37.5)edge=Math.min(ax-(z<55.5?8:6.5),Math.abs(z-47)-2.1);
    if(ax<72.4)edge=Math.min(edge,Math.abs(z-41)-.55,Math.abs(z-53)-.55);
  }else{
    if(z>=-28.5&&z<=24.5&&x>=-60.5&&x<=20.5)return 0;
    if(z>24.5&&z<30.6&&x>=-60.5&&x<=-5.5)return 0;
    if(z>23.5)edge=ax-6.5;
    if(x>5.5&&x<67.5)edge=Math.min(edge,Math.abs(z-45.1)-3.55);
    if(z>=-31&&z<=18&&x>=32&&x<=92)return 0;
    if(z>12&&z<=42.5)edge=Math.min(edge,Math.abs(x-62)-5.55);
  }
  // Leave small sight lines through the meadow for ground-level observation.
  if(id===palace && x< -72)edge=Math.min(edge,
    Math.hypot(x+85,z-21)-5.9,Math.max(Math.abs(x+78)-4.7,Math.abs(z-11)-9.5));
  if(id!==palace && x< -75)edge=Math.min(edge,Math.hypot((x+92)*.82,z-11)-4.5,
    Math.hypot(x+101,z-24)-2.8);
  if(edge<=0)return 0;
  const bank=.5+.26*Math.sin(.61*x+.34*z)+.24*Math.cos(.77*z-.29*x);
  const height=id===palace?.52+.33*bank:.66+.34*bank;
  return height*fade(edge*1.6);
}

// Sample the actual 2 m coast grid, not the analytic shore. No second lawn
// mesh; the original meadow renderer supplies blades, blooms, wind and prints.
export function lawns(b:Build,scene:Scene){
  const service:HomeMeadows|undefined=b.ctx?.grassField;
  const grid=b.ground[0]?.grid;
  if(!service||!grid)return;
  const {width,values}=grid,center=(width-1)/2;
  const {x:cx,y:sea,z:cz}=b.root.position;
  // Both exhibition islands use the coast grid as the sole ground surface.
  const floor=b.root.children.find(o=>o instanceof Mesh&&o.geometry.attributes.position.count===values.length) as Mesh|undefined;
  if(floor&& !Array.isArray(floor.material)){
    const mat=floor.material,compile=mat.onBeforeCompile;
    mat.onBeforeCompile=(s,r)=>{
      compile.call(mat,s,r);
      Object.assign(s.uniforms,groundUniforms(b.ctx));
      s.fragmentShader=groundGLSL+s.fragmentShader.replace('#include <alphamap_fragment>',`
        vec2 lawnWorld=${b.id===palace?'localSite':'hotelPos'}.xz+vec2(${cx.toFixed(2)},${cz.toFixed(2)});
        diffuseColor.rgb=islandSod(diffuseColor.rgb,lawnWorld,sodAt(lawnWorld));
        #include <alphamap_fragment>`);
    };
  }
  const ground=(x:number,z:number)=>{
    const a=center+(x-cx)/2,c=center+(z-cz)/2;
    const i=Math.floor(a),j=Math.floor(c),k=i+j*width;
    const u=a-i,v=c-j;
    return sea+(u+v<=1?values[k]*(1-u-v)+values[k+1]*u+values[k+width]*v:
      values[k+width+1]*(u+v-1)+values[k+width]*(1-u)+values[k+1]*(1-v));
  };
  const cover=(x:number,z:number)=>lawnCover(b.id,x-cx,z-cz)*fade((ground(x,z)-sea-deck+.24)/.24);
  // Align every field edge with the renderer's 8 m cells. Fill the closest
  // quadrant first and amortize surface sampling while the player approaches.
  const midX=Math.round(cx/8)*8,midZ=Math.round(cz/8)*8;
  const pending=[[-120,-80],[0,-80],[-120,0],[0,0]];
  b.animate.push(()=>{
    if(!pending.length)return;
    const [x,,z]=b.viewer;
    const distance=([u,v]:number[])=>(u+60-x)**2+(v+40-z)**2;
    pending.sort((a,c)=>distance(c)-distance(a));
    const [u,v]=pending.pop()!,px=midX+u,pz=midZ+v;
    b.cleanup.push(service.addIslandMeadow(scene,{min:[px,pz],max:[px+120,pz+80]},ground,cover,b.id===palace?3400:2700));
  });
}
