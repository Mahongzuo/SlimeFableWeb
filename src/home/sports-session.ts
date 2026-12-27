import {fairy,celebrate} from '../audio/fairy';
import * as T from 'three';
import {travelPose,waterBirdDraft} from './ranch-models';
import {spawnPackModel,type SpawnedPackModel} from './model-pack';
import {personById} from '../../content/people';
import {createPersonModel} from './people/model';
import {disturbAnimalWater,disturbWater} from './water-waves';
import {SportsMatch,flightPosition,type SportInput} from './sports-match';
import type {Court} from './sports-park';
import type {LifeData} from '../life/state';
import type {SlimeCharacter} from '../slime/character';
import {recordRoutineAction} from '../life/daily-routine';
import {entrants,sportLineup,reward,settleSport,sportHelp,sportsLog,sportsNames,trainingToday,traitNames,type Athlete} from '../life/sports';
import {sportBest,updateSportBest,type SwimDistance,type SwimStyle} from '../life/sports';
import {tx,L} from '../i18n/locale';
import {SportsHud,podium,highlights,recordUnit} from './sports-hud';
import {SportsTacticsVfx} from './sports-vfx';
import {FootballFans} from './football-fans';
import './sports.css';

interface Host{ctx:any;slime:SlimeCharacter;life:LifeData;save:()=>void;day:()=>string;splash:(x:number,z:number,level:number)=>void}
const btn=(title:string,act:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=tx(title);b.onclick=act;return b;};
export class SportsSession {
  court:Court|null=null; match:SportsMatch|null=null; private choices:Athlete[]=[];
  private my:string[]=[];private them:string[]=[];private count=1;private doubles=false;
  private panel=document.createElement('section');private hud?:SportsHud;private vfx?:SportsTacticsVfx;
  private meters:SwimDistance=50;private quick=false;
  private style:SwimStyle='freestyle';private lastBanner=0;private depth=0;
  private group=new T.Group();private models:SpawnedPackModel[]=[];private ball:T.Mesh;private shadow:T.Mesh;
  private peopleModels=new Map<number,ReturnType<typeof createPersonModel>>();
  private fans?:FootballFans;
  private keys=new Set<string>();private held=false;private charge=0;private stick=[0,0];private locked=false;
  private help=false;private helpView=document.createElement('section');private intro=0;private id=0;private wave=0;
  private result:ReturnType<typeof settleSport>=null;private origin:[number,number,number]=[0,0,0];
  private eye=new T.Vector3();private look=new T.Vector3();private resultText='';private previousText='';
  private cameraMode:'chase'|'side'='chase';private camBtn?:HTMLButtonElement;
  private lastHitSeq=0;private camShake=0;private camPunch=0;private prevPlayerY=0;
  private gear=new T.Group();private rackets:T.Group[]=[];
  private shotTrail=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    color:0xf4ac52,transparent:true,opacity:.70,depthWrite:false,side:T.DoubleSide
  }));
  private swimCap=new T.Mesh(new T.SphereGeometry(1,28,12,0,Math.PI*2,0,Math.PI*.37),
    new T.MeshStandardMaterial({color:0xe96a49,roughness:.57,side:T.DoubleSide}));
  constructor(private host:Host){
    this.panel.id='sports-session';this.panel.className='sports-panel';this.panel.hidden=true;document.body.append(this.panel);
    this.helpView.className='sports-panel sports-help';this.helpView.hidden=true;document.body.append(this.helpView);
    this.ball=new T.Mesh(new T.SphereGeometry(1,18,12),new T.MeshStandardMaterial({color:0xf6e4aa}));
    this.shadow=new T.Mesh(new T.RingGeometry(.14,.23,24),new T.MeshBasicMaterial({color:0x674722,transparent:true,opacity:.72,depthWrite:false}));
    this.shotTrail.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(9*2*3),3));
    const indices:number[]=[];
    for(let i=0;i<16;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);
    this.shotTrail.geometry.setIndex(indices);this.shotTrail.frustumCulled=false;this.group.add(this.shotTrail);
    this.shadow.rotation.x=-Math.PI/2;this.group.add(this.ball,this.shadow,this.gear,this.swimCap);host.ctx.scene.add(this.group);this.group.visible=false;
    window.addEventListener('keydown',e=>this.key(e,true),true);window.addEventListener('keyup',e=>this.key(e,false),true);
    window.addEventListener('blur',()=>this.resetInputs());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.resetInputs();});
  }
  get active(){return this.court!==null;}
  open(c:Court){
    if(this.active)return;
    this.court=c;this.result=null;this.previousText='';this.resultText='';this.choices=entrants(this.host.life,c.sport);
    this.style="freestyle";this.meters=50;this.quick=false;this.count=Math.min(5,this.choices.length);this.doubles=false;this.my=[];this.them=[];
    const s=this.host.slime;this.origin=[...s.position];this.locked=s.inputLock;s.inputLock=true;s.keys.clear();s.setMenuPointer('sports',true);
    document.body.classList.add('sports-open');this.panel.hidden=false;this.lobby();
  }
  private title(label:string){
    const h=document.createElement('h2');h.textContent=label;this.panel.replaceChildren(h);
  }
  private paragraph(text:string){const p=document.createElement('p');p.textContent=text;this.panel.append(p);return p;}
  private controls(...bs:HTMLElement[]){const row=document.createElement('div');row.className='sport-actions';row.append(...bs);this.panel.append(row);}
  private fill(){
    const sport=this.court!.sport,team=sport==='football'?5:sport==='basketball'?3:sport==='badminton'&&this.doubles?2:1;
    const opponents=sport==='swim'?this.count:team;
    this.my.length=team-1;this.them.length=opponents;
    const used=new Set([...this.my,...this.them].filter(Boolean));
    for(const arr of [this.my,this.them])for(let i=0;i<arr.length;i++)if(!arr[i]){
      const next=this.choices.find(c=>!used.has(c.id))??this.choices[0];arr[i]=next.id;used.add(next.id);
    }
  }
  private lobby(){
    if(this.match){this.clearMatch();this.host.slime.releaseDeck();this.host.slime.teleport(this.origin);}
    this.fill();this.panel.className='sports-panel';const sport=this.court!.sport;
    this.title(tx(sportsNames[sport]+' · 邀请比赛'));
    const log=sportsLog(this.host.life);
    if(sport==='swim'||sport==='football'){
      const modes=document.createElement('div');modes.className='sport-styles sport-formats';
      const swim=sport==='swim',long=swim?this.meters===100:!this.quick;
      const labels=swim?['50 米冲刺','100 米耐力赛']:['3 球快赛','3 分钟标准赛'];
      labels.forEach((label,i)=>{
        const b=btn(label,()=>{
          if(swim)this.meters=i?100:50;else this.quick=!i;
          this.lobby();
        });
        b.setAttribute('aria-pressed',String(!!i===long));modes.append(b);
      });
      this.panel.append(modes);
    }
    podium(this.panel,this.host.life,sport,this.style,style=>{this.style=style;this.lobby();},this.meters);
    this.paragraph(tx('运动能力')+' '+log.ability+' · '+tx('今日训练')+' '+trainingToday(log,this.host.day())+'/4 · '+
      (sport==='swim'?tx(L('第 1–6 名','Places 1–6'))+' 8 / 5 / 4 / 3 / 3 / 3':tx('胜')+' '+reward(sport,1)+' / '+tx('负')+' '+reward(sport,2))+' '+tx('贝壳'));
    if(sport==='badminton')this.controls(btn(this.doubles?'双打 · 切换单打':'单打 · 切换双打',()=>{this.doubles=!this.doubles;this.lobby();}));
    if(sport==='swim'){
      const select=document.createElement('select');select.setAttribute('aria-label',tx('对手人数'));
      for(let n=1;n<=Math.min(5,this.choices.length);n++)select.add(new Option(n+' '+tx('位游泳对手'),String(n),false,this.count===n));
      select.onchange=()=>{this.count=+select.value;this.lobby();};this.controls(select);
    }
    const preset=(champion:boolean)=>{
      const lineup=sportLineup(this.choices,this.my.length,this.them.length,champion);
      this.my=lineup.my;this.them=lineup.them;this.lobby();
    };
    const options=document.createElement('div');options.className='sport-presets';
    options.append(btn('⚖ 均衡练习阵',()=>preset(false)),btn('♛ 冠军挑战阵',()=>preset(true)));
    this.panel.append(options);
    this.paragraph(this.comparison()).className='sport-comparison';
    for(const [arr,title] of [[this.my,'我的队伍 · 史莱姆'],[this.them,'对手']] as const){
      if(!arr.length)continue;
      const field=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=tx(title);field.append(legend);
      arr.forEach((id,i)=>{
        const row=document.createElement('label'),sel=document.createElement('select');sel.setAttribute('aria-label',tx(title)+' '+(i+1));
        for(const c of this.choices)sel.add(new Option(tx(c.name)+' · '+c.rating,c.id,false,c.id===id));
        sel.onchange=()=>{
          for(const list of [this.my,this.them]){const other=list.indexOf(sel.value);if(other>=0)list[other]=id;}
          arr[i]=sel.value;this.lobby();
        };
        const c=this.choices.find(c=>c.id===id)!;
        const info=document.createElement('small');info.textContent=tx(c.tip)+' '+traitNames.map((t,j)=>tx(t)+' '+c.traits[j]).join(' · ')+' / 5';
        row.append(sel,info);field.append(row);
      });
      this.panel.append(field);
    }
    this.controls(btn('开始比赛',()=>this.start()),btn('重新配队',()=>{
      const shuffled=[...this.choices];for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
      this.choices=shuffled;this.my=[];this.them=[];this.lobby();
    }),btn('F1 帮助',()=>this.toggleHelp()),btn('回场边',()=>this.stop()));
  }
  private comparison(){
    const mean=(ids:string[],mine=false)=>Math.round(ids.reduce((v,id)=>v+this.choices.find(a=>a.id===id)!.rating,
      mine?sportsLog(this.host.life).ability:0)/(ids.length+Number(mine)));
    return tx('我方均值')+' '+mean(this.my,true)+'   vs   '+tx('对手均值')+' '+mean(this.them);
  }
  toggleHelp(){
    if(!this.court)return;
    this.resetInputs();this.help=!this.help;
    this.helpView.hidden=!this.help;this.panel.hidden=this.help;
    if(this.help){
      const h=document.createElement('h2');h.textContent=tx(sportsNames[this.court.sport])+' · '+tx('比赛帮助');
      const p=document.createElement('p');p.textContent=tx(sportHelp[this.court.sport]);
      const tips=document.createElement('p');tips.textContent=tx('大厅可选均衡练习阵或冠军挑战阵，也可手动换人。')+' '+tx('WASD 或左侧摇杆移动，右侧按钮对应 F 和空格，V 切换视角。完成比赛即可领贝壳，每天前四场无论输赢均提升能力。退出本场可回场边重新邀请。');
      this.helpView.scrollTop=0;this.helpView.replaceChildren(h,p,tips,btn('回到现场',()=>this.toggleHelp()));
    }
  }
  private start(){
    const c=this.court!;this.clearMatch();this.resetInputs();this.result=null;this.previousText=this.resultText;
    const log=sportsLog(this.host.life),me:Athlete={id:'player',name:'史莱姆',species:'slime',asset:'',size:.8,rating:log.ability,traits:[3,3,3,3,3,3],tip:''};
    const get=(id:string)=>this.choices.find(a=>a.id===id)!;
    this.match=new SportsMatch(c.sport,[me,...this.my.map(get)],this.them.map(get),Math.random,{swimStyle:this.style,swimDistance:this.meters,quickFootball:this.quick,pbMs:sportBest(this.host.life,'swim',this.meters)});
    this.vfx=new SportsTacticsVfx();this.group.add(this.vfx.root);this.lastBanner=this.depth=0;
    this.id=log.matches+1;
    for(const [i,p] of this.match.players.slice(1).entries()){
      const person=p.athlete.personId && personById.get(p.athlete.personId);
      const human=person?createPersonModel(person):undefined;
      if(human){human.group.traverse(o=>o.layers.set(3));this.peopleModels.set(i+1,human);}
      const m=human??spawnPackModel(T,p.athlete.asset,Math.max(.65,Math.min(1.4,p.athlete.size)),{companion:true,outline:false,castShadow:true});
      const ring=new T.Mesh(new T.RingGeometry(.44,.52,28),new T.MeshBasicMaterial({color:p.team===0?0x33bfc1:0xe98c53,side:T.DoubleSide}));
      ring.rotation.x=-Math.PI/2;ring.position.y=.035;m.group.add(ring);m.group.userData.sportRing=ring;
      this.group.add(m.group);this.models.push(m);
    }
    this.group.visible=true;this.ball.visible=this.shadow.visible=c.sport!=='swim';
    this.swimCap.visible=c.sport==='swim';
    this.ball.material.color.setHex(({football:0xfff3ca,basketball:0xde7839,tennis:0xdbec52,badminton:0xffffeb,swim:0xffffff})[c.sport]);
    this.ball.scale.setScalar(c.sport==='football'?.25:c.sport==='basketball'?.14:.15);
    if(c.sport==='football'){
      this.fans=new FootballFans(c);this.group.add(this.fans.root);
      const original=this.host.ctx.scene.getObjectByName('SM_FB_MatchBall');
      if(original){const ball=original.clone();ball.name='比赛用球';ball.visible=true;ball.position.set(0,0,0);ball.scale.setScalar(1.5);this.gear.add(ball);this.ball.visible=false;}
    }else if(c.sport==='badminton'){
      this.ball.scale.setScalar(.065);
      const skirt=new T.Mesh(new T.ConeGeometry(.13,.21,12,1,true),new T.MeshStandardMaterial({color:0xfff3da,side:T.DoubleSide}));
      skirt.rotation.z=Math.PI;this.gear.add(skirt);
    }else if(c.sport==='basketball'){
      const seams=new T.Group(),mat=new T.MeshBasicMaterial({color:0x473022});
      for(const tilt of [0,Math.PI/2,Math.PI/4]){
        const arc=new T.Mesh(new T.TorusGeometry(.141,.005,5,36),mat);arc.rotation.y=tilt;seams.add(arc);
      }
      this.gear.add(seams);
    }
    if(this.match.net)for(const p of this.match.players){
      const racket=new T.Group(),edge=new T.MeshStandardMaterial({color:p.team?0xc36442:0x23736b});
      const head=new T.Mesh(new T.TorusGeometry(.23,.022,6,24),edge);head.scale.y=1.3;head.position.y=.52;
      const grip=new T.Mesh(new T.CylinderGeometry(.026,.033,.34,8),edge);grip.position.y=.16;
      const strings=new T.Mesh(new T.CircleGeometry(.211,12),new T.MeshBasicMaterial({color:0xece4bb,wireframe:true}));
      strings.position.copy(head.position);strings.scale.y=1.3;racket.add(head,grip,strings);this.rackets.push(racket);this.group.add(racket);
    }
    this.intro=this.match.sport==='swim'?1.1:2;this.wave=0;this.lastHitSeq=0;this.camShake=0;this.camPunch=0;this.cameraMode=this.match.net?'chase':'side';
    this.prevPlayerY=c.y;this.gear.quaternion.identity();
    this.panel.className='sports-panel playing '+c.sport;this.title(sportsNames[c.sport]);
    const primary=btn('',()=>{}),alt=btn('',()=>this.act(0,true));
    this.hud=new SportsHud(this.panel,primary,alt,this.comparison(),c);
    primary.onpointerdown=e=>{e.preventDefault();primary.setPointerCapture(e.pointerId);this.press();};
    primary.onpointerup=()=>this.release();primary.onpointercancel=()=>this.resetInputs();
    primary.onclick=e=>{if(!e.detail&&!this.held)this.act(.1,false);};
    if(c.sport==='swim'){
      // A second touch need not synthesize a click while the first holds the stroke.
      alt.onpointerdown=e=>{if(e.button===0){e.preventDefault();this.act(0,true);}};
      alt.onclick=e=>{if(!e.detail)this.act(0,true);}; // keyboard or assistive activation
    }
    const controls:HTMLElement[]=[primary,alt];
    {
      const camBtn=btn(this.cameraLabel(),()=>this.toggleCamera());
      this.camBtn=camBtn;controls.push(camBtn);
    }
    controls.push(btn('F1 帮助',()=>this.toggleHelp()),btn('退出比赛',()=>this.stop()));
    this.controls(...controls);
    if(c.sport!=='swim'){
      const pad=document.createElement('div');pad.className='sport-stick';pad.setAttribute('aria-label','移动摇杆');
      const thumb=document.createElement('i');pad.append(thumb);
      const move=(e:PointerEvent)=>{const r=pad.getBoundingClientRect();const x=(e.clientX-r.left-r.width/2)/(r.width*.36),z=(e.clientY-r.top-r.height/2)/(r.height*.36);const k=Math.max(1,Math.hypot(x,z));this.stick=[x/k,z/k];thumb.style.transform='translate('+this.stick[0]*24+'px,'+this.stick[1]*24+'px)';};
      pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);move(e);};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))move(e);};
      pad.onlostpointercapture=()=>{this.stick=[0,0];thumb.style.transform='';};this.panel.append(pad);
    }
    const p=this.match.players[0];this.host.slime.teleport([c.x+p.x,c.y,c.z+p.z]);
    this.eye.copy(this.host.ctx.camera.position);this.look.set(c.x+p.x,c.y,c.z+p.z);this.render(1);
  }
  private cameraLabel(){return this.cameraMode==='chase'?'追尾 (V)':'侧视 (V)';}
  private toggleCamera(){
    if(!this.match)return;
    this.cameraMode=this.cameraMode==='chase'?'side':'chase';
    if(this.camBtn)this.camBtn.textContent=tx(this.cameraLabel());
  }
  private input():SportInput{
    const sx=this.stick[0]+Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'));
    const sy=this.stick[1]+Number(this.keys.has('KeyS'))-Number(this.keys.has('KeyW'));
    const chase=this.court?.sport!=='swim'&&this.cameraMode==='chase';
    const dx=chase?-sy:sx,dz=chase?sx:sy;
    const k=Math.max(1,Math.hypot(dx,dz));return {dx:dx/k,dz:dz/k,held:this.held};
  }
  private act(charge:number,alt:boolean){if(!this.help&&this.intro<=0)this.match?.action(charge,alt,this.input());}
  private press(){
    if(this.held||this.match?.breakInPlay||this.match?.ownFlight)return;
    if(this.match?.canCall){this.act(0,false);return;}
    this.held=true;this.charge=0;
    if(this.court?.sport==='swim')this.act(0,false);
  }
  private release(){if(!this.held)return;this.held=false;if(this.court?.sport!=='swim')this.act(Math.min(1,this.charge),false);this.charge=0;}
  private resetInputs(){this.keys.clear();this.stick=[0,0];this.held=false;this.charge=0;}
  private key(e:KeyboardEvent,down:boolean){
    if(!this.active)return;
    if((e.target instanceof HTMLSelectElement)&&!['Escape','F1'].includes(e.code))return;
    if(e.code==='Tab'||e.code==='Enter')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.code==='F1'&&down&&!e.repeat){this.toggleHelp();return;}
    if(e.code==='Escape'&&down&&!e.repeat){if(this.help)this.toggleHelp();else this.stop();return;}
    if(this.help||!this.match||this.result)return;
    if(e.code==='KeyV'&&down&&!e.repeat){this.toggleCamera();return;}
    if(down)this.keys.add(e.code);else this.keys.delete(e.code);
    if(e.code==='KeyF'){if(down&&!e.repeat)this.press();if(!down)this.release();}
    if(e.code==='Space'&&down&&!e.repeat)this.act(0,true);
  }
  update(dt:number){
    if(!this.active||!this.match||document.hidden)return;
    if(this.help){this.camera(dt);return;}
    if(!this.result){
      if(this.match.sport!=='swim'&&this.intro>0&&this.intro<=dt)fairy('whistle',.64);
      this.intro=Math.max(0,this.intro-dt);
      if(this.intro===0){
        let left=Math.min(.15,dt);
        while(left>.000001){
          const slice=Math.min(left,1/60),step=this.match.simulationDelta(slice);
          if(step>0){
            if(this.held)this.charge=Math.min(1,this.charge+step);
            this.match.update(step,this.input());
          }
          left-=slice;
        }
      }
      this.render(dt);
      if(this.match.rank&&!this.match.slowmo&&!this.match.hitstop)this.finish();
    }else{
      this.fans?.update(dt,this.match);
      this.vfx?.update(dt,this.court!,this.match,{input:this.input(),charge:0});this.camera(dt);
    }
  }
  private render(dt:number){
    const c=this.court!,m=this.match!,s=this.host.slime,swim=c.sport==='swim';
    this.fans?.update(dt,m);
    const flip=swim&&m.flipTime?1-m.flipTime/.52:0;
    const roll=m.swimDirection*flip*Math.PI*2;
    const t=m.time,phase=1-this.intro/(swim?1.1:2);
    this.wave-=dt;
    this.depth=T.MathUtils.lerp(this.depth,m.players[0].underwater?1:0,1-Math.exp(-dt*10));
    if(m.banner&&m.banner.seq!==this.lastBanner){
      this.lastBanner=m.banner.seq;
      if(m.banner.tone==='fire'||m.flight?.spin==='power'){this.camPunch=.46;this.camShake=.21;}
      if(swim&&m.swimStarted)s.fishingCastPose(.32);
    }
    if(m.flight?.dunk&&m.flight.kind==='netDrop'&&m.flight.age<.04){this.camPunch=.55;this.camShake=.26;}
    this.camShake=Math.max(0,this.camShake-dt*1.1);
    this.camPunch=Math.max(0,this.camPunch-dt*1.8);
    if(m.hitSeq!==this.lastHitSeq){
      this.lastHitSeq=m.hitSeq;
      const sk=m.flight?.shotKind;
      if(sk==='smash'){
        this.camShake=.22;this.camPunch=.34;
        if(m.flight?.hitter===0){s.fishingCastPose(.20);s.setMood('Happy',.45);}
      }else if(sk==='dive'){
        this.camShake=.14;this.camPunch=.18;
        if(m.flight?.hitter===0){s.dodgePose(.45);s.setMood('Surprised',.45);}
      }else if(m.flight?.hitter===0&&m.net){
        s.fishingCastPose(.24);
      }
    }
    const passTarget=!swim&&!m.net&&m.owner===0&&!m.breakInPlay?m.passTargetIndex():-1;
    m.players.forEach((p,i)=>{
      const dive=swim&&p.wet?Math.min(1,p.distance/1.1):0;
      const x=c.x+p.x-(swim&&p.wet?.55*(1-dive):0),z=c.z+p.z,wet=swim&&p.wet&&dive>=1;
      const length=Math.max(.65,Math.min(1.4,p.athlete.size));
      const draft=i?(waterBirdDraft[p.athlete.asset.slice(6)]*length||.24):.17;
      const wave=swim&&!i&&m.swimStyle==='butterfly'?.084:.033;
      const swimY=wet?T.MathUtils.lerp(-draft,-.152-.46,i?0:this.depth)+wave*Math.sin(t*6+i):.84-(.84+draft)*dive+.55*Math.sin(Math.PI*dive);
      const liftArc=p.lift>0?Math.sin(Math.PI*Math.min(1,p.lift/(p.liftPeak>1.4?.65:.52)))*p.liftPeak:0;
      const diveDrop=p.dive>0?-.14*Math.sin(Math.PI*Math.min(1,p.dive/.52)):0;
      const gather=m.windup?.shooter===i?.22*m.shotLift**2:0;
      const y=c.y+(swim?swimY+(i?0:.28*Math.sin(flip*Math.PI)):Math.max(0,liftArc+diveDrop+gather));
      if(i===0){
        const dtSafe=Math.max(.008,dt);
        const vx=(x-s.position[0])/dtSafe,vy=(y-this.prevPlayerY)/dtSafe,vz=(z-s.position[2])/dtSafe;
        this.prevPlayerY=y;
        const lean=swim?this.depth*m.swimDirection*.24+.36*Math.sin(roll):0;
        s.attachDeck([x,y,z],[lean,Math.sqrt(1-lean*lean),0]);
        if(flip)s.dodgePose(flip);
        if(p.dive>0)s.dodgePose(1-p.dive/.52);
        if(p.lift>0)s.fishingCastPose(.16+.30*Math.sin(Math.PI*p.lift/.65));
        if(swim&&wet&&p.underwater&&!flip)s.fishingCastPose(.31+.11*Math.sin(t*12));s.velocity=[vx,vy,vz];const len=Math.hypot(vx,vz);
        if(len>.12)s.forward=[vx/len,0,vz/len];
        else if(m.net)s.forward=[1,0,0];
        if(swim){
          const r=s.latest?.radii[0]??[.25,.18,.23];
          this.swimCap.scale.set(r[0]*1.01,r[1]*1.06,r[2]*1.01);this.swimCap.rotation.z=roll;
          this.swimCap.position.set(x-r[0]*Math.sin(roll),y+(r[1]+.013)*Math.cos(roll),z);
        }
      }else{
        const model=this.models[i-1],g=model.group;
        const wx=this.intro?T.MathUtils.lerp(c.x+p.x*.8,x,phase):x;
        const wz=this.intro?T.MathUtils.lerp(c.z+c.d*.43,z,phase):z;
        const dx=wx-g.position.x,dz=wz-g.position.z,moving=Math.hypot(dx,dz)>.001;
        if(moving)g.rotation.y=Math.atan2(dx,dz);
        else if(m.net)g.rotation.y=-Math.PI/2;
        g.rotation.z=p.dive>0?Math.sin(Math.PI*p.dive/.52)*(p.z<0?1:-1)*1.05:0;
        g.position.set(wx,y+(p.dive>0?.24:0),wz);g.userData.sportRing.visible=!wet&&i!==passTarget&&m.windup?.shooter!==i;
        const pace=Math.hypot(dx,dz)/Math.max(.001,dt*length);
        model.setPose?.(wet&&p.finish?'float':travelPose(pace,wet),pace);
        const human=this.peopleModels.get(i);
        if(human){
          const strike=m.lastHit===i && m.flight && m.flight.age<.45;
          let action=strike?(m.net?'swing':c.sport==='football'?'kick':'throw'):moving?'run':'idle';
          if(m.windup?.shooter===i&&!moving)action='throw';
          if(swim&&p.wet){
            if(p.distance<1.1)action='dive';
            else if(p.distance>=(p.turns+1)*25-.35)action='wall-touch';
            else if(p.turns&&p.distance<p.turns*25+.7)action='swim-turn';
            else action='swim';
          }
          human.pose(action,t,false);
        }
      }
      if(wet&&!p.finish&&this.wave<=0)(i?disturbAnimalWater:disturbWater)(this.host.ctx,x,z,.18);
      const racket=this.rackets[i];
      if(racket){
        const human=this.peopleModels.get(i);
        if(human){if(racket.parent!==human.hand)human.hand.add(racket);racket.position.set(0,0,0);racket.rotation.x=Math.PI*.45;}
        else{
          const swinging=m.lastHit===i&&m.flight&&m.flight.age<.34;
          const smashSwing=swinging&&m.flight?.shotKind==='smash'?1.75:1;
          const cockBack=i===0&&this.held?-.55*Math.min(1,this.charge):0;
          racket.position.set(x+(p.team?-.26:.26),y+.34,z+.24);
          racket.rotation.x=swinging?-.45*smashSwing:.1;
          racket.rotation.z=(p.team?1:-1)*(.45+cockBack+(swinging?Math.max(0,.34-m.flight!.age)*5.2*smashSwing:0));
        }
      }
    });
    if(this.wave<=0)this.wave=.42;
    for(const i of m.splash.splice(0)){const p=m.players[i];this.host.splash(c.x+p.x,c.z+p.z,c.y-.152);}
    const target=m.displayBall;
    this.ball.position.set(c.x+target.x,c.y+target.y,c.z+target.z);
    const shot=((c.sport==='basketball'||m.flight?.spin==='curve')&&m.flight?.kind==='shot')||(m.net&&m.flight&&m.flight.kind!=='bounce')?m.flight:null;
    this.shotTrail.visible=!!shot;
    if(shot){
      const trailMat=this.shotTrail.material as T.MeshBasicMaterial;
      const sk=shot.shotKind;
      trailMat.color.setHex(shot.spin==='power'?(c.sport==='tennis'?0xc174ff:0xff5621):shot.spin==='curve'?0xff5621:
        shot.perfect?0x3cff89:shot.spin==='slice'?0x67ecff:shot.spin==='topspin'?0xe5ff3a:sk==='smash'?0xff7b24:sk==='drive'?0x9ce9ff:c.sport==='basketball'?0xf4ac52:0xfff5d6);
      trailMat.opacity=sk==='smash'?.86:sk==='drive'?.64:.48;
      const trailSpan=m.net?(sk==='smash'?.26:.38):.62;
      const trailW=shot.spin==='power'||shot.spin==='curve'?.15:sk==='smash'?.095:m.net?.052:.075;
      this.shotTrail.position.set(c.x,c.y,c.z);
      const points=this.shotTrail.geometry.getAttribute('position');
      for(let i=0;i<=8;i++){
        const fraction=i/8,pt=flightPosition(shot,Math.max(0,shot.age-trailSpan*(1-fraction))),width=trailW*fraction;
        points.setXYZ(i*2,pt.x,pt.y+width,pt.z);points.setXYZ(i*2+1,pt.x,pt.y-width,pt.z);
      }
      points.needsUpdate=true;
    }
    this.gear.position.copy(this.ball.position);
    if(c.sport==='badminton'){
      if(m.flight){
        const p0=flightPosition(m.flight,Math.max(0,m.flight.age-.018)),p1=flightPosition(m.flight,m.flight.age+.018);
        const dir=new T.Vector3(p1.x-p0.x,p1.y-p0.y,p1.z-p0.z);
        if(dir.lengthSq()>1e-6){
          dir.normalize();
          this.gear.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().negate());
          this.gear.position.addScaledVector(dir,-.09);
        }
      }else{this.gear.quaternion.identity();this.gear.position.y+=.10;}
    }
    if(c.sport==='basketball'||c.sport==='football')this.gear.rotation.z=-m.ball.x*2;
    const landing=m.net&&m.flight&&m.players[m.flight.hitter].team===1||m.flight?.kind==='rebound';
    this.shadow.scale.setScalar(1);
    this.shadow.position.set(c.x+target.x,c.y+.055,c.z+target.z);
    this.shadow.visible=!swim&&!landing&&!(c.sport==='basketball'&&m.owner===0);
    const input=this.input();
    this.vfx?.update(dt,c,m,{input,charge:this.charge});
    this.camera(dt);
    if(m.breakInPlay){this.held=false;this.charge=0;}
    this.hud?.update(m,this.charge,this.held,this.intro,this.host.ctx.camera,s.position,input.dx);
  }
  private camera(dt:number){
    const c=this.court!,m=this.match!,p=m.players[0],wide=c.sport==='football',net=m.net,swim=c.sport==='swim',basketball=c.sport==='basketball';
    const aspect=Math.max(.4,this.host.ctx.camera.aspect);
    const target=new T.Vector3(),desiredEye=new T.Vector3();
    if(swim&&this.cameraMode==='chase'){
      const dir=m.swimDirection;
      target.set(c.x+p.x+dir*2,c.y,c.z+p.z);
      desiredEye.set(c.x+p.x-dir*6.2,c.y+3.6-this.depth*.6,c.z+p.z+.45);
    }else if(!swim&&this.cameraMode==='chase'){
      if(net){
        const bad=c.sport==='badminton';
        const pull=bad?(aspect<1?11.5:7.3):(aspect<1?12.6:8.8);
        const minX=bad?-m.length-1.4:-m.length-2.2;
        const eyeH=(bad?(aspect<1?6.25:5.3):(aspect<1?11.8:8.25))+Math.max(0,m.ball.y-2.1)*.32+(p.lift>0?.32:0);
        target.set(c.x+p.x*(bad?.39:.50)+m.ball.x*.15,c.y+(aspect<1?-.55:.22)+m.ball.y*.16,c.z+p.z*.28+m.ball.z*.28);
        desiredEye.set(c.x+Math.min(p.x-pull,minX),c.y+eyeH,c.z+p.z*.52);
      }else if(basketball){
        const pull=aspect<1?7.8/Math.max(.55,aspect*1.1):6.2;
        target.set(c.x+Math.max(p.x+3,12.425)*.85,c.y+1.65+m.ball.y*.25,c.z+m.ball.z*.35);
        desiredEye.set(c.x+Math.min(p.x-pull,3.2),c.y+(aspect<1?5.2:4.1),c.z+p.z*.55);
      }else{
        const x=m.ball.x+T.MathUtils.clamp((p.x-m.ball.x)*.52,-5,5);
        const z=m.ball.z+T.MathUtils.clamp((p.z-m.ball.z)*.45,-3*aspect,3*aspect);
        target.set(c.x+x+3,c.y+1,c.z+z);
        desiredEye.set(c.x+x-(aspect<1?14:10),c.y+6.2,c.z+z);
      }
    }else{
      target.set(c.x+(net?p.x*.24:swim?p.x:p.x*.72+m.ball.x*.28),c.y+.65,c.z+(swim?0:net?p.z*.25:p.z*.7+m.ball.z*.3));
      if(basketball){
        target.x=c.x+(Math.min(p.x,m.ball.x,12.425)+Math.max(p.x,m.ball.x,12.425))*.5;
        target.y=c.y+1.7+.20*m.ball.y;
      }
      let radius=swim?11-this.depth*1.35:c.sport==='tennis'?Math.max(18,13/aspect):net?Math.max(11,8/aspect):Math.max(13,11.8/aspect);
      if(wide){
        const b=m.ball,clamp=T.MathUtils.clamp;
        const nearGoal=Math.abs(b.x)>36&&Math.abs(b.z)<20;
        radius=nearGoal?16:clamp(17+.25*Math.hypot(p.x-b.x,p.z-b.z),17,25);
        // Keep zoom independent of target changes. Pan partway along a short outlet.
        const portrait=clamp((1-aspect)/.55,0,1);
        radius+=portrait*(nearGoal?2.5:5.5);
        const receiver=m.owner===0&&portrait&&!m.breakInPlay?m.players[m.passTargetIndex()]:null;
        // Keep both ends in view through a tap. Ease back to the ball as the kick charges.
        const view=receiver?portrait*clamp((.64-this.charge)/.36,0,1):0;
        const pan=receiver?clamp((receiver.x-b.x)*.54,-4,4)*view:0;
        const bound=radius*.25*Math.min(1,aspect)+view*1.5;
        const lead=m.flight?clamp((m.flight.to.x-b.x)*.15,-2,2):0;
        target.set(c.x+b.x+clamp((p.x-b.x)*.42+lead+pan,-bound,bound),c.y+.45,c.z+b.z+clamp((p.z-b.z)*.4,-4,4));
      }
      desiredEye.copy(target);desiredEye.y+=radius*(basketball?.46:wide?.58:.77);desiredEye.z+=radius;
      // Let the stands show behind midfield as the teams enter. Settle before kickoff.
      if(wide&&this.intro>0)desiredEye.y-=radius*.32*T.MathUtils.smoothstep(this.intro,.55,1.45);
    }
    this.look.lerp(target,1-Math.exp(-dt*9));
    this.eye.lerp(desiredEye,1-Math.exp(-dt*8));
    const ctx=this.host.ctx,finalEye=this.eye.clone();
    if(this.camPunch>0){
      const dir=this.look.clone().sub(finalEye).normalize();
      finalEye.addScaledVector(dir,this.camPunch*1.1);
    }
    if(this.camShake>0){
      finalEye.x+=Math.sin(m.time*58)*this.camShake*.35;
      finalEye.y+=Math.cos(m.time*71)*this.camShake*.45;
    }
    ctx.camera.position.copy(finalEye);ctx.controls.target.copy(this.look);ctx.camera.lookAt(this.look);ctx.camera.updateMatrixWorld();
  }
  private finish(){
    const m=this.match!,sport=this.court!.sport;
    this.result=settleSport(this.host.life,this.id,sport,m.rank,this.host.day());
    if(!this.result){this.stop();return;}
    const best=updateSportBest(this.host.life,sport,m.net?m.longestRally:sport==='swim'?Math.round(m.players[0].finish*1000):sport==='basketball'?m.greenMakes:m.score[0],m.swimDistance);
    recordRoutineAction(this.host.life,'sport_match',1,this.host.day());
    this.host.save();this.resetInputs();const r=this.result;
    if(r.rank===1)celebrate('victory');else fairy('result',.72);
    this.host.slime.setMood(r.rank===1?'Happy':'Surprised',1.4);
    this.panel.className='sports-panel';this.title(tx(sportsNames[sport])+' · '+(sport==='swim'?tx(L('第 {n} 名','Place {n}'),{n:r.rank}):tx(r.rank===1?'获胜':'完赛')));
    this.paragraph(tx('贝壳')+' +'+r.shells+' · '+tx('运动能力')+' '+r.before+' → '+r.after);
    if(r.cupTitle)this.paragraph('🏆 '+tx(r.cupTitle)+' +'+r.cupBonus+' '+tx('贝壳')).className='sport-award';
    if(best.isNewBest)this.paragraph('🎉 '+tx('新纪录！')+' '+recordUnit(sport,m.swimDistance)+' '+(sport==='swim'?(best.best/1000).toFixed(3)+' s':best.best)).className='sport-award';
    const log=sportsLog(this.host.life);this.paragraph(tx('今日训练')+' '+log.trained+'/4'+(log.trained>=4?' · '+tx('再赛仍可赚贝壳'):''));
    this.resultText=sport==='swim'?m.swimDistance+' m · '+tx('折返')+' '+m.splits.map(t=>t.toFixed(2)).join(' / ')+' s · '+tx('总用时')+' '+m.players[0].finish.toFixed(3)+' s':
      tx('比分')+' '+m.score.join(' : ')+(sport==='basketball'?' · '+tx('投中 / 出手')+' '+m.made[0]+'/'+m.attempts[0]+' – '+m.made[1]+'/'+m.attempts[1]:'');
    this.paragraph(this.resultText);this.paragraph(highlights(m));if(this.previousText)this.paragraph(tx('上场')+' · '+this.previousText);
    this.paragraph([0,1].map(team=>tx(team?'对手':'我方')+'  '+m.players.filter(p=>p.team===team).map(p=>tx(p.athlete.name)).join(' / ')).join(' · '));
    this.controls(btn('原阵再赛',()=>this.start()),btn('换伙伴',()=>this.lobby()),btn('F1 帮助',()=>this.toggleHelp()),btn('回场边',()=>this.stop()));
  }
  private clearMatch(){
    this.fans?.dispose();this.fans=undefined;
    this.vfx?.dispose();this.vfx=undefined;this.hud=undefined;
    const disposable=new Set<{dispose:()=>void}>();
    for(const o of [...this.gear.children,...this.rackets]){
      if(o.name!=='比赛用球')o.traverse(n=>{if(n instanceof T.Mesh){disposable.add(n.geometry);disposable.add(n.material);}});
      o.removeFromParent();
    }
    disposable.forEach(o=>o.dispose());this.rackets=[];this.gear.rotation.set(0,0,0);
    for(const m of this.models){const r=m.group.userData.sportRing;r.geometry.dispose();r.material.dispose();r.removeFromParent();m.dispose();m.group.removeFromParent();}
    this.models=[];this.peopleModels.clear();this.match=null;this.group.visible=false;
  }
  stop(){
    if(!this.court)return;
    this.clearMatch();this.resetInputs();this.result=null;this.help=false;this.helpView.hidden=true;this.panel.hidden=true;this.court=null;
    document.body.classList.remove('sports-open');const s=this.host.slime;s.releaseDeck();s.inputLock=this.locked;s.teleport(this.origin);s.keys.clear();s.setMenuPointer('sports',false);
  }
}
