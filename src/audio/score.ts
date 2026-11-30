/** Scale degrees 1–9, with 0 for a rest. Spaces divide the eight handwritten bars. */
export type Island = 'home' | 'cangque' | 'atlantis' | 'four-harbors';
export type Instrument = 'flute' | 'reed' | 'guitar' | 'harp' | 'keys' | 'mallet' | 'bass' | 'wood';
export interface Tune {
  title: string; root: number; bpm: number; beats: number;
  lead: Instrument; backing: Instrument; a: string; b: string; chords: string;
}
function tune(title: string, root: number, bpm: number, beats: number, lead: Instrument, backing: Instrument,
  a: string, b: string, chords: string): Tune {
  return {title, root, bpm, beats, lead, backing, a, b, chords};
}
export const songbook: Record<Island, Tune[]> = {
  home: [
    tune('早安，凝露港',60,94,4,'flute','guitar','0356 5532 3135 622 0456 8635 2432 311','6898 653 5785 322 1468 6532 2357 811','16452451'),
    tune('风车转过草坡',62,99,4,'mallet','guitar','5153 6023 4356 522 6468 753 2027 811','368 8965 3431 255 6846 5753 2467 855','16254651'),
    tune('柳岸晚归',55,78,3,'keys','guitar','35 653 21 255 46 531 232 11','58 986 535 32 146 653 27 81','16254551'),
  ],
  cangque: [
    tune('南港新晴',62,90,4,'flute','harp','0565 321 3556 522 6865 312 2352 11','68 9865 3532 255 568 8653 2567 811','16154651'),
    tune('穿过青瓦巷',57,96,4,'harp','mallet','3035 6021 2023 525 6568 5031 2325 311','858 6598 3565 202 146 8635 2575 81','16254651'),
    tune('山上有风',60,76,3,'flute','harp','05 83 65 32 46 51 23 11','58 98 656 35 46 853 25 81','13654551'),
  ],
  atlantis: [
    tune('环渠散步',65,90,3,'keys','harp','321 535 686 52 432 65 232 11','58 976 856 32 468 653 257 81','13654651'),
    tune('水晶花园',60,80,4,'harp','keys','038 753 246 53 068 963 275 811','5689 865 357 232 468 8653 2752 311','13254651'),
    tune('潮光漫游',58,85,4,'mallet','harp','0135 653 2026 752 4146 531 2352 11','898 6535 3685 322 648 953 275 81','16254651'),
  ],
  'four-harbors': [
    tune('东钟港的早班船',58,91,3,'reed','guitar','153 665 234 52 468 531 275 11','58 987 656 32 146 853 257 81','16254651'),
    tune('过桥去赶集',60,100,4,'reed','mallet','3053 6806 2432 525 4146 653 2527 811','5898 6563 3575 302 4686 8531 2357 811','16254651'),
    tune('穹厅午后',55,78,3,'reed','keys','53 71 68 52 46 31 27 11','38 97 85 32 648 653 25 81','13654551'),
  ],
};
export interface Note {beat: number; duration: number; midi: number; voice: Instrument; level: number; pan: number}
const major = [0,2,4,5,7,9,11];
function pitch(root: number, degree: number) {
  const i = degree-1;
  return root + major[i % 7] + 12*Math.floor(i/7);
}
const rhythms: Record<number,number[][]> = {
  1:[[1]], 2:[[.67,.33],[.5,.5],[.75,.25]], 3:[[.375,.125,.5],[.5,.25,.25],[.25,.25,.5]],
  4:[[.375,.125,.25,.25],[.25,.25,.375,.125],[.25,.125,.125,.5]],
};
/** Six eight-bar phrases. The middle section hands the melody to the accompanying instrument. */
export function arrange(song: Tune): Note[] {
  const notes: Note[] = [];
  const sections = [song.a,song.a,song.b,song.b,song.a,song.b];
  for (const [section, phrase] of sections.entries()) {
    phrase.split(' ').forEach((bar,i) => {
      const start = (section*8+i)*song.beats, chord = Number(song.chords[i]);
      const last = section===5 && i===7;
      const degrees = last ? '1' : bar;
      const rhythm = rhythms[degrees.length][(i+section)%rhythms[degrees.length].length];
      let offset=0;
      for (const [j, d] of [...degrees].entries()) {
        const dur=rhythm[j]*song.beats;
        if(d!=='0') notes.push({beat:start+offset,duration:dur*(last?.96:.87),midi:pitch(song.root,+d),
          voice:section===3?song.backing:song.lead,level:j===0?.22:.187,pan:-.09});
        offset+=dur;
      }
      notes.push({beat:start,duration:last?2.5:1.1,midi:pitch(song.root-24,chord),voice:'bass',level:.14,pan:0});
      const backing = section===3?song.lead:song.backing;
      const pattern = song.beats===3 ? [0,2,4,2] : [0,4,2,4,7,4];
      const ticks = song.beats===3 ? [0,1,2,2.5] : [0,.75,1.5,2,2.75,3.5];
      pattern.forEach((interval,j)=>{
        if((last&&j>2)||(section===0&&j%2===1&&i<4))return;
        notes.push({beat:start+ticks[j]+.025,duration:last?Math.min(1.2,song.beats-ticks[j]-.05):.62,midi:pitch(song.root-12,chord+interval),
          voice:backing,level:j%2?.071:.086,pan:.30});
      });
      if(section!==0 && !last && song.bpm>=85){
        notes.push({beat:start+1.015,duration:.15,midi:52,voice:'wood',level:.059,pan:-.3});
        if(song.beats===4)notes.push({beat:start+3.02,duration:.12,midi:57,voice:'wood',level:.046,pan:-.24});
      }
      if((section===1||section===4)&&i%2===1&&!last){
        notes.push({beat:start+song.beats-.65,duration:.54,midi:pitch(song.root,chord+2),voice:'keys',level:.075,pan:.22});
      }
    });
  }
  return notes.sort((a,b)=>a.beat-b.beat);
}
export const tuneSeconds = (song:Tune) => 48*song.beats*60/song.bpm;
