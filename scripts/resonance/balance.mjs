// Replay identical input through the production attack clocks against one stationary target.
// No skill, reaction or gear bonuses. Always aimed within reach, with confirmed contacts.
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {relative,dirname} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const baseline=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
async function run(revision){
 const source=await build({stdin:{resolveDir:process.cwd(),contents:`
 import {Combat} from './src/slime/combat';
 import {CombatImpact,impactWeight} from './src/slime/combat-impact';
 import {primaryPlacement,ElementBolts,rangedReach} from './src/slime/element-combat';
 import {Scene} from 'three';
 export function measure(element,fps){
  const c=new Combat([[0,0,-.95]],false),target=c.targets[0],fx=new CombatImpact(new Scene()),bolts=new ElementBolts();
  target.health=1e6;
  const dt=1/fps,forward=[0,0,-1],pos=[0,0,0],world={cast:()=>null,support:()=>0};
  let batch=0,source,now=0,press=0;
  const hit=src=>(t,damage,el,reaction,result)=>fx.hit(impactWeight(src),el,t.position,src,t.id,undefined,result.direction);
  c.isRangedPrimary=el=>!!rangedReach[el];
  c.onSwingStart=e=>{source={kind:'basic',step:e.comboIndex,batch:++batch};fx.cast(element,source)};
  c.onSwingArea=(e,dmg)=>{
    if(!rangedReach[element])return;
    if(primaryPlacement(element,e.comboIndex))c.applyHitToTarget(target,dmg,element,now,hit(source),pos);
    else bolts.launch(e,source,dmg,[0,.52,-.95]);
  };
  for(let frame=0;frame<30*fps;frame++){
    now=frame*dt;
    if(now>=press){c.attack(element,forward);press+=.14;}
    c.swingHold=source?fx.attackHoldRemaining(source):0;fx.step(dt);
    c.update(dt,pos,now,hit(source));
    bolts.step(dt,world,c.targets,(ev,src,dmg,point,t)=>{if(t)c.applyHitToTarget(t,dmg,element,now,hit(src),ev.origin)});
  }
  fx.dispose();return {hits:target.hits,damage:1e6-target.health};
 }`},platform:'node',packages:'external',format:'cjs',bundle:true,write:false,
 plugins:revision?[{name:'baseline',setup(b){
   b.onLoad({filter:/\.ts$/},args=>({contents:execFileSync('git',['show',revision+':'+relative(process.cwd(),args.path).replaceAll('\\','/')],{encoding:'utf8',maxBuffer:1e7}),loader:'ts',resolveDir:dirname(args.path)}))
 }}]:[]});
 const m={exports:{}};new Function('module','require',source.outputFiles[0].text)(m,require);
 return m.exports.measure;
}
const before=await run(baseline),after=await run();
const report=[];
for(const fps of [24,30,60,120])for(const el of [0,1,2,3,4,5]){
 const a=before(el,fps),b=after(el,fps);
 const change=+(100*(b.damage/a.damage-1)).toFixed(2);
 report.push({fps,el,before:a,after:b,change});
 console.log(fps,el,a.damage,b.damage,change);
}
writeFileSync('qa/evidence/resonance/balance.json',JSON.stringify({baseline,report},null,2));
if(report.some(row=>!row.before.damage||Math.abs(row.change)>10))process.exitCode=1;
