import {sample,type JanuaryDefense} from './january-defense';

// Test every legal trio against the coming route. Prefer coverage of both
// streams over stacking towers at the first bend of the main lane.
export function aprilPlan(game:JanuaryDefense){
 const wave=game.wave+Number(game.phase==='interval'),lane=Math.floor(wave/2);
 const mixed=game.map.flow==='alternate'||game.map.theme==='station';
 const paths=mixed&&(wave%2||wave>=4)?[lane,lane===1?0:1]:[lane];
 const cover=paths.map(path=>game.map.pads.map(([x,z])=>{
   const track=game.tracks[path];
   let water=0,wind=0;
   for(let i=0;i<40;i++){
     const [u,v]=sample(track,track.total*(i+.5)/40,[0,0]),d=Math.hypot(x-u,z-v);
     if(d<3.1)water+=1;
     if(d<4.4)wind+=1;
   }
   return {water,wind};
 }));
 let best=-1,slots:number[]=[];
 for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)for(let c=0;c<6;c++){
   if(a===c||b===c)continue;
   const score=cover.map(row=>row[a].water+row[b].water+.63*row[c].wind);
   const value=score[0]+Math.min(...score)*1.4;
   if(value>best){best=value;slots=[a,b,c];}
 }
 return slots;
}
export function arrangeApril(game:JanuaryDefense){
 if(!game.spring||game.phase!=='setup'&&game.phase!=='interval')return;
 const slots=aprilPlan(game);
 game.towers.forEach((_,i)=>game.deploy(i,'remove'));
 slots.forEach((i,k)=>game.deploy(i,k===2?'wind':'water'));
 return slots;
}
