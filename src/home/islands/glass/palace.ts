import {Build} from './build';
import layout from './layout.json';
import {mountPalace} from './exhibition';

export function palaceHall(b:Build){
  for(const [x,y,z,w,h,d] of layout.boxes)b.hit(x,y,z,w,h,d);
  for(const [z,end,a,c,w] of layout.stairs)b.floor(0,a,(z+end)*.5,w,end-z,(c-a)/(end-z));
  if(typeof document!=='undefined')mountPalace(b);
}
