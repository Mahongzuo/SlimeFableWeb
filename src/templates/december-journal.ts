// In catalog gate order. Miniature props and exhibitions are fictional.
export const decemberSettings={
 press:'study',library:'study',chime:'hall',reel:'hall',lens:'hall',
 tower:'town',lantern:'grove',cedar:'grove',ice:'ice',beacon:'river',
 sail:'river',rail:'ridge',tram:'town',alpine:'ridge',polar:'ice',
 orb:'stars',dish:'stars',rocket:'stars',probe:'stars',scope:'ridge'
} as const;
export type Exhibit=keyof typeof decemberSettings;
export const decemberPages:Exhibit[][]=[
 ['press','polar','probe','alpine','chime','beacon'],
 ['tower','library','rocket','probe','tram','probe'],
 ['lens','tower','rail','rocket','rail','dish'],
 ['lantern','probe','orb','lens','press','probe'],
 ['sail','reel','tower','lantern','rocket','polar'],
 ['cedar','chime','probe','rail','tower','tower'],
 ['library','orb','rocket','rocket','dish','orb'],
 ['dish','sail','ice','rail','tower','library'],
 ['library','press','alpine','rocket','sail','reel'],
 ['cedar','chime','dish','cedar','rocket','press'],
 ['sail','lens','probe','sail','rail','lantern'],
 ['chime','beacon','beacon','cedar','rocket','dish'],
 ['cedar','beacon','orb','probe','alpine','orb'],
 ['lantern','polar','probe','sail','rocket','lens'],
 ['chime','probe','probe','beacon','rocket','orb'],
 ['press','library','orb','rail','dish','probe'],
 ['sail','alpine','probe','scope','beacon','lantern'],
 ['beacon','dish','tower','probe','chime','orb'],
 ['lens','tower','library','chime','dish','scope'],
 ['sail','chime','rocket','beacon','lens','alpine'],
 ['beacon','orb','probe','probe','scope','reel'],
 ['lantern','chime','rocket','orb','press','library'],
 ['sail','lens','alpine','probe','rail','alpine'],
 ['library','orb','beacon','sail','polar','rocket'],
 ['press','dish','alpine','rail','rocket','cedar'],
 ['press','lens','rail','rail','tram','chime'],
 ['sail','beacon','rocket','orb','dish','scope'],
 ['reel','reel','rail','alpine','ice','press'],
 ['library','lens','beacon','probe','rail','chime'],
 ['chime','scope','rocket','alpine','dish','cedar'],
 ['polar','tower','tram','tower','rail','lantern']
];
export function decemberDay(day:string){return /^12(0[1-9]|[12]\d|3[01])$/.test(day);}
export function decemberPage(day:string,gate:number){return decemberPages[+day-1201][gate-1];}
