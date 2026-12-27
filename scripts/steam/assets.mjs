import sharp from 'sharp';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const out='release/steam/store';
const awards=JSON.parse(readFileSync('docs/steam/achievements.json','utf8'));
const icon='src-tauri/icons/icon.png';
const svg=(width,height,view,body)=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="'+view+'">'+body+'</svg>');
for(const d of ['zh-CN','en','common','achievements','screenshots'])mkdirSync(join(out,d),{recursive:true});
const logo=(zh,w,h)=>{
 const title=zh?'史莱姆寓言':'SlimeFable';
 const text=(fill,stroke,weight,y)=>`<text x="500" y="${y}" text-anchor="middle" stroke-linejoin="round" stroke="${stroke}" stroke-width="${weight}" fill="${fill}" font-family="${zh?'KaiTi':'Georgia'}" font-style="${zh?'normal':'italic'}" font-weight="bold" font-size="${zh?173:164}" letter-spacing="${zh?-4:-9}">${title}</text>`;
 return svg(w,h,'0 0 1000 300',`<defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffdf2"/><stop offset=".65" stop-color="#fff4c8"/><stop offset="1" stop-color="#ffcf72"/></linearGradient></defs><g transform="rotate(-3 500 150)">${text('#073844','#0d3f45',32,212)}${text('#185952','#185952',25,201)}${text('url(#gold)','url(#gold)',zh?4:0,201)}<path d="M240 251Q475 223 765 248Q538 239 370 260Z" fill="#fbc775" stroke="#184442" stroke-width="5"/><path d="M525 215l12 20 21 9-21 10-12 21-9-21-20-10 20-9Z" fill="#ffdf8e" stroke="#184442" stroke-width="6"/></g>`);
};
function scenery(w,h,portrait=false){
 const width=1000*w/h;
 let marks='';
 for(let i=0;i<155;i++){
   let x=(i*1561.36)%width,y=616+(i*43.867)%386;
   marks+=`<rect x="${x}" y="${y}" width="${12+i%9*8}" height="${1+i%5}" rx="3" fill="${i%3?'#eaffdb':'#7be0c1'}" opacity=".${1+i%6}"/>`;
 }
 const hills=(base,amp,col,phase)=>'<path fill="'+col+'" d="M0 1020 '+Array.from({length:Math.ceil(width/6)+1},(_,i)=>'L'+i*6+' '+(base-amp*(.4+.27*Math.sin(i/18+phase)+.23*Math.cos(i/8)+.19*Math.sin(i/7+phase)))).join(' ')+' V1020Z"/>';
 let trees='';
 for(let i=0;i<22;i++){
   let x=(i*37.5+42),height=40+(i*89)%93;
   trees+=`<path transform="translate(${x} ${598-24*Math.sin(i*.15)})" d="M-18 0 Q-46 -56 0 -${height} Q38 -28 17 0Z" fill="${['#318d83','#4fada0','#2b7776'][i%3]}"/>`;
 }
 const blades=[0,90,180,270].map(a=>`<g transform="rotate(${a})"><path d="M0 0L0 -125" stroke="#87574d" stroke-width="7"/><path d="M-6 -39L-45 -64L-21 -139L-5 -133Z" fill="#fff7ce" stroke="#de864c" stroke-width="3"/></g>`).join('');
 const sails=`<g transform="translate(${.19*width} 462) scale(.92)"><path d="M-46 122L-28 -15L28 -15L47 122" fill="#fff3c5"/><path d="M-47 -16L0 -67L47 -16" fill="#bf5343"/><path d="M-10 122V79Q0 66 10 79V122" fill="#163f48"/><g transform="rotate(25)">${blades}</g><circle r="11" fill="#ea934e"/></g>`;
 let sparkle='';
 for(let i=0;i<26;i++)sparkle+=`<path transform="translate(${(i*458.3+105)%width} ${(i*513.8+68)%900}) scale(${.35+i%5*.23})" d="M0 -19 Q3 -3 15 0Q3 2 0 19Q-2 3 -15 0Q-2 -3 0 -19Z" fill="#fff8c7"/>`;
 const leaf=(right)=>Array.from({length:20},(_,i)=>`<ellipse transform="translate(${right?width-i*16:i*16} ${970-i%4*26+i*4}) rotate(${(right?-1:1)*(i%2?27:64)})" rx="${26+i%3*16}" ry="${60+i%6*18}" fill="${['#124f55','#1c7269','#3b9d69','#c8dd66'][i%4]}"/>`).join('');
 return svg(w,h,`0 0 ${width} 1000`,`<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#168fa5"/><stop offset=".4" stop-color="#a0e4cf"/><stop offset="1" stop-color="#ffe7a8"/></linearGradient><linearGradient id="water" x2="0" y2="1"><stop stop-color="#50cfc3"/><stop offset="1" stop-color="#136783"/></linearGradient></defs>
 <rect width="100%" height="100%" fill="url(#sky)"/><circle cx="${width*.73}" cy="365" r="271" fill="#fff8bb" opacity=".88"/>
 ${hills(610,365,'#88c9b2',0)}${hills(625,262,'#5cb6aa',7)}${hills(658,211,'#358f8b',11)}
 <g transform="translate(-120 0)">${trees}</g>${width>2800||width<1000?sails:''}
 <path d="M0 558 Q140 541 493 583L865 601L900 615H0Z" fill="#aed865"/><rect y="605" width="100%" height="395" fill="url(#water)"/>${marks}
 ${leaf(false)}${leaf(true)}${sparkle}`);
}
for(const [file,w,h] of [['header',920,430],['small',462,174],['main',1232,706],['vertical',748,896],['library',600,900],['hero',3840,1240]]){
 const tall=h>w,hero=file==='hero',s=Math.round(tall?w*.85:h*.9),left=Math.round(hero?w*.54:tall?(w-s)/2:w-s*1.04),top=Math.round(h-s*1.05);
 const character=await sharp(icon).resize(s,s).png().toBuffer();
 for(const lang of hero?['common']:['zh-CN','en']){
   const titleW=Math.round(w*(tall?1:hero?0:file==='small'?.684:.63)),titleH=Math.round(titleW*.3);
   const layers=[{input:character,left,top}];
   if(!hero)layers.push({input:logo(lang==='zh-CN',titleW,titleH),left:tall?0:Math.round(w*.008),top:Math.round(tall?h*.115:h*.55-titleH/2)});
   const dest=join(out,lang,file+'.png');
   await sharp(scenery(w,h)).composite(layers).png().toFile(dest);
   if(file==='header')writeFileSync(join(out,lang,'library-header.png'),readFileSync(dest));
 }
}
for(const lang of ['en','zh-CN'])await sharp(logo(lang==='zh-CN',1280,384)).png().toFile(join(out,lang,'logo.png'));
await sharp(icon).resize(256).png().toFile(out+'/common/shortcut.png');
await sharp(icon).resize(184).flatten({background:'#1c5458'}).jpeg({quality:97}).toFile(out+'/common/app.jpg');
const glyphs=['M20 80V41A30 30 0 1 1 80 41V80H20M39 79V42A11 11 0 1 1 61 42V79','M9 21Q34 14 50 29Q67 14 91 21V76Q71 69 50 84Q32 69 9 76ZM50 29V84','M20 14V36L29 44L20 84H80L71 44L80 36V14H66V26H56V14H44V26H34V14ZM32 44H68M44 84V64H56V84','M48 8L63 25L48 42L33 25ZM25 42L40 59L25 76L10 59ZM74 42L89 59L74 76L59 59ZM49 69L60 80L49 91L38 80Z','M50 22A29 29 0 1 0 50 78A29 29 0 0 0 50 22M50 22A29 29 0 1 1 50 78A29 29 0 0 1 50 22','M50 8L83 21V47Q83 73 50 90Q17 73 17 47V21ZM34 44L47 56L68 32','M50 8L62 36L92 39L70 59L76 89L50 74L24 89L30 59L8 39L38 36Z','M10 44L50 10L90 44H78V85H22V44ZM42 85V58H58V85','M25 73Q19 57 44 39Q53 32 68 51Q88 75 67 79L48 74Q32 84 25 73ZM14 39a6 10 0 1 0 1 0M35 16a6 10 0 1 0 1 0M62 16a6 10 0 1 0 1 0M83 39a6 10 0 1 0 1 0','M12 64H88L73 82H28ZM49 62V10L17 52H48M56 16L81 52H57','M22 33L77 33L84 48H16ZM19 48V81H81V48M40 49V60H60V49M50 9V21M24 14L33 23M75 14L66 23','M10 53Q42 10 72 45L91 27V77L72 60Q43 95 10 53ZM31 47L32 47','M51 86V52Q9 54 15 17Q51 15 51 52Q54 21 85 22Q89 58 51 58M28 86H74','M25 13H75V43Q75 66 50 67Q25 66 25 43ZM25 21H10Q10 48 25 48M75 21H90Q90 48 75 48M50 67V84M29 84H71','M81 51A31 31 0 1 1 19 51A31 31 0 1 1 81 51M16 50Q-2 72 15 71Q43 73 83 48Q100 31 81 34M75 10V24M68 17H82'];
const indices=[0,1,2,3,4,5,6,7,8,9,10,11,1,1,1,1,10,10,10,2,3,4,5,12,12,8,7,11,11,9,13,13,13,13,13,13,13,14,14,14];
for(const [i,a] of awards.entries())for(const locked of [false,true]){
 const accent=locked?'#8ba4a4':['#f1aa4b','#4bdab5','#e97457','#6bb8de','#cb8eed'][i%5];
 const bg=locked?'#233641':'#0e4249';
 const id=a.id;
 const badge=/_[0-9]+$/.test(id)?id.split('_').at(-1):i>=31&&i<=35?['⚽','🏀','🎾','🏸','≈'][i-31]:null;
 let art=`<rect width="256" height="256" fill="${bg}"/><circle cx="128" cy="128" r="115" fill="${accent}" opacity=".24"/><circle cx="128" cy="128" r="108" fill="none" stroke="${accent}" stroke-width="6"/><circle cx="128" cy="128" r="97" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="2 9"/><g transform="translate(46 46) scale(1.64)"><path d="${glyphs[indices[i]]}" stroke="${locked?accent:'#fff2c6'}" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" fill="${accent}" fill-opacity=".45"/></g>`;
 const label=locked?'?':badge||String(i+1).padStart(2,'0');
 art+=`<circle cx="203" cy="198" r="38" fill="${accent}" stroke="${bg}" stroke-width="7"/><text x="203" y="211" text-anchor="middle" font-weight="bold" font-family="Segoe UI Symbol" font-size="${label.length>2?28:35}" fill="#113741">${label}</text>`;
 await sharp(svg(256,256,'0 0 256 256',art)).png().toFile(out+'/achievements/'+id+(locked?'_locked':'')+'.png');
}
console.log('Capsules, library artwork, icons and '+awards.length+' badge pairs prepared.');
