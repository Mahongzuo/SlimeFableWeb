// Rows follow the six gates. Additional archive chapters share the second gate.
const settings=[
 'cvaaoh','ohtago','rpohob','svspis','wvoaoi','aphvob','tioaos','rhpais','bhaois',
 'vhsaoa','avaoos','rpphos','vosbos','tcapob','avvhaa','gvcaoh',
 'oopaos','pcaooi','aohpos','ibohis','gbtvaa','wgahgs','oahpoa','phvhoa',
 'ahspoi','aacaah','ovavhg','hpoahi','vhahho'
];
const themes={
 c:['desert-canyon','ridge'],v:['victorian-street','town'],o:['observatory-night','stars'],
 t:['railway-arch','town'],w:['winter-harbor','river'],p:['coastal-pier','river'],
 b:['alpine-ridge','ridge'],s:['stadium-snow','ice'],i:['polar-ice','ice'],r:['red-wall-court','town'],
 a:['atelier-studio','study'],h:['classic-hall','hall'],g:['meadow','grove']
} as const;
export function februarySetting(day:string,gate:number){
 if(!/^02(0[1-9]|[12]\d)$/.test(day))return;
 return themes[settings[Number(day.slice(2))-1][gate-1] as keyof typeof themes];
}
