import * as T from 'three';
import {trees} from '../zones/kit';
import type {ZoneContext} from '../zones/types';
import type {ExpandedTile} from '../life/state';
import {collectTerritoryRects,combinedHeightWithRects} from '../world/island-coast';
import {sportLand,sportsGroundHeight} from '../world/expansion';
import {rng} from '../templates/random';
import {SEA_LEVEL} from './layout';
import {eastTrailZ,sportsTrailWear} from './sports-trails';
import {timberFence} from './preserve-trails';
import type {Court} from './sports-park';
import type {Box} from '../slime/types';
import type {MeadowArea} from './foliage/meadow-field';

export function plantSportsLandscape(ctx:any,tiles:ExpandedTile[],courts:Court[],boxes:Box[]){
  const [park,...causeways]=sportLand(tiles),origin=park.minX;
  const territory=collectTerritoryRects(tiles);
  const others=territory.filter(r=>!r.sports);
  const sports=[park,...causeways];
  const within=(r:typeof park,x:number,z:number)=>x>=r.minX&&x<r.maxX&&z>=r.minZ&&z<r.maxZ;
  const ground=(x:number,z:number)=>sports.some(r=>within(r,x,z))?sportsGroundHeight(x,z):combinedHeightWithRects(x,z,territory);
  const cover=(x:number,z:number)=>{
    if(others.some(r=>within(r,x,z))||courts.some(c=>Math.abs(x-c.x)<c.w/2+.48&&Math.abs(z-c.z)<c.d/2+.48))return 0;
    const dry=T.MathUtils.smoothstep(ground(x,z),SEA_LEVEL+.30,SEA_LEVEL+.76);
    const verge=1-T.MathUtils.smoothstep(sportsTrailWear(origin,x,z),.07,.48);
    const drift=.85+.15*Math.sin(x*.47+Math.sin(z*.22))*Math.cos(z*.29);
    return dry*verge*drift;
  };
  const meadow=(x0:number,z0:number,x1:number,z1:number,flowers:number)=>{
    const area:MeadowArea={min:[x0,z0],max:[x1,z1]};
    ctx.grassField.addLandscapeMeadow(ctx.scene,area,ground,cover,flowers);
  };
  // Separate the four verges of the football pitch. Its entire centre is already mown.
  meadow(origin,20,origin+40,152,4300);
  meadow(origin+40,20,park.maxX+10,44,2300);
  meadow(origin+40,128,park.maxX+10,152,2200);
  meadow(park.maxX-1,44,park.maxX+10,128,1100);
  for(const r of causeways)meadow(r.minX,30,r.maxX,86,2000);
  // Dry shelves alongside the approach and the western boundary of a relocated park.
  if(origin>31){
    for(const [a,b] of [[20,30],[86,152]])meadow(origin-10,a,origin,b,680);
    if(!causeways.some(r=>r.maxX===origin))meadow(origin-10,30,origin,86,750);
  }
  const runs:[number,number][][]=[];
  function rail(start:number,end:number,side:number){
    const n=Math.max(2,Math.round((end-start)/2.3));
    const run:[number,number][]=[];
    for(let i=0;i<=n;i++){
      const x=start+(end-start)*i/n, slope=(eastTrailZ(x+.1)-eastTrailZ(x-.1))/.2;
      const offset=side*2.14/Math.hypot(1,slope);
      run.push([x-offset*slope,eastTrailZ(x)+offset]);
    }
    runs.push(run);
  }
  for(const r of causeways){rail(r.minX+2,r.minX+14,-1);rail(r.minX+19,r.maxX-3,1);}
  rail(origin+1.7,origin+12,1);rail(origin+24,origin+34,-1);
  const railings=timberFence('东岸步道木栏','east-shore-timber',runs,sportsGroundHeight);
  ctx.scene.add(railings.root);boxes.push(...railings.boxes);

  const groves:[number,number,number][]=[
    [4,40,1.12],[8,37,.86],[32,33,1.08],[35,36,.84],[7,53,.94],[32,54,.82],
    [43,36,1.20],[49,38,.91],[75,33,.99],[83,37,1.18],[125,35,1.08],[132,38,.92],
    [49,136,1.15],[55,133,.92],[89,138,1.16],[96,135,.82],[149,136,1.09]
  ].map(([u,z,s])=>[origin+u,z,s]);
  for(const r of causeways)groves.push([r.minX+9,53,.88],[r.maxX-9,63.4,.78]);
  const zone={T,ctx,ground:sportsGroundHeight,toon:ctx.mats.toon,rand:rng('east-shore-groves').next} as ZoneContext;
  const canopy=trees(zone,groves,[0x6fa159,0x99b25e,0x559865]);canopy.name='东岸岸树';ctx.scene.add(canopy);
  for(const [x,z,size] of groves){
    const y=sportsGroundHeight(x,z),r=.16*size;
    boxes.push({name:'东岸树干',min:[x-r,y,z-r],max:[x+r,y+2.3*size,z+r],camera:false});
  }
}
