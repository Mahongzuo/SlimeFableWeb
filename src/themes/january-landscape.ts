// Calendar columns follow the six portals. The two archive rooms share the reading hall.
const settings = [
 'ahvhpw','aohoos','ahowoh','rvhaho','apipwi','avavco','pwphoo','ahvhoh',
 'oavapo','vahvav','rohopc','ivbpwb','vaaavv','avthsh','ohovcs','abaitb',
 'ohahpa','ipoaso','ravava','vhtooo','twpavh','aaoaph','oaphov','abpobo',
 'obsaps','wpohao','hhahsa','ahavhr','oaaova','pbtavn','roohvs'
];
const sets={
 w:['winter-harbor','river'],i:['polar-ice','ice'],o:['observatory-night','stars'],
 v:['victorian-street','town'],h:['classic-hall','hall'],a:['atelier-studio','study'],
 t:['railway-arch','town'],b:['alpine-ridge','ridge'],r:['red-wall-court','town'],
 c:['desert-canyon','ridge'],s:['stadium-snow','ice'],p:['coastal-pier','river'],
 n:['bronze-night','town']
} as const;
export function januarySetting(day:string,gate:number){
 if(!/^01(0[1-9]|[12]\d|3[01])$/.test(day))return;
 const code=settings[Number(day.slice(2))-1][gate-1] as keyof typeof sets;
 return sets[code];
}
