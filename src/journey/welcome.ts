import type {SaveData} from '../game/save-codec';
import {milestones,presents,received,welcomeTotal,freeRation,freeYardItem,type Milestone} from '../life/welcome';
import {l} from './projects';
import './welcome.css';

export function renderWelcome(body:HTMLElement,s:SaveData){
  const life=s.life;
  const letter=document.createElement('article');
  letter.className='welcome-letter';
  body.append(letter);
  const add=(tag:string,text:string,cls='')=>{
    const el=document.createElement(tag);
    el.textContent=text;
    el.className=cls;
    letter.append(el);
    return el;
  };
  add('small',l('凝露港来信  /  01','LETTERS FROM DEW HARBOR  /  01'));
  add('h3',l('给刚上岸的小史莱姆','To the little slime who just came ashore'));
  add('p',l('早上收网时，我们捞到一顶小草帽。试了一圈，谁戴都太小。看见你从浪花里探出头，才知道它在等谁。','This morning we pulled a tiny straw hat out of our fishing net. It was too small for everyone. Then you peeked out of the waves, and we knew who it was waiting for.'));
  add('p',l('给你留了一张长椅。挑个看得见晚霞的地方放下吧。哪天想找人一起坐，我们就在码头。','We saved you a bench. Put it somewhere with a view of the sunset. If you want company, you’ll find us down at the pier.'));
  add('p',l('—— 凝露港的街坊们','With love, your neighbors at Dew Harbor'),'welcome-by');
  if(s.island==='studio'||life.home?.creative){
    add('p',l('你正在创造岛。这里建造免费，迎新进度和发奖请回养成岛查看。','You’re on Creative Island. Building here is free. Return to Garden Island for your welcome gifts and progress.'));
    return;
  }
  const total=welcomeTotal(life);
  add('strong',l('已收到的迎新礼','Welcome gifts received')+'   '+total+' / 888 '+l('贝壳','shells')).dataset.welcomeTotal=String(total);
  add('p',l('任选顺序，完成后自动到账。没有期限，不计入宠物名额所需的收入。','Complete in any order. Gifts arrive automatically, never expire and do not count toward pet capacity.'));
  const labels:Record<Milestone,string>={
    arrival:l('抵达养成岛','Arrive on Garden Island'),
    adopt:l('领养一只伙伴','Adopt a companion'),
    build:l('放下首件物件、积木或建成港口设施','Place an object or block, or build a port facility'),
    harvest:l('收获一次成熟作物','Harvest a ripe crop'),
    explore:l('解开一处岛上秘密，或抵达一座外岛','Solve an island secret or reach an outer island')
  };
  for(const k of milestones){
    const paid=received(life,k),row=add('div',labels[k],'welcome-step');
    row.dataset.paid=String(paid);
    const amount=document.createElement('b');
    amount.textContent=(paid?l('✓ 已收','✓ Paid'):l('待达成','Open'))+'  +'+presents[k];
    row.append(amount);
  }
  if(life.records['home-starter-grant']===1)add('p',l('旧版已送的 40 贝壳计入抵达礼，本次补齐 248。','Your earlier 40 shells count toward the arrival gift. We added the remaining 248.'));
  add('strong',l('随信附上','Enclosed'));
  add('p',l('凝露小草帽 · 手账的外观与成就里可试戴。','Dewdrop sunhat · Try it on under Looks & awards.'));
  add('p',l('混合种子包 · 每种作物 5 粒，已放入背包。','Mixed seeds · Five of each crop, delivered to your bag.'));
  add('p',freeRation(life)?l('伙伴口粮 ×1 · 在伙伴面板免费备粮或补喂一次。','One pet meal · Stock or feed once for free in Companions.'):l('伙伴口粮 · 已使用','Pet meal · Used'));
  const names=[['bench','木长椅','Bench'],['pergola','花架','Pergola'],['lantern','石灯笼','Stone lantern']];
  add('p',l('庭院套装 · 在家园建造的素材库单独摆放，每种首件免费。','Garden set · Place each piece individually from the home Build library. The first of each is free.'));
  add('div',names.map(([id,zh,en])=>l(zh,en)+(freeYardItem(life,id)?' ×1':' ✓')).join('   ·   '),'welcome-items');
}
