import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {bindSportSite,sportLand,sportsGroundHeight} from '../world/expansion';
import {ensureHome,type LifeData,type PlacedProp} from '../life/state';
import {sportsLog,sportsNames,type Sport} from '../life/sports';
import type {FluidVolume,GroundSurface} from '../slime/world';
import type {Box,Vec} from '../slime/types';
import type {Interactable} from '../zones/types';
import {signpost} from '../zones/kit';
import {inland} from '../world/map';
import {valleyWater} from '../zones/lake-water';
import shapes from './sports-collision.json';
import {courtContact,isPoolRamp} from './sports-contact';
import {paintSideline} from './sports-mural';
import {meadowGroundMaterial,sampleInlandGrassColor} from '../world/terrain-mesh';
import {sportsTrailWear} from './sports-trails';
import {plantSportsLandscape} from './sports-landscape';
import {climateMaterial} from './climate-material';

export interface Court {sport:Sport;x:number;z:number;y:number;w:number;d:number;gate:Vec}
const layouts:[Sport,number,number,number,number][]=[
  ['badminton',20,46,19.6,12.8],['basketball',20,75,36,22.4],
  ['tennis',20,102,35,20.8],['swim',20,128,33.4,23.8],['football',100,86,119,85]
];

/** The five floating lane lines and the submerged parts of the ladder and stair rails. */
export function poolFittingBoxes({x,y,z}:Pick<Court,'x'|'y'|'z'>):Box[] {
  const box=(name:string,min:Vec,max:Vec):Box=>({
    name:`sport-swim-${name}`,min:[x+min[0],y+min[1],z+min[2]],max:[x+max[0],y+max[1],z+max[2]],
    walkable:false,climbable:false,camera:false,
  });
  const boxes=[-5,-2.5,0,2.5,5].map(lane=>box('LaneRope',[-12.494,-.217,lane-.083],[12.494,-.073,lane+.083]));
  for(const [center,side] of [[-5.4,-1],[6.1,1]] as const){
    const pz=side*7.35;
    for(const px of [center-.3,center+.3]){
      const rail=box('LadderRail',[px-.034,-1.23,pz-.034],[px+.034,.38,pz+.034]);
      if(px<center)rail.ladder={x:x+center,z:z+pz,out:side===1?-1:1,halfWidth:.34,bottom:y-.312,top:y,landingZ:z+side*7.92,pool:true};
      boxes.push(rail);
    }
  }
  for(const px of [7.58,10.12])for(const [pz,floor] of [[-7.5,-1.6],[-9,-.8],[-10.5,0]]){
    boxes.push(box('StairRail',[px-.04,floor,pz-.039],[px+.04,floor+.9,pz+.039]));
  }
  return boxes;
}

export class SportsPark {
  courts:Court[]=[];
  boxes:Box[]=[];
  surfaces:GroundSurface[]=[];
  fluids:FluidVolume[]=[];
  footprints:PlacedProp[]=[];
  spots:Interactable[]=[];
  ready:Promise<unknown>;
  constructor(ctx:any,life:LifeData,enter:(c:Court)=>void){
    const home=ensureHome(life),log=sportsLog(life);
    log.site=bindSportSite(home.expansions,log.site,[...home.placed,...home.trees,...home.paving,...(home.voxels??[])]);
    const lands=sportLand(home.expansions),ox=lands[0].minX,loader=new GLTFLoader();
    const signs={T,ground:sportsGroundHeight,toon:ctx.mats.toon} as any;
    const approach=signpost({...signs,ground:inland},28,58.9,-Math.PI/2,'东岸运动公园');
    ctx.scene.add(approach);
    ctx.scene.add(signpost({...signs,ground:inland},5.8,53.8,-.45,'运动公园 →'));
    const loads:Promise<unknown>[]=[];
    for(const [sport,dx,z,w,d] of layouts){
      const x=ox+dx,y=.79,gate:Vec=sport==='football'?[x-w/2-1,y,58.5]:[x,y,z+(sport==='badminton'?1:-1)*(d/2+1.2)];
      const court={sport,x,y,z,w,d,gate};this.courts.push(court);
      this.footprints.push({id:'native-sports-'+sport,itemId:'build-huizhou',x,y,z,yaw:0,scale:1,nativeFootprint:{name:sportsNames[sport],width:w,depth:d}});
      const sign=signpost(signs,gate[0],gate[2],sport==='football'?-Math.PI/2:0,sportsNames[sport]);
      ctx.scene.add(sign);
      this.spots.push({id:'sports-'+sport,position:gate,radius:4,prompt:()=>({title:sportsNames[sport]+' · 邀请比赛',sub:'F 挑选队友和对手'}),act:()=>enter(court)});
      this.boxes.push(...courtContact(court));
      if(sport==='swim')for(const row of shapes.swim){
        const [group,...coords]=row,[a,b,c,e,f,g]=coords.map(Number);
        if(group==='WaterVolume'){
          this.fluids.push({min:[x+a,z+c],max:[x+e,z+g],level:y+f,sink:.16});continue;
        }
        // The source includes a sloping convex hull in the recessed pool stairs.
        if(isPoolRamp(String(group),e-a,g-c,f-b)){
          this.surfaces.push({min:[x+a,z+c],max:[x+e,z+g],height:y,slope:[0,-1.6/(g-c)]});continue;
        }
      }
      loads.push(loader.loadAsync('/models/sports/'+sport+'.glb').then(async ({scene})=>{
        scene.name='sport-'+sport;scene.position.set(x,y,z);
        scene.traverse(o=>{
          if(!(o instanceof T.Mesh))return;
          o.castShadow=true;o.receiveShadow=true;
          if(o.material instanceof T.MeshStandardMaterial && o.material.name.startsWith('Painted floor ') && o.material.map){
            // Paint receives the goals' and stands' shadows. The solid plinth
            // underneath casts the silhouette; a second flat caster self-shadows.
            o.castShadow=false;
            if(o.material.name==='Painted floor 0')climateMaterial(o.material,'court');
            o.material.map.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy());
          }
          if(/_Water$|_MatchBall$/.test(o.name))o.visible=false;
          if(o.name.endsWith('_SurfaceDetails')) {
            const geo=o.geometry,pos=geo.attributes.position,index=geo.index,kept:number[]=[];
            for(let i=0;i<(index?.count??pos.count);i+=3){
              const tri=[0,1,2].map(j=>index?index.getX(i+j):i+j);
              if(!tri.every(j=>Math.abs(pos.getY(j)+.146)<.0001||Math.abs(pos.getY(j)+.147)<.0001))kept.push(...tri);
            }
            geo.setIndex(kept);
          }
        });
        if(sport==='basketball')await paintSideline(scene,ctx.renderer.capabilities.getMaxAnisotropy());
        ctx.scene.add(scene);
      }));
    }
    const pool=this.courts.find(c=>c.sport==='swim')!;
    this.boxes.push(...poolFittingBoxes(pool));
    const basin={minX:pool.x-12.65,maxX:pool.x+12.65,minZ:pool.z-10.55,maxZ:pool.z+7.65};
    const stairSurfaces=this.surfaces.splice(0);
    const vertices:number[]=[],colors:number[]=[],indices:number[]=[],splats:number[]=[];
    const split=(lo:number,hi:number,extra:number[])=>Array.from(new Set([lo,hi,...extra.filter(v=>v>lo&&v<hi),...Array.from({length:Math.floor(hi-lo)},(_,i)=>lo+i+1)])).sort((a,b)=>a-b);
    const tint=new T.Color(),scratch=new T.Color();
    for(const r of lands){
      const xs=split(r.minX,r.maxX,[basin.minX,basin.maxX]),zs=split(r.minZ,r.maxZ,[basin.minZ,basin.maxZ]);
      const start=vertices.length/3;
      for(const z of zs)for(const x of xs){
        const wear=sportsTrailWear(ox,x,z);
        sampleInlandGrassColor(x,z,tint,scratch);
        vertices.push(x,sportsGroundHeight(x,z),z);colors.push(tint.r,tint.g,tint.b);splats.push(-.85*wear,0);
      }
      for(let j=1;j<zs.length;j++)for(let i=1;i<xs.length;i++){
        const cx=(xs[i-1]+xs[i])/2,cz=(zs[j-1]+zs[j])/2;
        if(cx>basin.minX&&cx<basin.maxX&&cz>basin.minZ&&cz<basin.maxZ)continue;
        const top=start+(j-1)*xs.length+i-1,bottom=top+xs.length;
        indices.push(top,bottom,top+1,bottom,bottom+1,top+1);
      }
      this.surfaces.push({min:[r.minX,r.minZ],max:[r.maxX,r.maxZ],height:0,grid:{
        width:Math.round(r.maxX-r.minX)+1,height:Math.round(r.maxZ-r.minZ)+1,
        values:Array.from({length:(r.maxX-r.minX+1)*(r.maxZ-r.minZ+1)},(_,i)=>sportsGroundHeight(r.minX+i%(r.maxX-r.minX+1),r.minZ+Math.floor(i/(r.maxX-r.minX+1))))
      }});
    }
    this.surfaces.push({min:[basin.minX,basin.minZ],max:[basin.maxX,basin.maxZ],height:pool.y-1.65},...stairSurfaces);
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('aSplat',new T.Float32BufferAttribute(splats,2));geo.setIndex(indices);geo.computeVertexNormals();
    const turf=new T.Mesh(geo,meadowGroundMaterial(ctx));turf.name='运动公园草坪与步道';turf.receiveShadow=true;ctx.scene.add(turf);
    plantSportsLandscape(ctx,home.expansions,this.courts,this.boxes);
    for(const f of this.fluids){
      const w=f.max[0]-f.min[0],d=f.max[1]-f.min[1];
      const geometry=new T.PlaneGeometry(w,d),pos=geometry.attributes.position,depths:number[]=[];
      const z=(f.max[1]+f.min[1])/2;
      for(let i=0;i<pos.count;i++){
        const localZ=z-pos.getY(i)-pool.z;
        const floor=localZ< -7.5?pool.y-(localZ+10.5)*1.6/3:pool.y-1.6;
        depths.push(f.level-floor);
      }
      geometry.setAttribute('aBedDepth',new T.Float32BufferAttribute(depths,1));
      const water=valleyWater(ctx,geometry,(f.max[0]+f.min[0])/2,f.level,z,.025,.015,{mappedBed:true,calm:.82,minReflect:.14,shoreFoam:0});
      water.name='sports-pool-water';ctx.scene.add(water);
    }
    this.ready=Promise.all(loads);
  }
}
