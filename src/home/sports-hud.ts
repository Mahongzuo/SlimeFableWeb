import {Vector3,type Camera} from 'three';
import {tx} from '../i18n/locale';
import {sportsNames,SWIM_STYLES,cupProgress,NINGLU_CUP_TIERS,sportBest,type Sport,type SwimDistance,type SwimStyle} from '../life/sports';
import type {LifeData} from '../life/state';
import type {SportsMatch,SwimPhase} from './sports-match';

const phases:Record<SwimPhase,string>={ready:'各就位',set:'预备…',go:'跃入',underwater:'潜泳',surface:'节拍划水',turnWindow:'准备滚翻',finalSprint:'终极冲刺',finished:'完赛'};
const node=(tag:string,css:string,text='')=>{
  const el=document.createElement(tag);el.className=css;el.textContent=text;return el;
};
const set=(el:HTMLElement,text:string)=>{if(el.textContent!==text)el.textContent=text;};
const pct=(v:number)=>100*v+'%';
export const recordUnit=(s:Sport,meters:SwimDistance=50)=>s==='swim'?meters+' m':tx(s==='football'?'单场进球':s==='basketball'?'单场空心':'最长回合');
export function podium(parent:HTMLElement,life:LifeData,sport:Sport,style:SwimStyle,choose:(s:SwimStyle)=>void,meters:SwimDistance){
  const row=node('div','sport-cups'),best=sportBest(life,sport,meters);
  for(const cup of NINGLU_CUP_TIERS){
    const medal=node('span',cupProgress(life,sport)>=cup.tier?'lit':'','🏆 '+tx(cup.name)+' +'+cup.bonus);
    row.append(medal);
  }
  parent.append(row,node('p','sport-best',tx('个人最佳')+' · '+recordUnit(sport,meters)+'  '+(best?sport==='swim'?(best/1000).toFixed(3)+' s':best:'—')));
  if(sport!=='swim')return;
  const tabs=node('div','sport-styles');
  for(const spec of Object.values(SWIM_STYLES)){
    const button=document.createElement('button');button.type='button';button.textContent=tx(spec.name);
    button.setAttribute('aria-pressed',String(spec.id===style));button.onclick=()=>choose(spec.id);
    tabs.append(button);
  }
  parent.append(tabs,node('p','style-note',tx(SWIM_STYLES[style].summary)));
}
export function highlights(m:SportsMatch){
  const stat=(zh:string,n:number|string)=>tx(zh)+' '+n;
  if(m.net)return [stat('ACE',m.aces),stat('GOOD',m.goodHits),stat('精准拍',m.perfectHits),stat('最长回合',m.longestRally),stat('制胜球',m.winners)].join(' · ');
  if(m.sport==='football')return [stat('弧线进球',m.curvedGoals),stat('抢断',m.steals),stat('成功传球',m.passes)].join(' · ');
  if(m.sport==='basketball')return [stat('绿区空心',m.greenMakes),stat('暴扣',m.dunks),stat('盖帽',m.blocks),stat('抢断',m.steals)].join(' · ');
  return [tx(m.swimSpec.name),m.falseStart?tx('抢跳失衡！'):stat('起跳',(m.reactionMs/1000).toFixed(3)+' s'),
    stat('完美滚翻',m.perfectTurns),stat('最大连击',m.maxStrokeCombo),stat('精准划水',m.perfectHits)].join(' · ');
}
function netCue(t:ReturnType<SportsMatch['netTimingState']>,held:boolean){
  if(t.isChanceBall&&!held)return '机会球！上前按空格扣杀';
  if(t.inSweetSpot)return held?'金环！松开 F':'金环！现在挥拍';
  return '';
}
function instructions(m:SportsMatch,held:boolean,aimX:number){
  const p=m.players[0];
  if(m.sport==='swim'){
    const wall=m.atWall,{value,max}=m.swimMeter;
    const alt=!m.swimStarted?'跃入':wall?'蹬壁':p.underwater?'破水冲刺':m.swimPhase==='turnWindow'?'滚翻转身':'换气';
    const hint=!m.swimStarted?(m.falseStart?'等待自动入水':'绿灯按空格跃入'):wall?'已触壁 · 按空格蹬壁折返':
      p.underwater?(m.canBreakout?'现在按空格破水！':value>max?'自动上浮':'潜泳至 3.2 米再破水'):
      m.swimPhase==='turnWindow'?(m.canFlip?'现在按空格滚翻！':value>max?'到壁再按空格蹬壁':'接近池壁 · 等金环'):
      m.canBreathe?'按空格换气':'水滴过绿区点 F · 长按匀速';
    return [p.underwater?'海豚腿 '+m.dolphinKicks+'/2':'划水',alt,hint];
  }
  if(m.ownFlight&&m.flight?.kind==='shot'&&m.flight.dunk)return ['暴扣中','稍候','观察投篮'];
  if(m.breakInPlay)return ['回合间歇','稍候',m.flight?.kind==='netDrop'?'命中！':m.message];
  if(m.net){
    const t=m.netTimingState(),bad=m.sport==='badminton';
    const alt=m.canDive?'鱼跃救球':t.isChanceBall?'扣杀':
      bad?Math.abs(p.x)<2.15?'轻吊':'扣杀':Math.abs(p.x)<5.5&&(aimX<0||m.ball.y<1.35)?'切削':'高吊';
    return [m.owner===0?'发球':'挥拍',m.owner===0?'变化发球':alt,m.owner===0?(m.fault?'一发失误 · 再发一次':'轻点对角发球 · 绿区松手强发'):
      m.canDive?'远落点 · 空格鱼跃救球':
      netCue(t,held)||(t.active?'点 F 备拍 · 按住瞄准，闪金松手':'观察对手回球')];
  }
  const goal=m.sport==='football',mine=m.owner===0;
  if(m.faking)return ['抢断','盖帽','黄环虚晃 · 等红环再起跳'];
  if(m.windup)return ['抢断','盖帽','对手抬球 · 靠近按空格盖帽'];
  if(!goal&&m.flight?.kind==='pass'&&!m.ownFlight)return ['抢断','盖帽',m.flight.quickRelease?'快传 · 跟防接球人':'对手传球 · 拦截传球路线'];
  if(!goal&&m.owner>=0&&m.players[m.owner].team===1&&Math.hypot(m.ball.x-p.x,m.ball.z-p.z)<2)
    return ['抢断','盖帽','球低时按 F 抢断'];
  if(m.canCall)return ['呼叫要球','冲刺','跑向空位 · 按 F 要球'];
  if(m.ownFlight)return [m.flight?.kind==='pass'?'传球中':goal?'射门中':'投篮中','冲刺',m.flight?.kind==='pass'?'跑位接应':goal?'观察门前':'观察投篮'];
  const hint=m.catchShoot>0&&!m.canDunk&&m.cleared?'接球就投 · 绿区加宽':mine?m.canDunk?'按 F 飞身暴扣':!goal&&!m.cleared?'换手 · 先带球或传球到三分线外':
    goal?'轻点传球 · 长按进绿区射门':m.playerCue.split(' · ').map(part=>tx(part)).join(' · '):m.reboundTarget?goal?'追橙圈补射':'追橙圈起跳摘板':
    m.owner>=0?m.message:goal?'跟紧足球':'注意篮板';
  return [mine?m.canDunk?'飞身暴扣':goal?'传球 / 射门':'传球 / 投篮':goal?'滑铲':'抢断',
    mine?'变向突破':goal?'冲刺':m.reboundTarget?'摘板':'盖帽',hint];
}
export class SportsHud {
  private board=node('strong','sport-board');
  private hint=node('div','sport-hint');
  private track=node('div','sport-track');
  private zone=node('i','sweet-zone');
  private cursor=node('i','cursor');
  private fill=node('i','sport-fill');
  private meter=node('div','sport-sub');
  private sub=node('i','');
  private label=node('span','sport-label');
  private banner=node('div','sport-banner');
  private seq=0;
  private edge=node('div','sport-pass-edge');
  private arrow=node('i','');
  private distance=node('span','');
  private avoidSide=0;
  private world=node('div','sport-world-meter');
  private tiny=node('div','sport-track');
  private badge=node('span','sport-badge');
  private tinyFill=node('i','sport-fill');
  private target=node('i','sweet-zone');
  private marker=node('i','cursor');
  private pos=new Vector3();
  private ranks=node('div','sport-rank-strip');
  private places=[0,1,2].map(()=>node('span',''));
  private lastRank=-1;
  constructor(private panel:HTMLElement,private primary:HTMLButtonElement,private alt:HTMLButtonElement,private comparison:string,private court:{x:number;y:number;z:number}){
    this.edge.append(this.arrow,this.distance);this.edge.hidden=true;
    this.edge.setAttribute('aria-hidden','true');if(panel.classList.contains('football'))panel.append(this.edge);
    this.tiny.append(this.tinyFill,this.target,this.marker);this.world.append(this.badge,this.tiny);
    this.ranks.append(...this.places);this.ranks.hidden=this.world.hidden=true;
    panel.append(this.ranks,this.world);
    const top=node('div','sport-top');
    top.append(this.board,this.label);
    this.track.append(this.fill,this.zone,this.cursor);this.meter.append(this.sub);
    panel.append(top,this.hint,this.track,this.meter,this.banner);
    this.banner.setAttribute('role','status');
    this.primary.classList.add('sport-main');this.alt.classList.add('sport-alt');
  }
  private standings(m:SportsMatch){
    const order=m.swimStandings(),rank=order.indexOf(0);
    const first=Math.max(0,Math.min(rank-1,order.length-3));
    const lead=m.players[order[0]].distance;
    this.places.forEach((el,k)=>{
      const i=order[first+k];
      el.hidden=i===undefined;
      if(el.hidden)return;
      const p=m.players[i],me=i===0;
      if(!me&&el.classList.contains('mine'))el.getAnimations().forEach(anim=>anim.cancel());
      el.classList.toggle('mine',me);
      set(el,(first+k+1)+'  '+tx(me?'你':p.athlete.name)+(me&&rank>0?'  −'+(lead-p.distance).toFixed(1)+' m':''));
      if(me&&rank<this.lastRank)el.animate([{background:'#ffdf79',transform:'scale(1.1)'},{transform:'scale(1)'}],{duration:420});
    });
    this.lastRank=rank;
  }
  private passEdge(m:SportsMatch,camera:Camera){
    const q=m.players[m.passTargetIndex()];
    if(!q){this.edge.hidden=true;return;}
    const c=this.court,v=this.pos.set(c.x+q.x,c.y+.07,c.z+q.z).project(camera);
    // Clip the direction to the playable part of the viewport, above the buttons.
    const w=innerWidth,h=innerHeight,rect=this.panel.getBoundingClientRect();
    const dir=v.z>1?-1:1,x=dir*v.x*w*.5,y=-dir*v.y*h*.5;
    const bottom=rect.top>h*.5?rect.top-28:h-28;
    const k=Math.min((w*.5-36)/Math.max(.01,Math.abs(x)),
      (y>0?Math.max(12,bottom-h*.5):h*.5-60)/Math.max(.01,Math.abs(y)));
    this.edge.hidden=k>=1&&v.z<=1;
    if(this.edge.hidden)return;
    this.edge.style.left=w*.5+x*k+'px';
    this.edge.style.top=h*.5+y*k+'px';
    this.arrow.style.transform='rotate('+Math.atan2(y,x)+'rad)';
    const p=m.players[0];
    set(this.distance,Math.round(Math.hypot(q.x-p.x,q.z-p.z))+' m');
  }
  private project(m:SportsMatch,held:boolean,camera:Camera,point:readonly number[],swim:boolean){
    const f=m.flight,t=m.net?m.netTimingState():null;
    const rhythm=swim&&m.swimStarted&&!m.atWall&&!m.rank;
    if(m.sport==='football'&&m.owner===0&&!m.breakInPlay)this.passEdge(m,camera);
    else this.edge.hidden=true;
    if(!t?.active)this.avoidSide=0;
    const charging=!swim&&held&&(m.owner===0||m.focus>=1&&t?.active);
    const badge=swim?(m.draftLeader>=0?'≈ '+tx('尾流借力'):''):
      t?m.owner===0?'':t.isChanceBall&&!held?'★ '+tx('机会球'):t.inSweetSpot?tx(netCue(t,held)):m.focus>=1?'⚡ '+tx('必杀就绪'):'':
      f?.hitter===0&&f.age<.45?f.spin==='curve'?'CURVE!':f.perfect?'GREEN!':'':'';
    if(m.breakInPlay||!(rhythm||charging||badge)){this.world.hidden=true;return;}
    const v=this.pos.set(point[0],point[1]+.95,point[2]).project(camera);
    if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1){this.world.hidden=true;return;}
    const w=innerWidth,h=innerHeight,rect=this.panel.getBoundingClientRect();
    let x=Math.max(74,Math.min(w-74,(1+v.x)*w/2)),y=Math.min(h-15,(1-v.y)*h/2-6);
    if(x+74>rect.left&&x-74<rect.right&&y+12>rect.top&&y-48<rect.bottom){
      if(rect.top>h/2)y=rect.top-18;
      else x=rect.right+76;
    }
    if(t?.active){
      const c=this.court,b=m.ball;
      const ball=this.pos.set(c.x+b.x,c.y+b.y,c.z+b.z).project(camera);
      const bx=(ball.x+1)*w/2,by=(1-ball.y)*h/2;
      // Keep the same side for this incoming ball instead of chasing it every frame.
      if(!this.avoidSide&&Math.abs(bx-x)<92&&by>y-85&&by<y+32)this.avoidSide=x<w/2?1:-1;
      if(this.avoidSide){
        x=Math.max(74,Math.min(w-74,x+this.avoidSide*106));
        if(x+74>rect.left&&x-74<rect.right&&y+12>rect.top)y=Math.min(y,rect.top-18);
        if(Math.abs(x-bx)<88&&by>y-75&&by<y+20)y=Math.min(y,by-29);
      }
    }
    if(y<(swim?145:100)||x>w-74){this.world.hidden=true;return;}
    this.world.style.left=x+'px';this.world.style.top=y+'px';this.world.hidden=false;
    this.badge.hidden=!badge;set(this.badge,badge);
    this.tiny.hidden=!(rhythm||charging);
    this.tiny.className=this.track.className;
    this.target.style.left=this.zone.style.left;this.target.style.width=this.zone.style.width;
    this.tinyFill.style.width=this.marker.style.left=this.cursor.style.left;
  }
  update(m:SportsMatch,charge:number,held:boolean,intro:number,camera:Camera,point:readonly number[],aimX=0){
    const p=m.players[0],swim=m.sport==='swim',ball=!swim&&!m.net,football=m.sport==='football';
    const score=swim?p.distance.toFixed(1)+' / '+m.swimDistance+' m · '+m.time.toFixed(1)+' s':
      m.score.join('  –  ')+(football?' · '+(m.quickFootball?tx('先得 3 球'):Math.max(0,180-Math.floor(m.time))+' s'):'');
    set(this.board,(m.decidingPoint?tx('决胜分'):tx(sportsNames[m.sport]))+'  '+score);
    const [main,alt,hint]=intro&&!swim?['赛前准备','稍候','选手正在入场…']:instructions(m,held,aimX);
    this.primary.disabled=!!intro||m.breakInPlay||m.ownFlight;
    this.alt.disabled=!!intro||m.breakInPlay;
    this.ranks.hidden=!swim||!m.swimStarted;
    if(!this.ranks.hidden)this.standings(m);
    set(this.primary,'F  '+tx(main));set(this.alt,tx('空格')+'  '+tx(alt));
    const delta=p.distance-m.pbGhostDistance;
    const pace=(delta>=0?'+':'')+delta.toFixed(1)+' m';
    const meter=swim?m.swimMeter:null;
    set(this.hint,intro?tx('选手正在入场…'):tx(hint));
    set(this.label,swim?(m.swimDistance===100?p.turns+1+'/4 · ':'')+tx(phases[m.swimPhase])+' ×'+m.strokeCombo+'  '+pace:
      m.net?m.focus>=1?'⚡ '+tx('必杀就绪'):tx('专注')+' '+Math.round(m.focus*100)+'%':
      !football&&m.hotStreak>=2?'🔥 ×'+m.hotStreak:tx('蓄力')+' '+Math.round(charge*100)+'%');
    const zone=meter??(m.net?m.owner===0?m.serveZone:{min:.75,max:1}:football?m.footballSweetZone():m.basketSweetZone());
    const value=meter?.value??charge;
    this.zone.style.left=pct(zone.min);this.zone.style.width=pct(zone.max-zone.min);
    this.cursor.style.left=this.fill.style.width=pct(value);
    this.track.classList.toggle('swim-rhythm',swim);
    this.track.classList.toggle('swim-action',swim&&(p.underwater||m.swimPhase==='turnWindow'));
    this.track.classList.toggle('sprint',m.swimPhase==='finalSprint');
    this.track.classList.toggle('in-zone',value>=zone.min&&value<=zone.max||!swim&&m.banner?.tone==='green'&&m.banner.ttl>.58);
    this.track.classList.toggle('standby',swim?!m.swimStarted||m.atWall:ball&&m.owner!==0);
    this.zone.hidden=m.net&&m.owner!==0&&m.focus<1;
    this.meter.hidden=ball;this.sub.style.width=pct(swim?p.energy:m.focus);
    this.meter.classList.toggle('focus',m.net);
    this.meter.classList.toggle('pulse',m.net?m.focus>=1:p.energy<.35);
    this.primary.classList.toggle('lit',swim&&held||m.canCall||m.lowDribble&&p.cool<=0&&hint==='球低时按 F 抢断');
    this.project(m,held,camera,point,swim);
    this.alt.classList.toggle('lit',swim&&(m.canBreakout||m.canFlip||m.canBreathe||m.swimPhase==='go'||m.atWall)||!!m.windup&&!m.faking);
    const b=m.banner;
    this.banner.hidden=!b;
    if(intro&&ball){
      this.banner.hidden=false;this.banner.dataset.tone='gold';set(this.banner,this.comparison);
    }
    if(b){
      if(b.seq!==this.seq){
        this.seq=b.seq;this.banner.dataset.tone=b.tone;
        const f=m.flight,speed=m.net&&f?.hitter===0&&(f.powerServe||!f.serve&&(f.good||f.perfect||f.spin==='power'||f.shotKind==='smash'||f.shotKind==='drive'));
        set(this.banner,tx(b.text)+(speed?'  ·  '+m.shotKmh+' km/h':''));
        this.banner.animate([{transform:'translate(-50%,-7px) scale(.94)'},{transform:'translate(-50%,0)'}],{duration:125});
      }
      this.banner.style.opacity=String(Math.min(1,b.ttl/.24));
    }
  }
}
