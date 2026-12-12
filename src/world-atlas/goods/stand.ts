import type {DistrictHome} from '../gameplay/home';
import {inside} from '../core/catalog';

export function findStand(district:DistrictHome,ox:number,oz:number,seed:number,occupied:readonly {x:number;z:number}[],
  allowed?:(x:number,y:number,z:number)=>boolean,clearance=24){
    const {t,data}=district;
    for(let i=0;i<1300;i++){
      const a=(i+seed*5)*2.399963,r=9+2.5*Math.sqrt(i)*Math.max(1,i/260);
      const x=ox+Math.cos(a)*r,z=oz+Math.sin(a)*r,y=t.height(x,z);
      if(!inside(t.r,x,z,5)||occupied.some(p=>Math.hypot(p.x-x,p.z-z)<clearance)||(allowed&&!allowed(x,y,z)))continue;
      if(t.sites.some(s=>s.p.kind!=='poi'&&Math.hypot(s.x-x,s.z-z)<8))continue;
      if(district.patches.some(p=>Math.hypot(p.position[0]-x,p.position[2]-z)<p.radius+3.4))continue;
      if(t.trees(x,z,2).length||data.home.placed.some(p=>Math.hypot(p.x-x,p.z-z)<8))continue;
      if([...t.extra,...t.activity].some(b=>x>b.min[0]-3&&x<b.max[0]+3&&z>b.min[2]-3&&z<b.max[2]+3))continue;
      const samples=[[x,z],[x+1.6,z],[x-1.6,z],[x,z+1.6],[x,z-1.6]];
      if(samples.some(([u,v])=>Math.abs(t.height(u,v)-y)>.5||(t.water(u,v)??-Infinity)>t.height(u,v)-.12||t.stage.world.surfaceHeight(t.r.i,u,v,1.4)>t.height(u,v)+.45))continue;
      const tops=samples.map(([u,v])=>t.top(u,v,t.height(u,v),850));
      if(Math.max(...tops)-Math.min(...tops)>.65||Math.max(...tops)>y+.6)continue;
      return [x,tops[0],z];
    }
  }
