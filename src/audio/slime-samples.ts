import {accent,warmAccents} from './journal';
import {loadRecording,playRecording} from './recordings';

const clips={
  jump:'jump-jelly.ogg',land:'landing.ogg',splash:'water-in.ogg',dodge:null,
  shot:'shot.ogg',combatCast:'attack.ogg',combatHit:'hit.mp3',
  combatHeavy:'smash.ogg',combatReaction:'magic.mp3',
} as const;
export type SlimeCue=keyof typeof clips;
export const isSlimeCue=(key:string):key is SlimeCue=>Object.hasOwn(clips,key);
export function warmSlimeSamples(ctx:AudioContext){
  warmAccents(ctx);
  for(const name of ['adhesion','release'])void loadRecording(ctx,'close/'+name+'.ogg');
  for(const name of [...Object.values(clips),'ue-crawl.ogg','water-loop.ogg'])
    if(name)void loadRecording(ctx,'slime/'+name);
}
export function playSlimeSample(ctx:AudioContext,out:AudioNode,cue:SlimeCue,strength=1){
  if(cue==='dodge'){accent(ctx,out,'dash',strength);return;}
  const level=cue==='combatHit'?.58:cue==='combatHeavy'?.78:.92;
  playRecording(ctx,out,'slime/'+clips[cue],level*strength);
}
