// Local playtest directory. Use the shipped journal illustrations and title translations.
import {readFileSync,writeFileSync} from 'node:fs';
import '../src/i18n/phrases.ts';
import {setLocale,tx} from '../src/i18n/locale.ts';
import {abilityRecords} from '../content/ability-records.ts';
import {workshopSteps} from '../src/level/april-guide.ts';

const openers={};
for(const [day,,,,,,mode,element] of abilityRecords){
 if(!day.startsWith('04'))continue;
 openers[day]=['zh-CN','en'].map(locale=>{
   setLocale(locale);
   return workshopSteps({mode,element})[0];
 });
}
setLocale('en');
const days=JSON.parse(readFileSync('docs/level-catalog.json','utf8')).days;
const index=Array.from({length:30},(_,i)=>{
 const data=days[String(401+i).padStart(4,'0')];
 return [...data.chapters,...data.dailyModes].map(({id,title})=>[id,title,tx(title)]);
});
const theme=readFileSync('src/ui/journal.css','utf8').match(/:root\{[^}]+\}/)[0];
const html=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>四月冒险手帐</title><style>
${theme}
*{box-sizing:border-box}body{margin:0;color:var(--journal-ink);background-color:#486c63;background-image:repeating-linear-gradient(90deg,#1a483c22 0 2px,transparent 2px 24px),repeating-linear-gradient(#1a483c22 0 2px,transparent 2px 24px);font-family:var(--journal-title);min-height:100vh;display:grid;place-items:center;padding:28px}
main{width:min(1050px,100%);display:grid;grid-template-columns:39% 61%;border:8px solid #8e5132;border-radius:18px;box-shadow:0 3px #5c301e,0 18px 38px #10252260;position:relative}
section{background:var(--journal-sheet);padding:30px 34px;border-radius:9px;min-width:0;position:relative}
section:first-child{box-shadow:inset -18px 0 24px -16px #69381791}
section+section{box-shadow:inset 20px 0 27px -21px #693817a3}
main:after{content:'';position:absolute;left:39%;top:5%;height:90%;width:32px;transform:translateX(-50%);background:radial-gradient(ellipse 15px 4px at center,#efd7ab 40%,#7d5332 83%,transparent 100%) 0 0/100% 10%;pointer-events:none}
h1,h2,p{margin:0}h1{font-size:clamp(26px,3vw,36px);line-height:1.2;margin:10px 0 26px}h2{font-size:28px}
small,footer{font:600 13px/1.5 system-ui,sans-serif;color:var(--journal-sea)}
small{letter-spacing:.14em}button,a{color:inherit;font:inherit;cursor:pointer;text-decoration:none}
button{background:none;border:none;padding:5px}a:hover,button:hover{color:#9b462b;background-color:#efbb6630}
nav{display:grid;grid-template-columns:repeat(6,1fr);gap:9px 3px;margin:0 0 24px}
nav a{text-align:center;border-bottom:1px dashed #bf9a70;font-size:19px;padding:10px 0}
nav [aria-current]{color:white;background:#25665d;border-radius:50% 42% 50% 43%;box-shadow:inset 0 0 0 2px #fff8e167;transform:rotate(-5deg)}
p{font:15px/1.8 system-ui,sans-serif;color:#654935}
footer{display:flex;justify-content:space-between;align-items:center;border-top:var(--journal-rule);padding-top:14px;margin-top:20px}
footer a{padding:5px}
header{display:flex;align-items:center;gap:13px;color:var(--journal-sea);padding-bottom:12px;border-bottom:2px solid #87623d}
header button{font-size:26px;line-height:1}header button:first-of-type{margin-left:auto}
#rows a{display:flex;align-items:center;gap:13px;padding:11px 0;border-bottom:1px dashed #a68154}
#rows a:last-child{border:0}#rows a:after{content:'›';color:#97653e;font-size:26px;margin-left:auto;padding-right:6px}
b{display:block;font-size:18px;line-height:1.34;margin:2px 0}em{display:block;font:13px/1.4 system-ui,sans-serif;color:#705239}#rows small{font-size:12px;letter-spacing:.06em}
i{flex:0 0 58px;height:58px;background-size:400% 300%;background-image:url(/journal-art/motion.webp)}
#rows a:nth-child(2) i{background-image:url(/journal-art/tools.webp)}
#rows a:nth-child(3) i{background-position:100% 0}
#rows a:nth-child(4) i{background-image:url(/journal-art/hero.webp);background-position:66.66% 100%}
#rows a:nth-child(5) i{background-position:66.66% 0}
#rows a:nth-child(6) i{background-image:url(/journal-art/tools.webp);background-position:0 100%}
.flower{height:75px;width:75px;float:right;background:url(/journal-art/decor.webp) right top/200% 200%;margin:-9px -12px -5px -8px}
@media(max-width:850px){body{padding:12px}section{padding:20px}main{grid-template-columns:41% 59%}main:after{left:41%}i{flex-basis:48px;height:48px}}
@media(max-width:690px){body{padding:7px;align-items:start}main{display:block;border-width:5px}main:after{display:none}section{padding:16px 19px}nav{grid-template-columns:repeat(10,1fr);gap:1px;margin-bottom:8px}nav a{font-size:16px;padding:7px 0}section:first-child,section+section{box-shadow:none}section+section{border-top:2px dashed #ac8b62}h1{margin:3px 0 12px}h2{font-size:23px}p{font-size:13px}footer{padding-top:4px;margin:5px 0 0}b{font-size:16px}#rows a{gap:9px}header{padding-bottom:5px}.flower{width:58px;height:58px}}
</style>
<main><section><div class="flower"></div><small>SLIME FABLE · 04</small><h1></h1><nav></nav><p></p><footer><a id="home"></a><button id="lang"></button></footer></section>
<section><header><h2></h2><button>‹</button><button>›</button></header><div id="rows"></div></section></main>
<script>
const workshops=${JSON.stringify(openers)};
const days=${JSON.stringify(index).replaceAll('<','\\u003c')};
const q=s=>document.querySelector(s);
const entries=[
 ['航道','Run','看箭头换道，横栏跳起，低门摊开。','Follow the arrows. Jump over bars and flatten under gates.'],
 ['工坊','Workshop','看左侧属性，点金点上的纸签操作。','Check the element, then tap the paper tag.'],
 ['塔防','Defense','点推荐布防，再开始第一轮。','Tap Suggested layout, then start the first wave.'],
 ['三消','Match','点提示一步，按顺序交换 1 和 2。','Tap Hint, then tap tiles 1 and 2.'],
 ['分身交火','Clone range','先投入口靶，再跟金点上侧路。','Cast at the first target, then follow the side path.'],
 ['战斗 RPG','Battle RPG','到热身圈跳一下或摊开，按 F。','Jump or flatten in the warm-up ring. Press F.']
];
const key='slimefable.locale.v1';
let en=localStorage.getItem(key)==='en';
const label=(a,b)=>en?b:a;
const hash=n=>'#04'+String((n+29)%30+1).padStart(2,'0');
function draw(){
 const n=/^#04(0[1-9]|[12]\\d|30)$/.test(location.hash)?Number(location.hash.slice(-2)):1;
 document.documentElement.lang=en?'en':'zh-CN';
 document.title=q('h1').textContent=label('四月冒险手帐','April journal');
 q('nav').replaceChildren(...days.map((_,i)=>{
   const a=document.createElement('a');a.href=hash(i+1);a.textContent=i+1;
   if(i+1===n)a.setAttribute('aria-current','date');return a;
 }));
 q('p').textContent=label('选一天，挑一扇门。关内点「F1 帮助」查看下一步，关闭后从原处继续。','Pick a date and a gate. Open F1 Help for the next step, then resume where you left off.');
 q('#home').href='/?date='+hash(n).slice(1);q('#home').textContent=label('去凝露港 ↗','Dew Harbor ↗');
 q('#lang').textContent=label('English','简体中文');
 q('h2').textContent=label('4 月 '+n+' 日','April '+n);
 document.querySelectorAll('header button').forEach((b,i)=>{
  b.onclick=()=>location.hash=hash(n+(i?1:-1));b.setAttribute('aria-label',i?label('后一天','Next day'):label('前一天','Previous day'));
 });
 q('#rows').replaceChildren(...days[n-1].map(([id,zh,english],i)=>{
  const a=document.createElement('a'),item=entries[i];a.href='/level.html?id='+id;
  a.innerHTML='<i></i><div><small></small><b></b><em></em></div>';
  a.querySelector('small').textContent='0'+(i+1)+'  ·  '+item[Number(en)];
  a.querySelector('b').textContent=label(zh,english);a.querySelector('em').textContent=i===1?workshops[id.slice(0,4)][Number(en)]:item[2+Number(en)];
  return a;
 }));
}
q('#lang').onclick=()=>{en=!en;localStorage.setItem(key,en?'en':'zh-CN');draw()};
addEventListener('hashchange',draw);draw();
</script></html>`;
writeFileSync('qa/evidence/april-overhaul/index.html',html);
