import type {Boss} from './book';

type Rank=1|2|3|4|5;
// Rate the encounter itself. A visitor never inherits the host's rating.
export const ranks:Record<Boss,Rank>={
  mantis:2,cangque:2,atlantis:3,'four-harbors':3,'crystal-palace':3,'cliff-house':4,
  sun:1,jade:2,ice:3,daisy:1,wheat:1,clover:1,honey:2,jiangnan:2,bamboo:2,sakura:1,
  ginkgo:2,aegean:2,coral:2,nile:3,travertine:2,salt:2,fjord:3,shroom:3,wisteria:2,whale:3,
  mercury:3,venus:3,mars:3,io:3,jupiter:4,saturn:3,uranus:3,neptune:4,pluto:4,dream:4,
  beijing:3,chongqing:3,guangzhou:2,hangzhou:1,jinan:2,nanjing:2,shanghai:3,shenzhen:3,
  chicago:3,'las-vegas':3,'los-angeles':2,miami:1,'new-orleans':3,'new-york':3,'san-francisco':2,seattle:2,
  australia:3,brazil:3,egypt:3,iceland:4,india:3,japan:2,kenya:3,usa:3,
  china:3,france:2,greece:2,italy:2,mexico:3,peru:4,switzerland:2,turkey:3,
  indonesia:3,morocco:2,'new-zealand':2,norway:4,spain:2,thailand:1,uae:3,'united-kingdom':3,
  sandbar:1,cape:2,atoll:3,
  whitehart:3,coalbear:4,snowwolf:4,sablecat:3,eboncrest:4,basalt:4,sunhood:4,jadeback:3,
  riftjaw:4,bellstone:4,nightstar:5,tidalhydra:5,cloudwarden:5,glassoracle:5,dunemason:4,reedmask:4,
};
const tiers={
  1:{hp:2650,scout:310,damage:.62,recovery:1.48},
  2:{hp:3500,scout:415,damage:.82,recovery:1.2},
  3:{hp:4300,scout:510,damage:1,recovery:1},
  4:{hp:5250,scout:575,damage:1.15,recovery:.86},
  5:{hp:6300,scout:640,damage:1.28,recovery:.8},
};
export const tuning=(boss:Boss)=>tiers[ranks[boss]];
export const stars=(boss:Boss)=>'★'.repeat(ranks[boss]);
export function phaseOf(boss:Boss,ratio:number){
  if(ratio<.4)return 'rage';
  return ranks[boss]===5&&ratio<.7?'chain':'normal';
}
export function patternOf(boss:Boss,phase:ReturnType<typeof phaseOf>,ranged:boolean){
  if(phase==='rage')return ranks[boss]===5?[6,5,1,3,6,2,4]:[6,3,4,2,5,1];
  if(phase==='chain')return [4,3,1,5,3,2];
  return ranged?[4,1,5,2,3,0]:[3,0,1,4,2,5];
}
