import {beijingDay} from '../life/clock';
import * as T from 'three';
import {personById} from '../../content/people';
import {playCue,playHouseNote} from '../audio/effects';
import {L,onLocale,tx,type Copy} from '../i18n/locale';
import type {LifeData} from '../life/state';
import {ensureHome} from '../life/state';
import {changeShells} from '../life/shell-wallet';
import {addHomeXp} from '../life/unlocks';
import {grantBuff} from '../life/cooking';
import type {Interactable} from '../zones/types';
import type {Box} from '../slime/types';
import {HOUSE,housePoint} from './ninglu-layout';
import {guests,rooms,visitRoom,Pairs,TideGame,type Guest,type Room} from './hanlu-games';
import {createPersonModel,type PersonModel} from './people/model';
import {spawnPackModel,type SpawnedPackModel} from './model-pack';
import './hanlu-visits.css';

const tr=(zh:string,en:string)=>tx(L(zh,en));
const ingredients=[L('米粉','Rice flour'),L('花蜜','Nectar'),L('青梅','Plum'),L('竹叶','Bamboo')];
const notes=[L('宫','Do'),L('商','Re'),L('角','Mi'),L('徵','Sol'),L('羽','La')];
const lamps=[L('琥珀','Amber'),L('碧水','Jade'),L('桃花','Peach')];
const tileFaces=['✿','❖','☾','✦'];
const cardFaces=['☾','❀','♧','✧','☀'];
const button=(key:string,label:string,kind='',disabled=false)=>
  `<button type="button" data-visit="${key}" class="${kind}" ${disabled?'disabled':''}>${label}</button>`;
const saved=(g:Guest,action:string)=>'hanlu-'+g.id+'-'+action;
interface Host{
  life:LifeData;scene:T.Scene;lock(on:boolean):void;save():void;
  furniture:Box[];position():readonly number[];
}

export class HanluVisits{
  private dialog=document.createElement('dialog');
  private guest?:Guest;
  private room?:Room;
  private human?:PersonModel;
  private animal?:SpawnedPackModel;
  private seat?:Room;
  private cards=new TideGame();
  private pairs=new Pairs();
  private cooked=0;
  private served=false;
  private played=0;
  private wrong=false;
  private help=false;
  private choosing=false;
  private resting=false;
  private clock=0;
  private reaction=0;
  private lamp=new T.Group();
  private silk=new T.MeshBasicMaterial();
  private replay?:number;
  private highlight=-1;
  get open(){return this.dialog.open;}
  private get records(){return this.host.life.records;}

  constructor(private host:Host){
    this.dialog.className='hanlu';
    this.dialog.dataset.i18nSkip='';
    document.body.append(this.dialog);
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.back();});
    this.dialog.onclick=e=>{
      const action=(e.target as HTMLElement).closest('button')?.dataset.visit;
      if(action)this.act(action);
    };
    window.addEventListener('keydown',e=>{
      if(!this.open)return;
      e.stopImmediatePropagation();
      if(e.code==='F1'||e.code==='Escape'){
        e.preventDefault();
        if(!e.repeat)this.act(e.code==='F1'?'help':'back');
      }
    },true);
    onLocale(()=>{if(this.open)this.paint();});
    // A freestanding lantern on the empty side of the master bed.
    this.lamp.name='hanlu-night-light';
    this.lamp.position.fromArray(housePoint(-9.62,-7.7,3.38));
    const wood=new T.MeshStandardMaterial({color:0x744325});
    const piece=(r:number,h:number,y:number,mat:T.Material)=>{
      const m=new T.Mesh(new T.CylinderGeometry(r,r,h,8),mat);
      m.position.y=y;this.lamp.add(m);
    };
    piece(.15,.07,.035,wood);piece(.026,.39,.265,wood);
    piece(.15,.035,.4775,wood);piece(.13,.26,.625,this.silk);piece(.15,.035,.7725,wood);
    this.host.scene.add(this.lamp);
  }

  spots():Interactable[]{
    const room=visitRoom(this.host.position());
    if(!room||this.open)return [];
    const position=housePoint(room.x,-5.4,rooms.indexOf(room)<4?.1:3.38);
    return [{id:'hanlu-'+room.id,position,radius:3.1,
      prompt:()=>({title:tx(room.name)+' · '+tx(room.act),
        sub:this.guest?tx(this.guest.name)+tr(' 在等你',' is here'):tr('按 F 或点这里邀客','Press F or tap to invite')}),
      act:()=>{
        if(visitRoom(this.host.position())!==room||this.open)return;
        this.room=room;this.help=false;this.wrong=false;
        this.choosing=!this.guest&&room.id!=='study'&&room.id!=='master';
        this.host.lock(true);this.paint();this.dialog.showModal();
      }}];
  }

  update(dt:number){
    this.clock+=dt;
    this.reaction=Math.max(0,this.reaction-dt);
    const lamp=this.records['hanlu-lamp']??0;
    this.lamp.visible=lamp>0;
    if(lamp)this.silk.color.setHex([0,0xffce72,0x7affdc,0xff9d98][lamp]);
    const p=this.host.position();
    if(!this.guest)return;
    const room=visitRoom(p);
    if(Math.hypot(p[0]-HOUSE.x,p[2]-HOUSE.z)>15){this.dismiss();return;}
    // The existing travelling companion already has a body in this scene.
    if(this.guest.id===this.host.life.people?.following){this.clearActor();return;}
    const actor=this.human?.group??this.animal?.group;
    if(!room){if(actor)actor.visible=false;this.seat=undefined;return;}
    if(!actor){
      const person=personById.get(this.guest.id);
      if(person)this.human=createPersonModel(person);
      else this.animal=spawnPackModel(T,this.guest.id,.57,{companion:true,outline:false,placeholder:false});
      this.host.scene.add(this.human?.group??this.animal!.group);
    }
    const body:T.Group=this.human?.group??this.animal!.group;
    if(this.seat!==room){
      this.seat=room;
      const y=rooms.indexOf(room)<4?.1:3.38;
      const candidates=[[room.seat,room.z],[room.seat,-5.22],[2*room.x-room.seat,-5.22]];
      const at=candidates.map(([x,z])=>housePoint(x,z,y)).find(([x,h,z])=>
        !this.host.furniture.some(b=>b.max[1]>h&&b.min[1]<h+1.3&&x>b.min[0]-.29&&x<b.max[0]+.29&&z>b.min[2]-.29&&z<b.max[2]+.29));
      body.visible=!!at;
      if(at)body.position.fromArray(at);
      if(this.human)body.scale.setScalar(.76);
    }
    const dx=p[0]-body.position.x,dz=p[2]-body.position.z;
    body.rotation.y=Math.atan2(dx,dz);
    const asleep=this.resting&&room.id==='guest';
    if(asleep){
      body.position.fromArray(housePoint(-4.43,this.human?-6.36:-7.05,3.91));
      if(this.human)body.position.y-=.42*this.human.height/1.77*body.scale.y;
      body.rotation.y=0;
    }
    this.human?.pose(asleep?'sit':this.reaction?'talk':'ambient',this.clock,false);
    this.animal?.setPose?.(asleep?'sleep':this.reaction?'happy':'idle');
  }

  private clearActor(){
    this.human?.group.removeFromParent();this.human?.dispose();this.human=undefined;
    this.animal?.dispose();this.animal=undefined;this.seat=undefined;
  }
  private dismiss(){
    this.clearActor();this.guest=undefined;this.resting=false;
    this.cards=new TideGame();this.pairs=new Pairs();
    this.cooked=this.played=0;this.served=false;
    this.stopSong();
  }
  private back(){
    if(this.help){this.help=false;this.paint();return;}
    if(this.choosing&&this.guest){this.choosing=false;this.paint();return;}
    this.stopSong();this.dialog.close();this.host.lock(false);
  }
  private remember(action:string){
    const key=saved(this.guest!,action);
    this.records[key]=(this.records[key]??0)+1;
    // Grant real daily-capped shells, XP, buffs, and ranch companion affection for Hanlu House hosting!
    const dayKey=beijingDay();
    const rewardKey='hanlu-reward-'+action+'-'+dayKey;
    if(['win','treat','song','pairs','rest'].includes(action)&&!this.records[rewardKey]){
      this.records[rewardKey]=1;
      const shells=action==='win'?12:action==='pairs'?10:8;
      changeShells(this.host.life,shells,'earn','people');
      addHomeXp(this.host.life,12);
      if(action==='treat')grantBuff(this.host.life,'harvest_luck','🍵 寒露茶点',12*60_000,'hanlu-treat',Date.now());
      if(action==='song')grantBuff(this.host.life,'fishing_bar','🎵 琴音静心',12*60_000,'hanlu-song',Date.now());
      if(action==='rest')grantBuff(this.host.life,'move_speed','🌙 客舍安眠',12*60_000,'hanlu-rest',Date.now());
      const home=ensureHome(this.host.life);
      const pal=home.ranch?.animals.find(a=>a.speciesId===this.guest!.id)||home.ranch?.animals.find(a=>a.following);
      if(pal){pal.affection=Math.min(500,pal.affection+20);pal.mood=100;}
    }
    this.host.save();this.reaction=1.6;playCue('friend');
  }
  private stopSong(){
    window.clearTimeout(this.replay);this.highlight=-1;
  }
  private demo(i=0){
    this.stopSong();
    if(!this.guest||i>=this.guest.song.length){this.paint();return;}
    this.highlight=this.guest.song[i];playHouseNote(this.highlight);
    this.paint();this.replay=window.setTimeout(()=>this.demo(i+1),530);
  }

  private act(action:string){
    if(action==='back'){this.back();return;}
    if(action==='help'){this.stopSong();this.help=!this.help;this.paint();return;}
    const [cmd,value]=action.split(':'),n=Number(value);
    this.stopSong();
    this.wrong=false;
    if(cmd==='invite'){
      this.dismiss();this.guest=guests[n];this.choosing=false;this.update(0);this.remember('visit');
    }else if(cmd==='choose')this.choosing=true;
    else if(cmd==='bye'){this.dismiss();this.choosing=false;this.back();return;}
    else if(cmd==='lamp'){this.records['hanlu-lamp']=n;this.host.save();this.update(0);}
    else if(this.guest){
      const g=this.guest;
      switch(cmd){
        case 'card':
          if(this.cards.play(n)){
            this.reaction=.9;
            if(this.cards.done)this.remember(this.cards.mine>this.cards.theirs?'win':this.cards.mine===this.cards.theirs?'draw':'loss');
            else playCue('shell',.45);
          }
          break;
        case 'deal':this.cards=new TideGame();break;
        case 'cook':
          if(g.recipe[this.cooked]===n){this.cooked++;playCue('plant');}
          else this.wrong=true;
          if(this.cooked===3)this.reaction=1;
          break;
        case 'serve':
          if(this.cooked===3&&!this.served){this.served=true;this.remember('treat');}
          break;
        case 'demo':this.demo();return;
        case 'note':
          playHouseNote(n);
          if(g.song[this.played]===n)this.played++;
          else this.wrong=true;
          if(this.played===5)this.remember('song');
          break;
        case 'again':this.played=0;break;
        case 'flip':
          this.pairs.flip(n);
          if(this.pairs.done)this.remember('pairs');
          else playCue('shell',.4);
          break;
        case 'shuffle':this.pairs=new Pairs();break;
        case 'rest':this.resting=!this.resting;this.seat=undefined;this.update(0);if(this.resting)this.remember('rest');break;
      }
    }
    this.paint();
  }

  private paint(){
    const room=this.room!,g=this.guest;
    const title=this.help?tr('待客指南','Hosting guide'):this.choosing?tr('请谁来做客？','Who will you invite?'):tx(room.act);
    const content=this.help?this.instructions():this.choosing?this.invitations():this.activity(room,g);
    this.dialog.innerHTML=`<header><small>${tr('寒露居','Hanlu House')}　/　${tx(room.name)}</small>
      ${this.help?'':button('help',tr('F1 帮助','F1 Help'))}
      ${button('back',this.help||this.choosing&&g?tr('返回','Back'):tr('关闭','Close'))}</header>
      <h2>${title}</h2><section>${content}</section>
      ${this.help?button('back',tr('回到原处','Return'),'primary'):this.choosing?'':`<footer>
        ${g?'<b>'+g.mark+' '+tx(g.name)+'</b>':''}
        ${button('choose',g?tr('换客','Switch'):tr('邀请客人','Invite'))}
        ${g?button('bye',tr('送客','Say goodbye')):''}</footer>`}`;
    this.dialog.scrollTop=0;
  }

  private instructions(){
    return '<p>'+[
      tr('从月门进院，走进主楼任一房间，按 F 或点提示邀请一位客人。关闭面板后可自由走动，客人会到下一间屋等你。','Enter the main house through the moon gate. Press F or tap a room prompt to invite a guest. Close the panel and meet them in another room.'),
      tr('一楼从左往右是厨房、餐室、会客厅、书房。按食谱从左到右点三样材料，点错可重选。去隔壁餐室端上点心，书房可翻来客簿。','Downstairs from the left are the kitchen, dining room, parlor and study. Tap three ingredients in recipe order. Retry mistakes, serve next door, then read the guestbook in the study.'),
      tr('会客厅看客人亮的牌。涨潮比大，退潮比小，同点不计分。每张只能用一次，末轮值两分。打完第五张结算，输赢都记，随时可再来。','In the parlor, see the guest’s card first. High wins on a rising tide and low on a falling tide. Ties score zero. Use each card once. The last card scores double and ends the game. All results count. Play again anytime.'),
      tr('走中间楼梯，尽头右转再折回走廊。二楼从左到右可选夜灯、留宿、翻四对花牌、弹琴。听示范或看谱依次点五音，错了接着弹。','Climb the middle stairs, turn right at the top and double back to the gallery. Upstairs from the left, choose a light, offer a bed, match four pairs or play music. Follow the demo or score for five notes. Retry the missed note.'),
      tr('都可选玩。关闭面板、打开帮助会保留这局。换客、送客、远离小院或刷新会结束本次来访，只保存来客簿与灯色。','Everything is optional. Closing the panel or opening help keeps your game. Switching, saying goodbye, leaving the grounds or reloading ends the visit. Only the guestbook and lamp are saved.'),
    ].join('</p><p>')+'</p>';
  }

  private invitations(){
    return `<div class="invitations">${guests.map((g,i)=>button('invite:'+i,`<i>${g.mark}</i><b>${tx(g.name)}</b><small>${tx(g.dish)}</small>`,'',g===this.guest)).join('')}</div>
      <p>${this.guest?tr('换客会结束本次来访和未完的牌局。','Switching ends the visit and unfinished games.'):tr('客人会陪你串门。喜欢的点心可以去一楼左边的厨房做。','Your guest joins you in each room. Make their treat in the downstairs kitchen on the left.')}</p>`;
  }

  private activity(room:Room,g?:Guest){
    if(room.id==='master'){
      return `<p>${tr('床边的灯会记住你喜欢的颜色。','Your bedside light remembers your color.')}</p><div class="choices">${[L('熄灯','Off'),...lamps].map((l,i)=>button('lamp:'+i,tx(l),(this.records['hanlu-lamp']??0)===i?'primary':'')).join('')}</div>`;
    }
    if(room.id==='study'){
      return guests.map(who=>{
        const n=(id:string)=>this.records[saved(who,id)]??0;
        return `<article><b>${who.mark}　${tx(who.name)}</b>　${tr('来访','Visits')} × ${n('visit')}
          <small>${tr('胜 / 平 / 负','W / D / L')}　${n('win')} / ${n('draw')} / ${n('loss')}</small>
          <small>${tr('茶点','Tea')} ${n('treat')} · ${tr('翻牌','Pairs')} ${n('pairs')} · ${tr('合奏','Duets')} ${n('song')} · ${tr('留宿','Stays')} ${n('rest')}</small></article>`;
      }).join('');
    }
    if(!g)return '';
    const message=this.wrong?tr('再试一下，前面的都对了。','Try again. Your earlier steps still count.'):'';
    switch(room.id){
      case 'salon':return this.table(g);
      case 'kitchen':return `<p>${tx(g.dish)} · ${this.cooked} / 3</p>
        ${this.cooked===3?'<h3>'+ (this.served?tr('点心已享用。','Treat served.'):tr('出炉啦！去右边的餐室端上桌。','Ready! Serve next door on the right.'))+'</h3>':
          this.score(g.recipe,ingredients,this.cooked)+'<div class="choices">'+ingredients.map((v,i)=>button('cook:'+i,tx(v))).join('')+'</div><p>'+message+'</p>'}`;
      case 'dining':
        if(this.served)return '<h3>'+tx(g.dish)+tr('吃完了，盘里只剩几粒糖霜。',' is gone. Only a dusting of sugar remains.')+'</h3>';
        return '<p>'+tx(g.name)+tr('想尝尝',' would love ')+tx(g.dish)+'</p>'+
          (this.cooked===3?button('serve',tr('端上茶点','Serve the treat'),'primary'):'<p>'+tr('先去左边厨房做好点心，再回到这里。','Make it next door on the left, then come back.')+'</p>');
      case 'guest':return '<p>'+tx(g.name)+(this.resting?tr('在客房小憩。',' is resting.'):tr('还想坐一会儿。',' is still awake.'))+'</p>'+
        button('rest',this.resting?tr('继续玩','Resume play'):tr('留客小憩','Offer a rest'),'primary');
      case 'play':{
        const game=this.pairs;
        return `<p>${tr('翻出四对相同的花纹','Match four pairs')} · ${game.moves} ${tr('次','tries')}</p><div class="pairs">${game.tiles.map((v,i)=>{
          const found=game.found.has(i),shown=found||game.up.includes(i);
          return button('flip:'+i,shown?tileFaces[v]:'⁕',found?'matched':shown?'':'concealed',found);
        }).join('')}</div>${game.done?button('shuffle',tr('全部配对 · 再玩','All matched · Again'),'primary'):''}`;
      }
      case 'music':return this.score(g.song,notes,this.played)+
        (this.played===5?button('again',tr('合奏完成 · 再弹','Duet complete · Again'),'primary'):
        `<div class="strings">${notes.map((note,i)=>button('note:'+i,tx(note),this.highlight===i?'primary':'')).join('')}</div>
        <p>${message||tr('跟着谱子从左往右弹。','Play the score from left to right.')}</p>${button('demo',tr('听示范','Listen'))}`);
    }
  }

  private score(seq:readonly number[],labels:Copy[],next:number){
    return '<div class="score">'+seq.map((v,i)=>`<span class="${i<next?'played':i===next?'next':''}">${tx(labels[v])}</span>`).join('')+'</div>';
  }

  private table(g:Guest){
    const c=this.cards,prev=c.rounds.at(-1);
    const status=c.mine===c.theirs?tr('平局','Draw'):c.mine>c.theirs?tr('你赢了','You win'):tr('客人获胜','Guest wins');
    const hand=[1,2,3,4,5].map(n=>button('card:'+n,`<i>${cardFaces[n-1]}</i>${n}`,'',!c.hand.includes(n))).join('');
    return `<div class="tally">${tr('你','You')} <b>${c.mine}　·　${c.theirs}</b> ${tx(g.name)}</div>
      ${c.done?`<h3>${status} · ${tr('已收入来客簿','In the guestbook')}</h3>`:
      `<div class="tide"><div>${c.turn+1} / 5　${c.turn===4?tr('双倍','Double'):''}
        <h3>${c.tides[c.turn]>0?tr('↑ 涨潮 · 大牌赢','↑ Rising · High wins'):tr('↓ 退潮 · 小牌赢','↓ Falling · Low wins')}</h3></div>
        <strong>${c.opponent[c.turn]}</strong></div>`}
      <p>${prev?tr('上轮','Last')+'　'+prev.mine+' / '+prev.theirs+'　'+(prev.gain===0?tr('同点','Tie'):prev.gain>0?tr('你 +','You +')+prev.gain:tx(g.name)+' +'+(-prev.gain)):tr('右边是客人的牌。每张用一次，末轮双倍。','Guest card on right. Play each once. Last round counts twice.')}</p>
      ${c.done?button('deal',tr('再来一局','Deal again'),'primary'):'<div class="hand">'+hand+'</div>'}`;
  }
}
