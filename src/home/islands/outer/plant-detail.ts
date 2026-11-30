export type PlantLevel=0|1|2|3;

/** Distance in metres along the ground. Keep a 10 m band around each handoff. */
export function plantLevel(distance:number,quality:number,previous?:PlantLevel):PlantLevel{
  const ranges=quality>=.65?[75,165,260]:quality>=.6?[55,140,225]:quality>=.45?[0,60,170]:[0,0,0];
  for(let level=0;level<ranges.length;level++){
    if(!ranges[level])continue;
    const margin=previous===undefined?0:previous<=level?5:-5;
    if(distance<ranges[level]+margin)return level as PlantLevel;
  }
  return 3;
}
