import {spawnSync} from 'node:child_process';
import {collectTerritoryRects,combinedHeightWithRects} from '../src/world/island-coast';
import {lakeEdge,pathDistance,WORLD} from '../src/world/map';
import {riverLevel,valleyHeight} from '../src/home/waterway';
import {eastTrailZ,sportsTrailWear} from '../src/home/sports-trails';
import {bindSportSite,sportLand} from '../src/world/expansion';

const tiles=[];bindSportSite(tiles);const rects=collectTerritoryRects(tiles),origin=sportLand(tiles)[0].minX;
const width=640,height=660,pixels=Buffer.alloc(width*height*3);
for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=i-300,z=j-140,h=combinedHeightWithRects(x,z,rects);
  const water=h<-.38||lakeEdge(x,z)<.98||(x>-30&&x<31&&z>-31&&z<30&&valleyHeight(x,z)<riverLevel);
  const trail=pathDistance(x,z)<1.7||Math.abs(z-eastTrailZ(x))<1.3&&x>4&&x<origin+39||sportsTrailWear(origin,x,z)>.35;
  const color=water?[105,157,160]:h<.12?[219,204,163]:trail?[217,191,146]:x<WORLD.min[0]+70&&z>30?[155,177,143]:[187,200,160];
  const relief=water?Math.max(-19,h*.4):Math.min(14,h*.87);
  color.forEach((c,k)=>pixels[(j*width+i)*3+k]=Math.max(0,Math.min(255,c+relief)));
}
const dst='src/home/people/map-home.webp';
const job=spawnSync('python',['-c','import sys;from PIL import Image;Image.frombytes("RGB",(640,660),sys.stdin.buffer.read()).save(sys.argv[1],quality=92)',dst],{input:pixels});
if(job.status!==0)throw Error(job.stderr.toString());

