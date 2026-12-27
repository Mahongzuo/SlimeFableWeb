import {L} from '../i18n/locale';
import {HOUSE,houseRoom} from './ninglu-layout';

export const guests=[
  {id:'ranch-fox',name:L('紫藤赤狐','Wisteria fox'),mark:'🦊',dish:L('梅花酥','Plum pastry'),recipe:[0,2,1],song:[0,2,1,3,2]},
  {id:'ranch-red-panda',name:L('绒尾小熊猫','Red panda'),mark:'🐾',dish:L('竹叶糕','Bamboo cake'),recipe:[3,0,2],song:[1,0,1,3,4]},
  {id:'su-shi',name:L('苏轼','Su Shi'),mark:'竹',dish:L('桂花饼','Osmanthus cake'),recipe:[0,1,2],song:[0,1,2,4,3]},
  {id:'li-qingzhao',name:L('李清照','Li Qingzhao'),mark:'梅',dish:L('青梅团','Plum dumplings'),recipe:[3,2,1],song:[4,3,1,2,0]},
] as const;

export const rooms=[
  {id:'kitchen',name:L('厨房','Kitchen'),act:L('做点心','Make a treat'),x:-7.95,seat:-6.84,z:-6.7},
  {id:'dining',name:L('餐室','Dining room'),act:L('摆一桌茶点','Serve tea and treats'),x:-4.05,seat:-2.82,z:-6.6},
  {id:'salon',name:L('会客厅','Parlor'),act:L('玩一局潮汐牌','Play Tide Cards'),x:4.05,seat:3.02,z:-6.38},
  {id:'study',name:L('书房','Study'),act:L('翻看来客簿','Read the guestbook'),x:7.95,seat:6.94,z:-6.6},
  {id:'master',name:L('主卧','Bedroom'),act:L('挑一盏夜灯','Choose a night light'),x:-7.95,seat:-6.98,z:-6.54},
  {id:'guest',name:L('客房','Guest room'),act:L('安顿客人','Settle in for the night'),x:-4.05,seat:-3.04,z:-6.54},
  {id:'play',name:L('童房','Playroom'),act:L('翻花牌配对','Match blossom tiles'),x:4.05,seat:5.12,z:-6.54},
  {id:'music',name:L('琴房','Music room'),act:L('合奏五音','Play a duet'),x:7.95,seat:6.94,z:-6.25},
] as const;
export type Room=typeof rooms[number];
export type Guest=typeof guests[number];

export function visitRoom(p:readonly number[]){
  const floor=houseRoom(p[0],p[1],p[2]);
  if(floor!=='lower'&&floor!=='upper')return;
  const z=(p[2]-HOUSE.z)/HOUSE.scale,x=(p[0]-HOUSE.x)/HOUSE.scale;
  if(z> -3.82||z< -9||Math.abs(x)<2.24)return;
  return rooms.find((r,i)=>(i>=4)===(floor==='upper')&&Math.abs(r.x-x)<1.94);
}

export function shuffle<T>(values:T[]){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}

function smartOpponentDeck(tides: number[]): number[] {
  // Strategically pair higher cards with rising tides (+1) and lower cards with falling tides (-1),
  // prioritizing the double-value final round while keeping a little organic variance.
  const pool = [1, 2, 3, 4, 5];
  const order = [4, 0, 1, 2, 3];
  const out = new Array<number>(5);
  for (const idx of order) {
    const wantHigh = tides[idx] > 0;
    const pickIdx = wantHigh
      ? Math.max(0, pool.length - 1 - (Math.random() < 0.3 && pool.length > 1 ? 1 : 0))
      : Math.min(pool.length - 1, Math.random() < 0.3 && pool.length > 1 ? 1 : 0);
    out[idx] = pool.splice(pickIdx, 1)[0];
  }
  return out;
}

export class TideGame{
  readonly hand=[1,2,3,4,5];
  readonly tides=shuffle([1,1,-1,-1,Math.random()<.5?1:-1]);
  readonly opponent=smartOpponentDeck(this.tides);
  readonly rounds:{mine:number;theirs:number;gain:number}[]=[];
  mine=0;
  theirs=0;
  get turn(){return this.rounds.length;}
  get done(){return this.turn===5;}
  play(card:number){
    const index=this.hand.indexOf(card);
    if(index===-1||this.done)return false;
    const theirs=this.opponent[this.turn],delta=(card-theirs)*this.tides[this.turn];
    const gain=Math.sign(delta)*(this.turn===4?2:1);
    this.mine+=Math.max(0,gain);
    this.theirs+=Math.max(0,-gain);
    this.hand.splice(index,1);
    this.rounds.push({mine:card,theirs,gain});
    return true;
  }
}

export class Pairs{
  tiles=shuffle([0,1,2,3,0,1,2,3]);
  up:number[]=[];
  found=new Set<number>();
  moves=0;
  get done(){return this.found.size===this.tiles.length;}
  flip(i:number){
    if(this.found.has(i)||this.tiles[i]===undefined)return;
    if(this.up.length===2)this.up=[];
    if(this.up.includes(i))return;
    this.up.push(i);
    if(this.up.length===2){
      this.moves++;
      if(this.tiles[this.up[0]]===this.tiles[i]){
        this.up.forEach(n=>this.found.add(n));
        this.up=[];
      }
    }
  }
}
