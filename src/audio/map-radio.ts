import type {Island} from './score';
import type {Song} from './journal';

type List=readonly string[];
type ShuffleScene=Exclude<Island,'home'>|Song;
const scores:Record<ShuffleScene,List>={
  cangque:['jade','mist','lotus','river'],
  atlantis:['reef','lagoon','abyss','prism'],
  'four-harbors':['harbor','canal','sail','lantern'],
  palace:['prism','aurora','reef','library'],
  cliff:['cliff','terrace','harbor','zephyr'],
  flight:['glide','zephyr','orbit'],
  ocean:['sail','harbor','coast','glide'],
  deep:['abyss','reef','lagoon'],
  atlas:['library','glide','sail'],
  stars:['orbit','nova','aurora'],
  story:['library','orchard','zephyr'],
  grove:['play','orchard','cliff'],
  pursuit:['chase','storm','magma'],
  tempest:['storm','chase','magma'],
};
export const atlasScores:Record<string,List>={
  japan:['japan','kyoto','mist'],egypt:['egypt','dunes','crater'],
  iceland:['iceland','frost','aurora'],brazil:['brazil','coast','palms'],
  usa:['prairie','swing','coast'],india:['india','monsoon','terrace'],
  australia:['australia','coast','sail'],kenya:['kenya','savanna','crater'],
  china:['jade','capital','lotus','mist'],france:['france','terrace','cliff'],
  italy:['italy','terrace','harbor'],peru:['peru','zephyr','crater'],
  switzerland:['switzerland','meadow','frost'],greece:['greece','terrace','sail'],
  turkey:['turkey','dunes','canal'],mexico:['mexico','terrace','coast'],
  beijing:['capital','jade','canal'],shanghai:['bund','swing','neon'],
  guangzhou:['lantern','canal','lotus'],nanjing:['lotus','capital','mist'],
  jinan:['jade','lotus','river'],hangzhou:['lotus','mist','jade'],
  chongqing:['river','canal','neon'],shenzhen:['neon','lantern','coast'],
  'united-kingdom':['britain','meadow','cliff'],spain:['spain','terrace','coast'],
  morocco:['morocco','dunes','crater'],norway:['norway','frost','iceland'],
  uae:['dunes','neon','crater'],thailand:['thai','palms','lagoon'],
  indonesia:['bali','palms','sail'],'new-zealand':['australia','meadow','glide'],
  'new-york':['swing','neon','bund'],chicago:['swing','bayou','neon'],
  miami:['coast','brazil','palms'],'new-orleans':['bayou','swing','harbor'],
  'las-vegas':['neon','swing','crater'],'los-angeles':['coast','neon','prairie'],
  'san-francisco':['coast','sail','swing'],seattle:['swing','prairie','sail'],
};
export const planetScores:List[]=[
  ['orchard','meadow','play'],['jade','mist','lotus'],['lagoon','sail','palms'],
  ['frost','aurora','iceland'],['magma','crater','dunes'],['orbit','nova','prism'],
];

export function playlist(song:ShuffleScene,place=''):List {
  if(song==='atlas')return atlasScores[place.split('/').pop()!]??scores.atlas;
  if(song==='stars'&&place)return planetScores[Number(place.split('/')[0])]??scores.stars;
  return scores[song];
}

// Start every new destination with its original master. Play the rest without
// replacement and avoid repeating the last track at a cycle boundary.
export class Rotation {
  private remaining:string[]=[];
  current?:string;
  constructor(private tracks:List){}
  next(){
    if(!this.remaining.length)this.remaining=[...this.tracks];
    const eligible=this.remaining.filter(k=>k!==this.current);
    const choice=eligible[Math.floor(Math.random()*eligible.length)]??this.remaining[0];
    this.remaining.splice(this.remaining.indexOf(choice),1);
    return this.current=choice;
  }
  source(original:string){
    return this.current?'./audio/variations/'+this.current+'.ogg':original;
  }
}
