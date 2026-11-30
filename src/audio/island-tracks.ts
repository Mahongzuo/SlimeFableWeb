import type {Island} from './score';
export const islandTracks:Record<Island,string>={
  home:new URL('./凝露.m4a',import.meta.url).href,
  cangque:new URL('./仓.m4a',import.meta.url).href,
  atlantis:new URL('./亚特兰蒂斯.m4a',import.meta.url).href,
  'four-harbors':new URL('./四津.m4a',import.meta.url).href,
};
// Playback trims put the four unchanged masters at about -22 LUFS before the music slider.
export const trackGain:Record<Island,number>={home:.295,cangque:.861,atlantis:.490,'four-harbors':1.641};
