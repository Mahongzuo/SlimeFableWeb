import {setAction,type ArtId} from '../ui/action-art';
import {pierGuide} from './duck-hop/story';
import {onLocale, tx,L} from '../i18n/locale';

const compassArrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'] as const;

export function formatCompassBearing(
  fromX: number,
  fromZ: number,
  refYaw: number,
  targetX: number,
  targetZ: number,
) {
  const dx = targetX - fromX;
  const dz = targetZ - fromZ;
  const dist = Math.hypot(dx, dz);
  // In boat/player yaw space, forward is (+sin(yaw), +cos(yaw)) and positive delta turns left.
  const rel = Math.atan2(dx, dz) - refYaw;
  // Clockwise screen angle: 0 = ahead, +pi/2 = right, pi = behind, -pi/2 = left.
  const cw = Math.atan2(-Math.sin(rel), Math.cos(rel));
  const sector = (((Math.round(cw / (Math.PI / 4)) % 8) + 8) % 8);
  const distText = dist >= 1000 ? `${(dist / 1000).toFixed(1)}km` : `${Math.round(dist)}m`;
  return {
    arrow: compassArrows[sector],
    dist,
    distText,
    label: `${compassArrows[sector]}${distText}`,
  };
}

export const DOCK = {x: -9.15, z: 6.15};
export const DOCK_BOLLARD = {x: DOCK.x - 1.7, z: DOCK.z - 1.35};
export const voyageHelp = [
  pierGuide,
  ['东北 · 水晶宫岛','从花园港直行，沿两座喷泉中间的坡道登台，穿过扇形拱门进入音乐厅，管风琴在正前方。'],
  ['西南 · 悬崖城堡岛','从海浴港进玻璃厅，靠左绕过泳池，沿最西侧木坡上顶台，右转滑入池中。游到池沿跳出。去红塔则从码头右转走长坡。'],
  ['深蓝礁区','两座新岛都能从栈桥东侧下水，按 C 或点「潜水」看珊瑚和水母，空格或「上浮」返回。落水游到栈桥末端的低坡，回港在金环旁按 F 或点互动。'],
  ['东南 · 亚特兰蒂斯','出海后绕过家园东岸，向东南瞄准水晶，穿过南港防波堤缺口，沿主栈桥侧面的低石阶登岸。穿花园，沿通向水晶的径向拱桥上中央台基。落水可游向港阶或渠岸步梯。'],
  ['西方 · 四津岛','绕到家园西岸向西开，入东钟港后在跳板旁松舵，离船登低阶。沿主街、拱桥向穹厅，厅内折返楼梯通往观景廊。原路回船，也可从南、西、北航道进另外三港。'],
  ['航图与岛上魔法','航门可直达五座外岛。也可驾驶潮燕号，或到柳岸码头乘史莱姆号。回港门在各岛到达码头。'],
  ['前往沧阙岛','从柳岸钓台出海，沿河口向外直航，瞄准两道山嘴中间的水口。两岛最近海岸相距 1000 米；穿过水口后向右驶入东侧港池，在篷船外侧减速松舵。离船游到低石阶，沿货栈上街，经御桥和照潮门登上潮仪台。返程也可直接按 M 查看停泊船位或从山口驶回家园。'],
  [
    '离港准备',
    '在临水书埠西南的柳岸钓台靠近海灯系缆桩按 F 登船，或在钓台区域按 H / 点「启航」直接出海。也可从海岸直接游出，离岸 50 米后能发现远岛，从深水按 F 可直接召船。每趟配 12 发炮弹，码头每 6 贝壳加购 6 发，最多加购 24 发。',
  ],
  [
    '掌舵、漫步与罗盘指引',
    '掌舵时 W 扬帆，S 减速倒航，A / D 转向。按 M 查航线，按 F 或点「松舵」走上甲板，再按 F 掌舵。',
  ],
  [
    '左右舷开炮',
    '转动船身，让目标进入左舷或右舷的 58 米射界。对应按钮显示「可命中」时按 Q 或 E；每炮消耗 1 发，小熊猫装填约 1.7 秒。敌方瞄准时驶离橙色落点。弹尽可满帆拉开 100 米脱离。',
  ],
  [
    '停船、海钓与登岛',
    '和平时按 R 或点「垂钓」，点击水面或按 F 抛竿。浮漂下沉时按 F，按住收线，松开卸力，A / D 逆着鱼的冲刺方向压竿。收竿后留在甲板。远岛可沿沙滩登陆，登岛后按 M 会在地图上标出「史莱姆号（停泊点）」。按 C 入水，空格上浮，C / Shift 下潜；朝船身中部两侧绳梯游去或按 F 登梯回船。',
  ],
  [
    '返航信标与靠港结算',
    '准备返程时，循罗盘「返港」箭头与海面上发光的泊位浮标柱驶回凝露港近海。靠近家园近海或驶入泊位光环后（光环由金转绿），按 H 或点击高亮的「靠港结算」即可兑换贝壳。如果中途游回岸边、未走船梯就回到柳岸钓台，只需在码头按 F / H 点「召回并结算」，同样可以安全收回船只并领走全部贝壳。战败会自动撤回柳岸钓台，已入包的鱼保留，本趟货箱和余弹损失。',
  ],
];
interface WaterNav {
  zone:string;
  depth?:number;
  routes:{name:string;bearing:ReturnType<typeof formatCompassBearing>}[];
}
const waterActions:Record<string,[string,ArtId,string,string]>={
  dive:['form','dive','C','潜水'],KeyC:['form','dive','C','下潜'],Space:['jump','rise','Space','上浮'],
  board:['dodge','ladder','F','登梯'],summon:['dodge','boat','F','召船登甲板'],surface:['dodge','surface','F','浮出'],
};
export class VoyageControls {
  private summary=document.createElement('button');
  private routes=document.createElement('div');
  private selected='';
  private water=false;
  private expanded=false;
  private lastNav?:WaterNav;
  private labels=new Map<string,string>();
  readonly el = document.createElement('section');
  private info = document.createElement('span');
  private buttons = new Map<string, HTMLButtonElement>();
  private row = document.createElement('div');
  private guide = document.createElement('div');
  helpOpen = false;
  constructor(
    private action: (id: string) => void,
    private hold: (id: string, down: boolean) => void,
    private setFreePointer: (active: boolean) => void,
  ) {
    this.el.className = 'voyage-controls';
    this.el.hidden = true;
    this.el.setAttribute('aria-label', '史莱姆号航海');
    this.info.className = 'voyage-readout';
    this.info.setAttribute('data-i18n-skip', '');
    onLocale(() => { if (this.info.dataset.zh) this.info.textContent = tx(this.info.dataset.zh); });
    this.row.className = 'voyage-actions';
    this.summary.setAttribute('data-i18n-skip','');this.routes.setAttribute('data-i18n-skip','');
    this.summary.type='button';this.summary.className='water-summary';
    this.routes.className='water-routes';
    this.summary.hidden=this.routes.hidden=true;
    this.summary.onclick=()=>{this.expanded=!this.expanded;if(this.lastNav)this.renderNav(this.lastNav);};
    this.el.append(this.info,this.summary,this.routes,this.row,this.guide);
    document.body.append(this.el);
    this.guide.className = 'voyage-guide';
    this.guide.hidden = true;
    this.guide.innerHTML =
      '<h2>史莱姆号航海手册</h2>' +
      voyageHelp.map(([h, p]) => '<h3>' + h + '</h3><p>' + p + '</p>').join('') +
      '<button type="button">返回航次 · F1</button>';
    this.guide.querySelector('button')!.onclick = () => this.toggleHelp();
    for (const [id, title] of Object.entries({
      buy: '补给 6 发 · 6 贝壳 P',
      launch: '启航出海 F / H',
      recall: '召回结算 H',
      summon: '召船登甲板 F',
      KeyW: '前进',
      KeyS: '倒航',
      KeyA: '左舵',
      KeyD: '右舵',
      port: '左舷 Q',
      starboard: '右舷 E',
      helm: '掌舵 F',
      fish: '垂钓 R',
      dive: '潜水 C',
      leave: '离船',
      land: '靠港结算 H',
      map: '地图 M',
      hook: '提竿 / 收线',
      cancel: '收竿',
      Space: '上浮',
      KeyC: '下潜',
      board: '登梯 F',
      surface: '浮出',
      help: 'F1 帮助',
    })) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.voyage = id;
      btn.textContent = title;
      this.row.append(btn);
      this.buttons.set(id, btn);this.labels.set(id,title);
      if (id.startsWith('Key') || id === 'Space' || id === 'hook') {
        btn.onpointerdown = (e) => {
          e.preventDefault();
          btn.setPointerCapture(e.pointerId);
          this.hold(id, true);
        };
        btn.onlostpointercapture = () => this.hold(id, false);
        btn.onpointerup = btn.onpointercancel = () => this.hold(id, false);
        btn.onclick = (e) => {
          if (e.detail === 0) {
            this.hold(id, true);
            this.hold(id, false);
          }
        };
      } else btn.onclick = () => (id === 'help' ? this.toggleHelp() : this.action(id));
    }
  }
  private renderNav(nav:WaterNav){
    const index=nav.routes.findIndex(r=>r.name===this.selected);
    const dest=nav.routes[Math.max(index,0)];
    const caption=tx(nav.zone)+(nav.depth===undefined?'':' · '+nav.depth.toFixed(1)+' m');
    const text=caption+(dest?'\n'+tx(dest.name)+' '+dest.bearing.label:'')+(this.expanded?'  ▴':'  ▾');
    if(this.summary.textContent!==text)this.summary.textContent=text;
    this.summary.setAttribute('aria-expanded',String(this.expanded));
    this.routes.hidden=!this.expanded||this.helpOpen;
    if(this.routes.hidden)return;
    while(this.routes.childElementCount>nav.routes.length)this.routes.lastElementChild!.remove();
    nav.routes.forEach(({name,bearing},i)=>{
      let b=this.routes.children[i] as HTMLButtonElement|undefined;
      if(!b){
        b=document.createElement('button');b.type='button';this.routes.append(b);
        b.onclick=()=>{this.selected=this.lastNav?.routes[i]?.name??'';this.expanded=false;this.summary.focus();};
      }
      const title=tx(name)+' '+bearing.label;
      if(b.textContent!==title)b.textContent=title;
      b.setAttribute('aria-pressed',String(name===dest.name));
    });
  }
  showWater(nav:WaterNav,ids:string[]){
    this.lastNav=nav;
    // Anchor positioning requires the map to precede the anchored panel in the DOM.
    if(!this.water)document.body.append(this.el);
    this.water=true;
    this.el.classList.add('water-nav');this.el.hidden=false;
    this.info.hidden=true;this.summary.hidden=this.helpOpen;
    this.renderNav(nav);
    for(const [id,b] of this.buttons){
      b.hidden=id!=='help'&&id!=='map'&&!ids.includes(id);
      if(b.hidden)continue;
      const action=waterActions[id];
      if(action)setAction(b,...action);
      else if(['KeyA','KeyW','KeyS','KeyD'].includes(id)){
        const direction=id==='KeyA'?'←':id==='KeyW'?'↑':id==='KeyS'?'↓':'→';
        if(b.textContent!==direction)b.textContent=direction;
        b.setAttribute('aria-label',tx(L('游动','Swim'))+' '+id.slice(3));
      }
    }
  }
  private clearNav(){
    if(!this.water)return;
    this.water=this.expanded=false;this.lastNav=undefined;
    this.summary.hidden=this.routes.hidden=true;
    this.info.hidden=this.helpOpen;this.el.classList.remove('water-nav');
    for(const [id,b] of this.buttons){
      if(!waterActions[id]&&!id.startsWith('Key'))continue;
      b.classList.remove('mist-action');
      for(const attr of ['data-hud-slot','data-art','data-tip','data-zh','aria-label','data-i18n-skip'])b.removeAttribute(attr);
      b.textContent=tx(this.labels.get(id)!);
    }
  }
  toggleHelp() {
    if (this.el.hidden) return;
    this.helpOpen = !this.helpOpen;
    this.setFreePointer(this.helpOpen);
    this.guide.hidden = !this.helpOpen;
    this.row.hidden = this.helpOpen;
    this.info.hidden = this.helpOpen||this.water;
    this.summary.hidden=!this.water||this.helpOpen;
    if(this.helpOpen)this.routes.hidden=true;
    if (this.helpOpen) {
      this.hold('clear', false);
      this.guide.scrollTop = 0;
      this.guide.querySelector('button')!.focus({preventScroll: true});
    }
  }
  show(
    info: string,
    ids: string[],
    port = '',
    starboard = '',
    mode: 'deck' | 'sailing' = 'sailing',
    labels?: Partial<Record<'land' | 'recall', string>>,
  ) {
    this.clearNav();
    this.el.hidden = false;
    if (this.info.dataset.zh !== info) { this.info.dataset.zh = info; this.info.textContent = tx(info); }
    for (const [id, b] of this.buttons) b.hidden = id !== 'help' && !ids.includes(id);
    const walking = mode === 'deck';
    for (const [id, name] of [
      ['KeyA', walking ? '左移' : '左舵'], ['KeyD', walking ? '右移' : '右舵'],
      ['KeyS', walking ? '后退' : '倒航'], ['helm', walking ? '掌舵 F' : '松舵 F'],
    ]) {
      const btn = this.buttons.get(id)!;
      if (btn.dataset.zh !== name) { btn.dataset.zh = name; btn.textContent = name; }
    }
    const landBtn = this.buttons.get('land')!;
    const landText = labels?.land ?? '靠港结算 H';
    if (landBtn.dataset.zh !== landText) { landBtn.dataset.zh = landText; landBtn.textContent = landText; }
    landBtn.classList.toggle('ready', ids.includes('land'));
    const recallBtn = this.buttons.get('recall')!;
    const recallText = labels?.recall ?? '召回结算 H';
    if (recallBtn.dataset.zh !== recallText) { recallBtn.dataset.zh = recallText; recallBtn.textContent = recallText; }
    recallBtn.classList.toggle('ready', ids.includes('recall'));
    for (const [id, txt] of [
      ['port', port],
      ['starboard', starboard],
    ])
      if (txt) {
        const b = this.buttons.get(id)!;
        if (b.dataset.zh !== txt) { b.dataset.zh = txt; b.textContent = txt; }
        b.classList.toggle('ready', txt.includes('可命中'));
      }
  }
  hide() {
    this.clearNav();
    if (this.helpOpen) this.setFreePointer(false);
    this.el.hidden = true;
    this.helpOpen = false;
    this.guide.hidden = true;
    this.row.hidden = false;
    this.info.hidden = false;
  }
  dispose() {
    this.setFreePointer(false);
    this.el.remove();
  }
}
