import type {Island} from './score';
export const islandTracks:Record<Island,string>={
  home:new URL('./凝露.m4a',import.meta.url).href,
  cangque:new URL('./仓.m4a',import.meta.url).href,
  atlantis:new URL('./亚特兰蒂斯.m4a',import.meta.url).href,
  'four-harbors':new URL('./四津.m4a',import.meta.url).href,
};
// The original home recording is -11.4 LUFS. Both new pieces and the other
// island masters are already near -22 LUFS, before the player's music slider.
export const trackGain:Record<Island,number>={home:.295,cangque:1,atlantis:1,'four-harbors':1};
export const homeTracks = [
  islandTracks.home,
  new URL('./凝露-廊下晴光.m4a',import.meta.url).href,
  new URL('./凝露-归港灯火.m4a',import.meta.url).href,
] as const;

// Use the same undefined state as Rotation for the original and for error recovery.
export class HomeRotation {
  current?:string;
  next(){
    const previous=this.current??islandTracks.home;
    const index=homeTracks.findIndex(url=>url===previous);
    this.current=homeTracks[index+1]; // Past the last piece, resume the original.
  }
  source(original:string){return this.current??original;}
}
