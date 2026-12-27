// Fictional moving miniatures, ordered by harbour gate. Reuse the same workshop
// components across related stories while keeping placement and colours local.
export const aprilGallery=[
 ['train','compass','city','easel','atom','monitor'],
 ['organ','book','satellite','book','crystal','orbit'],
 ['harp','orbit','dam','stage','rocket','radio'],
 ['rocket','compass','flower','kite','train','monitor'],
 ['piano','camera','ball','harp','coil','bridge'],
 ['orbit','piano','school','flower','case','torch'],
 ['organ','book','rocket','school','satellite','case'],
 ['racer','easel','school','satellite','ship','wing'],
 ['easel','orbit','dam','crystal','satellite','record'],
 ['camera','book','ball','orbit','rocket','coil'],
 ['racer','harp','satellite','satellite','train','monitor'],
 ['rocket','racer','school','atom','satellite','orbit'],
 ['piano','camera','book','flower','city','organ'],
 ['camera','orbit','satellite','book','orbit','camera'],
 ['orbit','racer','city','ship','satellite','wing'],
 ['easel','compass','canopy','bridge','radio','camera'],
 ['harp','orbit','flower','vase','rocket','canopy'],
 ['racer','organ','city','flower','train','school'],
 ['piano','orbit','rocket','racer','satellite','satellite'],
 ['book','compass','monitor','book','rocket','crystal'],
 ['organ','flower','beacon','flower','satellite','wing'],
 ['satellite','piano','dam','satellite','flower','tree'],
 ['racer','organ','beacon','book','book','stage'],
 ['satellite','easel','rocket','rover','beacon','orbit'],
 ['book','racer','train','easel','satellite','helix'],
 ['orbit','camera','school','satellite','rocket','coil'],
 ['racer','orbit','satellite','train','rocket','wing'],
 ['orbit','easel','flower','flower','train','ship'],
 ['rocket','compass','satellite','book','satellite','stage'],
 ['radio','orbit','school','canopy','rocket','compass'],
] as const;
export type Model=typeof aprilGallery[number][number];
export function aprilModel(day:string,gate:number):Model|undefined{
 if(!/^04\d\d$/.test(day))return;
 return aprilGallery[Number(day.slice(2))-1]?.[gate-1];
}
