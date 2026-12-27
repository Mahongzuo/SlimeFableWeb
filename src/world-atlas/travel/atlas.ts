import {setAction} from '../../ui/action-art';
import { installClimate } from '../climate/sky';
import { DistrictHome } from '../gameplay/home';
import { Helicopter } from './helicopter';
import { pickup } from './airspace';
import { readDistrict, type District } from '../persistence/districts';
import type { Save } from '../../game/save';
import type { SlimeCharacter } from '../../slime/character';
import type { Vec } from '../../slime/types';
import { atlasSave } from '../persistence/state';
import {
  id,
  inside,
  name,
  rebase,
  regions,
  tr as l,
  type Point,
  type Region,
  type Site,
} from '../core/catalog';
import { Terrain } from '../collision/terrain';
import { crystal } from '../anchors/crystal';
import { follow, installActor, loadStage, releaseFrame, releaseStage } from '../rendering/stage';
import { Book, button, el } from '../ui/book';
import { chart } from '../ui/chart';
import { courseFor } from '../core/classic';
import { BEACON_SHELLS, unlockBeacon } from '../../life/shell-wallet';
import { travelLoading, volumeTheme } from '../../ui/travel-loading';

export class WorldAtlas {
  local?: DistrictHome;
  districts = new Map<string, District>();
  active = false;
  loading = false;
  token = 0;
  stage: any;
  frame?: HTMLIFrameElement;
  region?: Region;
  terrain?: Terrain;
  terrains = new Map<string, Terrain>();
  models = new Map<Site, ReturnType<typeof crystal>>();
  flying = false;
  heli?: Helicopter;
  glide = false;
  tracked = '';
  time = 0;
  lastUI = -1;
  burst = 0;
  view = -1;
  tour = -1;
  night = false;
  private restore?: () => void;
  private loadingTicker?: ReturnType<typeof setInterval>;
  private center: Vec = [Infinity, 0, 0];
  private stick=[0,0];
  private held = new Set<string>();
  book = new Book(this);
  hud = el(document.body, 'aside', '', 'wa-hud');
  loadingUI = el(document.body, 'div', '', 'wa-loading');
  mini!: HTMLCanvasElement;
  status!: HTMLElement;
  get data() {
    return (this.save.data.worldAtlas ??= atlasSave());
  }
  constructor(
    public ctx: any,
    public s: SlimeCharacter,
    public save: Save,
    public game: any,
  ) {
    this.hud.hidden = this.loadingUI.hidden = true;
    ctx.atlasFrame = (dt: number) => {
      if (!this.active) return false;
      try {
        this.tick(Math.min(dt, 0.05));
        ctx.journeyFrame?.(this.time,dt);
      } catch (e) {
        console.error(e);
        this.home();
        this.game.ui.toast(
          l('场景异常，已安全回港 ', 'Returned home after a scene error ') + String(e),
          6500,
        );
      }
      return true;
    };
    // The meter re-renders its label as the beat advances. Register a touch
    // when the finger lands, even if the label changes before pointerup.
    let lastTap=-Infinity;
    const isPrompt=(e:Event)=>e.target instanceof Element&&e.target.closest('#game-ui .prompt');
    window.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'||!this.active||!this.local?.ninth||!isPrompt(e)||
        !['city-activity','ninth'].includes(this.local.spot?.id))return;
      lastTap=performance.now();e.preventDefault();e.stopImmediatePropagation();
      this.localAction('KeyF');
    },true);
    window.addEventListener('click',e=>{
      if(e.detail&&performance.now()-lastTap<650&&isPrompt(e)){e.preventDefault();e.stopImmediatePropagation()}
    },true);
    window.addEventListener(
      'keydown',
      (e) => {
        const d = this.book.dialog;
        if (!this.active && !d.open) return;
        const stop = () => {
          e.preventDefault();
          e.stopImmediatePropagation();
        };
        if (d.open) {
          e.stopImmediatePropagation();
          if (e.code === 'F1') {
            stop();
            if(this.book.help && this.book.standaloneHelp) this.book.close();
            else {this.book.help=!this.book.help;this.book.paint();}
          }
          if (e.code === 'Escape' || (e.code === 'KeyM' && !(e.target instanceof HTMLInputElement))) {
            stop();
            if (!e.repeat) this.book.dismiss();
          }
          return;
        }
        if (this.local?.orchard.dialog.open || this.game.people.panel.open) return;
        if (this.loading) {
          stop();
          if (e.code === 'Escape') this.home();
          return;
        }
        if (
          this.game.forms.busy ||
          e.target instanceof HTMLInputElement ||
          this.game.life.dexOpen ||
          this.game.oceanAdventure.angling.active ||
          this.game.state !== 'play'
        )
          return;
        if (this.local?.builder.active) {
          if (e.code === 'Escape' || e.code === 'KeyV') {
            stop();
            this.local.toggle();
          } else if (e.code === 'F1') {
            stop();
            this.book.open(true);
          }
          return;
        }
        if(this.local?.ninth?.rec.open && e.code==='Escape'){stop();this.local.ninth.rec.close();return}
        if(this.game.ui.quickMenuOpen && e.code==='Escape')return;
        if (e.code === 'Digit9' || e.code === 'Numpad9') {
          if (this.game.ui.quickMenuOpen || e.ctrlKey || e.altKey || e.metaKey) return;
          stop();
          if (!e.repeat) this.taxi();
          return;
        }
        if (this.heli && !['Escape','F1','F2','F3','Digit8','Numpad8','KeyM','AltLeft','AltRight'].includes(e.code)
            && !e.ctrlKey && !e.metaKey && !e.altKey) {
          stop();
          if(this.game.ui.quickMenuOpen)return;
          if (!e.repeat && e.code === 'KeyV') this.heli.changeView();
          else if(!e.repeat) this.heli.panel.key(e.code,true);
          return;
        }
        if(this.heli)this.heli.panel.reset();
        if (['KeyM', 'Escape', 'F1', 'KeyV', 'KeyF'].includes(e.code)) {
          stop();
          if (e.repeat) return;
          if (e.code === 'KeyF' || e.code === 'KeyV') this.localAction(e.code);
          else if (e.code === 'Escape' && this.stage.spectate) this.watch(-1);
          else if(e.code==='Escape')this.game.pauseGame();
          else this.book.open(e.code === 'F1');
        }
      },
      true,
    );
    window.addEventListener('keyup',e=>this.heli?.panel.key(e.code,false),true);
    window.addEventListener('blur', () => {this.releaseControls();this.heli?.panel.reset()});
    document.addEventListener('visibilitychange',()=>this.local?.classic?.pause());
    // The atlas replaces the island frame loop. A blur or lost mouse lock can
    // pause just the character without opening the game's pause panel.
    const resume = () => this.resumeAfterFocus();
    window.addEventListener('focus', resume);
    window.addEventListener('pointerdown', resume, true);
    window.addEventListener('keydown', resume, true);
  }
  private resumeAfterFocus() {
    if (
      this.active &&
      !this.loading &&
      this.game.state === 'play' &&
      this.s.mode === 'paused' &&
      !this.book.dialog.open &&
      !this.local?.builder.active &&
      !this.local?.orchard.dialog.open &&
      !this.game.forms.controls?.paused &&
      !this.stage?.spectate
    )
      this.s.play(false);
  }
  private releaseControls() {
    if (!this.flying && this.held.has('Space')) this.s.setJumpHeld(false);
    for (const key of this.held) this.s.keys.delete(key);
    this.held.clear();
  }
  lock(on: boolean) {
    this.heli?.panel.reset();
    if (!on && document.hasFocus()) this.resumeAfterFocus();
    this.s.setMenuPointer('map', on);
    this.s.keys.clear();
    this.releaseControls();
  }
  openTravelMap() {
    if (this.active) {
      this.game.ui.setQuickMenu(false, false);
      this.game.ui.setImmersive(false, false);
      this.home();
    } else {
      this.book.close();
    }
    this.game.historyMap.show();
  }
  unlocked(r: Region, p: Point) {
    return p.kind === 'main' || courseFor(r.id)?.key===p.key || (p.kind === 'beacon' && this.data.lit.includes(id(r, p)));
  }
  flash() {
    const e = el(document.body, 'div', '', 'wa-flash');
    setTimeout(() => e.remove(), 850);
    this.burst = 1;
  }
  clear() {
    this.game.snow?.clear(this.s);
    this.game.sound.stopAtlasMotion();
    this.stopTaxi();
    document.body.classList.remove('wa-classic','wa-ninth');
    this.local?.dispose();
    this.local = undefined;
    this.districts.clear();
    this.game.wild?.reset();
    this.game.forms.atlasMode(false);
    this.s.releaseDeck();
    this.flying = this.glide = false;
    // Detached district buttons close over the builder and its entire terrain.
    this.game.ui.setTravelActions([]);
    this.s.setGardenWalk(null);this.stick=[0,0];
    this.hud.hidden = true;
    this.hud.replaceChildren();
    this.terrains.clear();
    this.models.clear();
    releaseStage(this.stage);
    this.stage = undefined;
    releaseFrame(this.frame);
    this.frame = undefined;
    this.region = this.terrain = undefined;
  }
  private stopLoadingUI(withFlash = false) {
    if (this.loadingTicker) {
      clearInterval(this.loadingTicker);
      this.loadingTicker = undefined;
    }
    this.loadingUI.hidden = true;
    if (withFlash) travelLoading.hide(true);
    else travelLoading.hideImmediate();
  }
  home() {
    if (this.active) this.save.write();
    this.token++;
    this.book.close();
    this.clear();
    this.restore?.();
    this.restore = undefined;
    this.active = this.loading = false;
    this.stopLoadingUI(false);
    document.body.classList.remove('wa-away');
    this.lock(false);
    this.game.ui.prompt(null);
    this.game.refreshHud();
    this.game.sound.travel(false);
    this.s.keys.clear();
  }
  rescue() {
    const s = this.s,
      last = this.data.last[this.region!.id];
    this.flight(false);
    if (last && inside(this.region!, last[0], last[2], 1)) {
      this.stream(last);
      const [x, y, z] = last,
        h = s.world.support(x, z, y + 0.1, true);
      if (
        h != null &&
        Math.abs(h - y) < 0.45 &&
        (s.world.fluid(x, z) ?? -Infinity) < h + 0.04 &&
        !s.world.cast([x, h + 0.12, z], [x, h + 1.7, z], 0.15)
      ) {
        this.move([x, h + 0.08, z]);
        return;
      }
    }
    this.move(this.terrain!.sites[0].land);
  }
  visitCity(slug:string) {
    const r=regions.find(q=>q.id.split('/').pop()===slug);
    if(!r)return false;
    void this.go(r,r.points[0]);return true;
  }
  visitClassic(slug:string) {
    return this.visitCourse('vol01/'+slug);
  }
  visitCourse(route:string) {
    const r=regions.find(q=>q.id==='world-slices/'+route);
    const p=r?.points.find(q=>q.key===courseFor(r.id)?.key);
    if(!r || !p)return false;
    void this.go(r,p);return true;
  }
  async go(r: Region, p: Point) {
    if (!this.unlocked(r, p) || this.loading || this.game.forms.busy) return;
    this.stopTaxi();
    this.local?.classic?.suspend();
    this.local?.ninth?.suspend();this.local?.city?.suspend();this.local?.shadows?.suspend();
    const token = ++this.token;
    this.book.close();
    if (!this.active) {
      this.game.snow?.clear(this.s);
      this.restore = this.s.atlasSnapshot();
      this.game.ui.setQuickMenu(false, false);
      this.game.ui.prompt(null);
      this.game.focus = null;
      this.game.sound.travel(true);
    }
    if (this.active && this.stage && !this.stage.spectate && !this.local?.builder.active) {
      this.loading = true;
      const st = this.stage,
        start = performance.now();
      while (token === this.token && performance.now() - start < 235) {
        st.departure = Math.min(1, (performance.now() - start) / 235);
        try {
          st.drawFrame(this.time);
        } catch (error) {
          console.error(error);
          this.home();
          return;
        }
        await new Promise(requestAnimationFrame);
      }
      if (token !== this.token) return;
      st.departure = 0;
    }
    this.active = this.loading = true;
    document.body.classList.add('wa-away');
    const box = this.loadingUI;
    box.replaceChildren();
    box.hidden = true;
    if (this.loadingTicker) clearInterval(this.loadingTicker);
    travelLoading.show({
      theme: volumeTheme(r.n),
      title: l('前往 ', 'Travelling to ') + name(r),
      cancelLabel: l('取消并回港', 'Cancel and return'),
      onCancel: () => this.home(),
      initialProgress: 0.16,
    });
    this.loadingTicker = setInterval(() => travelLoading.advance(0.06, 0.88), 60);
    const minDone = performance.now() + 360;
    try {
      if (this.region?.n !== r.n) {
        this.clear();
        const f = (this.frame = el(document.body, 'iframe', '', 'wa-frame'));
        f.tabIndex = -1;
        f.title = name(r);
        const stage = await loadStage(f, r.n, !['high', 'ultra'].includes(this.save.data.quality));
        if (token !== this.token) {
          releaseStage(stage);
          return;
        }
        this.stage = stage;
        travelLoading.setProgress(0.76);
        const loaded = await Promise.all(
          regions
            .filter((q) => q.n === r.n)
            .map(async (q) => [q.id, await readDistrict(this.save, q.id)] as const),
        );
        if (token !== this.token) return;
        this.districts = new Map(loaded);
        this.game.forms.atlasMode(true);
        installActor(stage, this.s, this.ctx);
        installClimate(this);
      }
      travelLoading.setProgress(0.93);
      this.enter(r);
      const site = this.terrain!.sites.find((a) => a.p === p)!;
      if (!site.valid) throw Error(l('未找到安全落点', 'No safe landing'));
      this.s.yaw = Math.atan2(site.land[0] - site.x, site.land[2] - site.z);
      // Frame the gate once. The player camera owns orientation from here on,
      // even on frames where a menu or loss of focus suspends player updates.
      this.s.pitch = p.pitch ?? 0.08;
      this.s.arm = p.kind === 'main' ? 10 : 6;
      this.move(site.land);
      this.flight(false);
      this.watch(-1);
      const k = id(r, p);
      this.data.recent = [k, ...this.data.recent.filter((x) => x !== k)].slice(0, 12);
      this.save.write();
      // Compile shaders and render real destination frames behind the loading screen so the
      // district, foliage, shadows, and WebGL programs are fully ready before reveal.
      travelLoading.setStage(l('正在编译着色器与预热画面…', 'Compiling shaders and warming up the scene…'));
      travelLoading.setProgress(0.86);
      try {
        this.stage.renderer?.compile?.(this.stage.scene, this.stage.camera);
        if (this.local?.scene) this.stage.renderer?.compile?.(this.local.scene, this.stage.camera);
      } catch {}
      const warmStart = performance.now();
      let warmFrames = 0;
      let steadyFrames = 0;
      let lastFrameAt = performance.now();
      while (token === this.token) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (token !== this.token) return;
        const now = performance.now();
        const frameMs = now - lastFrameAt;
        lastFrameAt = now;
        try {
          // Temporarily run one real frame while keeping the loading screen on top.
          this.loading = false;
          this.tick(1 / 60);
          this.loading = true;
        } catch (err) {
          this.loading = true;
          throw err;
        }
        warmFrames++;
        if (warmFrames > 1 && frameMs < 48) steadyFrames++;
        else steadyFrames = 0;
        travelLoading.setProgress(Math.min(0.99, 0.86 + (warmFrames / 10) * 0.13));
        const settled = warmFrames >= 7 && steadyFrames >= 3 && now >= minDone;
        const capReached = warmFrames >= 24 || now - warmStart > 3000;
        if (settled || capReached) break;
      }
      if (token !== this.token) return;
      travelLoading.setStage(l('场景已就绪，即将抵达…', 'Scene ready, arriving…'));
      this.stage.arrival = performance.now();
      this.loading = false;
      this.stopLoadingUI(true);
      if (document.hasFocus()) this.resumeAfterFocus();
      this.flash();
    } catch (e) {
      if (token !== this.token) return;
      console.error(e);
      this.home();
      this.game.ui.toast(l('旅行失败，已回港 ', 'Travel failed, returned home ') + String(e), 6500);
    }
  }
  enter(r: Region) {
    let t = this.terrains.get(r.id);
    if (!t) {
      t = new Terrain(this.stage, r, this.districts.get(r.id)?.home);
      this.terrains.set(r.id, t);
      for (const site of t.sites)
        if (site.valid && site.p.kind !== 'poi') this.models.set(site, crystal(this.stage, r, site));
    }
    if (this.region !== r) {
      this.local?.dispose();
      this.local = undefined;
    }
    this.region = r;
    this.game.sound.setDestination(r.id);
    this.terrain = t;
    this.local ??= new DistrictHome(this, t, this.districts.get(r.id)!);
    this.center = [Infinity, 0, 0];
    this.lastUI = -1;
  }
  stream(p: Vec) {
    // A window streamed without crossing the distance threshold is an
    // in-place update of buildings, foundations or teleport destinations.
    if(Math.hypot(p[0]-this.center[0],p[2]-this.center[2])<=14)this.game.snow?.invalidate();
    this.center = [...p];
    this.s.atlasWorld(this.terrain!.window(p), this.terrain!.sites[0].land);
  }
  move(p: Vec) {
    this.local?.classic?.suspend();
    this.stage?.resetContact?.();
    this.stream(p);
    this.s.atlasMove(p);
  }
  private stopTaxi(){
    this.heli?.dispose();
    this.heli=undefined;
  }
  private taxi(){
    if (this.heli) { this.heli.land();return; }
    const {s,game}=this;
    if(this.loading || game.state!=='play'||game.forms.busy || game.oceanAdventure.angling.active ||
       this.local?.builder.active || this.stage.spectate || game.life.dexOpen || this.book.dialog.open)return;
    const pad=!this.flying && s.grounded && !s.swimming && !s.submerged && !s.cling && pickup(this);
    if(!pad){
      game.ui.toast(l('请站在平坦开阔的陆地上，再按 9 召唤直升机','Stand on flat, open ground and press 9 to call the helicopter.'),3000);
      return;
    }
    this.heli=new Helicopter(this,pad);
    this.flight(true);
  }
  flight(on: boolean) {
    if(!on)this.stopTaxi();
    if (on && (this.stage.spectate || this.game.forms.busy || this.game.oceanAdventure.angling.active))
      return;
    if(on){this.local?.ninth?.suspend();this.local?.classic?.suspend();this.local?.city?.suspend();this.local?.shadows?.suspend();this.game.ui.prompt(null);this.game.focus=null;}
    this.releaseControls();
    this.flying = on;
    this.glide = false;
    if (!on) this.s.releaseDeck();
    this.controls();
  }
  watch(k: number) {
    if(this.heli)return;
    if (k !== -1 && (this.game.forms.busy || this.game.oceanAdventure.angling.active)) return;
    if(k!==-1){this.local?.ninth?.suspend();this.local?.city?.suspend();this.local?.shadows?.suspend()}
    if(k!==-1)this.local?.classic?.suspend();
    this.view = k;
    this.tour = k === -2 ? 0 : -1;
    this.stage.spectate = k !== -1;
    if (k === -1) {
      if (document.hasFocus()) this.resumeAfterFocus();
    }
    this.s.keys.clear();
    this.controls();
  }
  localAction(code: string) {
    if(this.heli)return;
    if (code === 'KeyV') this.local?.toggle();
    else if(!this.flying && !this.stage?.spectate && !this.local?.builder.active && !this.game.ui.quickMenuOpen && !this.game.life.dexOpen){
      const local=this.local;
      const spot=local?.spot?.id==='ninth'?local.ninth?.interactable():local?.spot?.id==='city-activity' ? local.city?.interactable() : local?.spot;
      spot?.act();
    }
  }
  controls() {
    this.releaseControls();
    const h = this.hud;
    document.body.classList.toggle('wa-heli',!!this.heli);
    document.body.classList.toggle('wa-ninth',!!this.local?.ninth&&!this.stage.spectate);
    document.body.classList.toggle('wa-classic',!!(this.local?.classic||this.local?.ninth) && !this.stage.spectate);
    h.replaceChildren();
    h.hidden = false;
    const miniWrap = button(h, '', () => this.book.open(), 'hm-mini');
    miniWrap.hidden = !!this.stage.spectate;
    miniWrap.title = l('地图 M','Map M');
    this.mini = el(miniWrap, 'canvas');
    this.mini.width = this.mini.height = 224;
    el(miniWrap, 'span', l('地图 M','Map M'));
    this.status = el(h, 'small');
    this.lastUI=-1;
    const actions:{label:string;run:()=>void}[]=[];
    const add=(zh:string,en:string,run:()=>void)=>actions.push({label:l(zh,en),run});
    if(this.heli){
      add('9  降落','9  Land',()=>this.heli?.land());
      add('V  切换视角','V  Change view',()=>this.heli?.changeView());
    }else if(this.stage.spectate){
      add('结束观景','End view',()=>this.watch(-1));
      add('下一机位','Next view',()=>this.watch(Math.max(0,this.view+1)));
    }else{
      if(!this.flying)add('9  召唤直升机','9  Call helicopter',()=>this.taxi());
      add(this.flying?'落地':'飞行',this.flying?'Land':'Fly',()=>this.flight(!this.flying));
      if(this.flying)add(this.glide?'悬停':'滑翔',this.glide?'Hover':'Glide',()=>{this.glide=!this.glide;this.controls();});
      add('观景','Scenic view',()=>this.watch(0));
      add('导览','Tour',()=>this.watch(-2));
      if(this.local?.plot)add('家园选址','Find homestead',()=>{this.tracked=this.region!.id+'/homestead';});
    }
    add('返回凝露岛','Return to island',()=>this.home());
    this.game.ui.setTravelActions(actions);
    if(this.heli){this.heli.mount();return}
    const pad=el(h,'div','','form-stick wa-water-pad');
    const knob=el(pad,'i');
    const drive=(e:PointerEvent)=>{
      const r=pad.getBoundingClientRect(), x=(e.clientX-r.left-r.width/2)/(r.width*.42),z=(r.top+r.height/2-e.clientY)/(r.height*.42);
      const d=Math.max(1,Math.hypot(x,z));this.stick=[x/d,z/d];
      knob.style.transform='translate('+x/d*19+'px,'+-z/d*19+'px)';
      const c=Math.cos(this.s.yaw),b=Math.sin(this.s.yaw);
      this.s.setGardenWalk([(c*x-b*z)/d,(-b*x-c*z)/d]);
    };
    pad.setAttribute('aria-label',l('移动摇杆','Movement stick'));
    pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);drive(e);};
    pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))drive(e);};
    pad.onlostpointercapture=()=>{this.stick=[0,0];knob.style.transform='';this.s.setGardenWalk(null);};
    const classic=this.local?.classic?.course.slug??(this.local?.ninth?'ninth':undefined);
    if(!this.stage.spectate && (classic || this.flying || this.local?.shadows || this.local?.city && 'lake' in this.local.city)){
      const row=el(h,'div','','wa-flight-touch');
      const keys=this.flying?[['Space','↑'],['KeyC','↓']]:classic?
        (classic==='ninth'?[['KeyC',l('摊开','Flatten')],...(this.region?.i===4?[['KeyG',l('分身','Clone')],['KeyX',l('回收','Recall')]]:[])]:classic==='india'?[['KeyG',l('分身','Clone')],['KeyX',l('回收','Recall')]]:
        (this.local?.classic?.scenic?.needsFlatten || ['brazil','egypt','iceland'].includes(classic))?[['KeyC',l('摊开','Flatten')]]:[])
        :[['KeyC',this.local?.city && 'lake' in this.local.city && this.local.city.lake?l('下潜','Dive'):l('摊开','Flatten')]];
      if(this.local?.shadows&&!this.flying){
        const i=this.local.shadows.i;
        if(i===4)keys[0][1]=l('下潜','Dive');
        if([1,2,7].includes(i))keys.push(['KeyG',l('分身','Clone')],['KeyX',l('回收','Recall')]);
        if(i===2)keys.push(['Digit3',l('水','Water')]);
      }
      if((classic||this.local?.shadows) && !this.flying)keys.push(['Space',l('跳跃','Jump')]);
      for(const [key,title] of keys){
        const btn=button(row,title,()=>{});
        btn.dataset.key=key;
        if(!this.flying){
          if(key==='Space')setAction(btn,'jump','jump','Space',title);
          if(key==='KeyC')setAction(btn,'flat',title===l('下潜','Dive')?'dive':'flat','C',title);
          if(key==='KeyG')setAction(btn,'clone','clone','G',title);
          if(key==='KeyX')setAction(btn,'recall','recall','X',title);
          if(key==='Digit3')setAction(btn,'water','wave','3',title);
        }
        btn.onpointerdown=e=>{
          e.preventDefault();btn.setPointerCapture(e.pointerId);this.held.add(key);this.s.keys.add(key);
          if(key==='Digit3')this.s.setElement(0);
          if(!this.flying && key==='Space')this.s.setJumpHeld(true);
        };
        btn.onlostpointercapture=()=>{
          if(!this.held.delete(key))return;
          this.s.keys.delete(key);
          if(!this.flying && key==='Space')this.s.setJumpHeld(false);
        };
      }
    }
  }
  streetMotion(){
    const x=Number(this.s.keys.has('KeyD'))-Number(this.s.keys.has('KeyA'))+this.stick[0],z=Number(this.s.keys.has('KeyW'))-Number(this.s.keys.has('KeyS'))+this.stick[1];
    const c=Math.cos(this.s.yaw),b=Math.sin(this.s.yaw);
    return [x*c-z*b,-x*b-z*c];
  }
  surfAxis(){return Math.max(-1,Math.min(1,Number(this.s.keys.has('KeyD'))-Number(this.s.keys.has('KeyA'))+this.stick[0]))}
  fly(dt: number) {
    const s = this.s,
      key = (k: string) => Number(s.keys.has(k) || this.held.has(k)),
      dx = key('KeyD') - key('KeyA')+this.stick[0],
      dz = key('KeyW') - key('KeyS')+this.stick[1] + (this.glide ? 0.7 : 0),
      dy = key('Space') - key('KeyC') - (this.glide ? 0.16 : 0);
    const v = ((key('ShiftLeft') || key('ShiftRight') ? 100 : 29) * dt) / Math.max(1, Math.hypot(dx, dy, dz)),
      c = Math.cos(s.yaw),
      b = Math.sin(s.yaw);
    let p = [...s.position] as Vec;
    const steps = Math.max(1, Math.ceil((v * Math.hypot(dx, dy, dz)) / 0.3));
    for (let i = 0; i < steps; i++) {
      const q: Vec = [
        p[0] + ((dx * c - dz * b) * v) / steps,
        Math.min(3900, p[1] + (dy * v) / steps),
        p[2] - ((dz * c + dx * b) * v) / steps,
      ];
      const floor = s.world.support(q[0], q[2], p[1], true);
      if (floor != null && q[1] < floor + 0.08) q[1] = floor + 0.08;
      const mid: Vec = [q[0], q[1] + 0.43, q[2]];
      s.world.projectPoint(mid, 0.35);
      p = [mid[0], mid[1] - 0.43, mid[2]];
    }
    if (!inside(this.region!, p[0], p[2])) {
      for (const r of regions)
        if (r.n === this.region!.n && r !== this.region) {
          const q = rebase(p, this.region!.i, r.i, this.stage.G.uOffset.value);
          if (inside(r, q[0], q[2], 1)) {
            s.yaw += ((r.i - this.region!.i) * Math.PI) / 4;
            this.enter(r);
            p = q;
            this.move(q);
            this.controls();
            break;
          }
        }
    }
    s.attachDeck(p, [0, 1, 0]);
  }
  tick(dt: number) {
    const paused=this.game.wild?.dialog.open||this.loading || document.hidden || this.book.dialog.open || this.game.state!=='play' || this.game.life.dexOpen || this.game.ui.quickMenuOpen || this.local?.orchard.dialog.open || this.s.mode==='paused' || this.game.oceanAdventure.angling.active;
    const quiet=paused||this.stage?.spectate||this.flying||this.heli||this.local?.builder.active||this.s.inputLock;
    if(quiet)this.game.sound.stopAtlasMotion();
    if(paused){
      this.heli?.panel.reset();
      this.local?.classic?.pause();
      if(document.hidden)return;
    }
    if (this.loading || !this.stage || !this.region || this.book.dialog.open) return;
    const st = this.stage,
      s = this.s;
    if(this.game.state!=='play' || this.game.life.dexOpen || this.game.ui.quickMenuOpen || this.local?.orchard.dialog.open)return;
    this.time += dt;
    if (st.spectate) {
      if (this.tour >= 0) {
        this.tour += dt;
        if (this.tour >= 100) {
          this.watch(-1);
          return;
        }
        st.world.forceShadow = true;
        (this.frame!.contentWindow as any).director.poseFlight(this.tour);
        st.drawFrame(this.tour);
      } else {
        const vs = st.views(this.region.i).filter((v) => v?.p && v?.l),
          v = vs[Math.max(0, this.view) % vs.length],
          cam = st.camera;
        st.poseWedges(st.world.wedges, this.time, false);
        const g = st.world.wedges[this.region.i].group,
          to = (p: number[]) => new st.T.Vector3(...p).applyQuaternion(g.quaternion).add(g.position);
        cam.position.copy(to(v.p));
        cam.lookAt(to(v.l));
        cam.fov = v.fov ?? 50;
        st.drawFrame(this.time);
      }
      return;
    }
    // Keep the last image stable during an actual pause, including airborne gliding.
    if (s.mode === 'paused' && !this.local?.builder.active) return;
    if (this.heli) this.heli.tick(dt);
    else if (this.flying) this.fly(dt);
    if (Math.hypot(this.center[0] - s.position[0], this.center[2] - s.position[2]) > 14)
      this.stream(s.position);
    const district=this.region,plants=this.local?.plants;
    this.game.snow.tick(s,dt,{stage:st,parent:st.world.wedges[district.i].group,
      district:{id:district.id,land:(x,z)=>this.terrain!.height(x,z),grass:(x,z)=>plants?.soilCover(x,z)??0},
      cover:this.game.app.director.weather.cover,preset:this.game.graphics.preset,
      flying:this.flying||!!this.heli||this.local?.builder.active,crunch:level=>this.game.sound.surface('snow',level)});
    this.local?.contacts();
    if (!this.local?.builder.active) {
      if((this.local?.classic||this.local?.ninth) && !this.flying && (this.stick[0] || this.stick[1])){
        const [x,z]=this.stick,c=Math.cos(s.yaw),b=Math.sin(s.yaw);
        s.setGardenWalk([c*x-b*z,-b*x-c*z]);
      }
      if (!this.flying) {
        const level = s.world.fluid(s.position[0], s.position[2]);
        if (level !== null && (s.swimming || s.submerged) && s.position[1] < level + 0.2) {
          const dive = s.keys.has('KeyC') || this.held.has('KeyC');
          s.submerged = dive || s.position[1] < level - 0.38;
          if (s.submerged) s.velocity[1] = dive ? -3 : s.keys.has('Space') ? 5 : 2.5;
        } else s.submerged = false;
      }
      const step = this.game.forms.prepare(dt);
      if (step > 0) s.update(this.time, step);
      this.game.forms.update(step);
      this.game.wild.frame(step,this.region?.id.split('/').pop()??'atlas',this.game.forms);
    }
    if(!quiet)this.game.sound.atlasStep(dt,s,this.game.app.director.weather,plants?.soilCover(s.position[0],s.position[2])??0);
    this.game.sound.encounter(this.game.wild.phase==='boss'||this.game.forms.combat.active?'boss':
      this.game.wild.fighting?'fight':null);
    this.local?.update(dt);
    const r = this.region,
      t = this.terrain!,
      [x, y, z] = s.position;
    if (y < -720 || Math.hypot(x, z) > 6000) {
      this.rescue();
      return;
    }
    this.burst = Math.max(0, this.burst - dt);
    for (const site of t.sites) {
      const d = Math.hypot(site.x - x, site.y - y, site.z - z),
        k = id(r, site.p);
      if (
        !this.flying &&
        !this.local?.builder.active &&
        !this.game.forms.busy &&
        s.grounded &&
        !s.swimming &&
        d < 7 &&
        site.valid
      ) {
        const firstVisit = !this.data.seen.includes(k);
        if (firstVisit) this.data.seen.push(k);
        const lit = site.p.kind === 'beacon' && !this.unlocked(r, site.p) &&
          unlockBeacon(this.save.data.life, this.data.lit, k);
        if (lit) {
          this.flash();
          this.game.ui.toast(l(
            `星锚已点亮 · ${name(site.p)} · 贝壳 +${BEACON_SHELLS}`,
            `Beacon awakened · ${name(site.p)} · +${BEACON_SHELLS} shells`,
          ), 2300);
        }
        if (firstVisit || lit) this.save.write();
        if (lit) this.game.life.refresh(this.save.data.life);
      }
      this.models.get(site)?.update(this.time, this.unlocked(r, site.p), d < 80, d < 12 ? this.burst : 0);
    }
    if (this.time - this.lastUI > 0.18) {
      this.lastUI = this.time;
      this.hud.classList.toggle('wa-use-pad',s.swimming || s.submerged || this.flying);
      chart(this.mini, r, t, s.position, this.data.lit, this.tracked, true,'',[...(this.local?.residents.markers()??[]),...(this.local?.goods.markers()??[]),...(this.local?.workshops.markers()??[]),...(this.local?.ninth?.markers()??[]),...this.game.wild.atlasMarkers()]);
      const goal =
        this.tracked === r.id + '/homestead'
          ? this.local?.plot
          : this.game.wild.atlasMarkers().find(e=>id(r,e.p)===this.tracked) ?? this.local?.ninth?.markers().find(e=>id(r,e.p)===this.tracked) ?? this.local?.residents.entries.find(e=>id(r,e.p)===this.tracked) ?? this.local?.goods.entries.find(e=>id(r,e.p)===this.tracked) ?? this.local?.workshops.entries.find(e=>id(r,e.p)===this.tracked) ?? t.sites.find((q) => id(r, q.p) === this.tracked);
      let hint = '';
      if (goal) {
        const trail=goal.p.key.startsWith('local-work-')?this.local?.workshops.trail(goal.p.key):undefined;
        const next=trail?.find(([u,v])=>Math.hypot(u-x,v-z)>3.5);
        const a = Math.atan2(z - (next?.[1]??goal.z), x - (next?.[0]??goal.x)) - s.yaw;
        hint =
          ' · ' +
          ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round((-a * 4) / Math.PI) % 8) + 8) % 8] +
          ' ' +
          ('profile' in goal ? this.local!.residents.label(goal) : name(goal.p)) +
          ' ' +
          Math.round(Math.hypot(goal.x - x, goal.z - z)) +
          ' m';
      }
      this.status.textContent = name(r) + hint;
      this.game.ui.travelHeading(name(r),l('世界地图册','World atlas'),this.local?.ninth?.hint() ?? this.local?.classic?.hint() ?? this.local?.shadows?.hint() ?? this.local?.city?.hint() ?? l('自由探索','Free exploration'));
      if (!this.flying && s.grounded && !s.swimming && inside(r, x, z, 1)) this.data.last[r.id] = [x, y, z];
    }
    this.heli?.camera();
    const group = st.world.wedges[r.i].group,
      eye = this.ctx.camera.position.clone().applyQuaternion(group.quaternion).add(group.position);
    const point = new st.T.Vector3();
    for (const model of this.models.values())
      model.distance(model.root.getWorldPosition(point).distanceTo(eye));
    // The atlas bypasses garden-stage. Drain casts and impacts once, on the
    // same frame that samples the local camera for the rotated district.
    s.renderCombat(()=>follow(st,r.i,this.ctx.camera,this.time));
  }
}
