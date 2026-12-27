import type {Vec} from '../../slime/types';
import type {PlacedProp} from '../../life/state';
import {zoneAt} from '../../world/map';

export const dist=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const catHabitat=(x:number,z:number)=>{
  const zone=zoneAt(x,z);
  return zone==='park'||zone==='forest';
};
export const moonlit=(hour:number)=>hour>=19||hour<6;

// One physical press, including when a key was already down on closing a menu.
export class Press {
  private held=false;
  read(down:boolean,enabled=true){
    const fresh=enabled&&down&&!this.held;
    this.held=down;
    return fresh;
  }
}

export class Track {
  points:Vec[]=[];
  constructor(readonly spacing:number,readonly limit:number){}
  add(p:Vec){
    const last=this.points.at(-1);
    if(last&&dist(last,p)<this.spacing)return false;
    this.points.push([...p]);
    if(this.points.length>this.limit)this.points.shift();
    return true;
  }
  reset(){this.points.length=0;}
  // A loop may include only part of a longer trail. Use the same area test
  // for the visual cue and for the actual join, keeping the approach intact.
  joinIndex(radius:number){
    const n=this.points.length;
    if(n<18)return -1;
    const tail=this.points[n-1];
    let closest=-1;
    for(let i=0;i<n-16;i++){
      const gap=dist(tail,this.points[i]);
      if(gap>radius)continue;
      // An out-and-back is a trail, not a circuit.
      let area=0;
      for(let j=i;j<n-1;j++){
        const [x,,z]=this.points[j],q=this.points[j+1];
        area+=(x-tail[0])*(q[2]-tail[2])-(z-tail[2])*(q[0]-tail[0]);
      }
      if(Math.abs(area)<5)continue;
      closest=i;radius=gap;
    }
    return closest;
  }
  closeLoop(){
    const i=this.joinIndex(.7);
    if(i<0)return false;
    this.points.splice(0,i);
    return true;
  }
}

export function bathParty(temp:number,site:PlacedProp,props:PlacedProp[]){
  const near=props.filter(p=>p!==site&&Math.hypot(p.x-site.x,p.z-site.z)<=6);
  const has=(...ids:string[])=>near.some(p=>ids.includes(p.itemId));
  return {duck:temp===0||has('waterside-lily','waterside-reeds'),
    rabbit:has('facility-flowerbed','nature-fern','nature-bonsai'),
    cat:temp===2||has('nature-bamboo','nature-willow','pack-pavilion'),
    bird:has('poi-beehive','nature-wisteria','pack-ginkgo','nature-palm')};
}
