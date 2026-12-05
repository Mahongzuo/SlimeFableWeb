import { gardenLod } from './garden';
import { wake, cue } from './sound';
import * as T from 'three';
import { ITEMS, RECIPES } from '../life/catalog';
import { playCue } from '../audio/effects';
import { adult, begin, combine, data, edible, finish, minute, pen, tend, timeHeat } from './life';
import { poseChef, releaseChef } from './chef';
import { animateStations, station, type Station } from './stations';
import type { LifeData } from '../life/state';
const css = `
body.meal-open > :not(canvas):not(#meal):not(:has(canvas)){visibility:hidden!important}
body.meal-open :is(.history-map-hud,.planet-tools,.st-hud,#hud,.hud,#star-trip,.form-controls,.game-hud){visibility:hidden!important}
#meal{position:fixed;inset:0;z-index:2147483000;pointer-events:auto;color:#443622;font:15px/1.6 system-ui;touch-action:manipulation}
#meal section,#meal header{position:absolute;background:#fff7e6f7;border:2px solid #fff8dc;border-radius:22px;padding:16px;box-shadow:0 6px 30px #33220f38;max-height:72vh;overflow:auto;box-sizing:border-box}
#meal header{right:2vw;top:3vh;padding:5px 10px}
#meal section{left:2vw;top:5vh;width:min(310px,26vw)}
#meal section.right{left:auto;right:2vw;top:16vh}
#meal section.bottom{top:auto;bottom:3vh;left:50%;transform:translateX(-50%);width:min(480px,94vw);text-align:center;padding:12px}
#meal h2{margin:0 0 7px;color:#286354;font:700 23px/1.5 serif}
#meal button{font:600 14px/1.35 system-ui;background:#efe2c6;color:#4c402c;margin:3px;padding:10px 13px;border:0;border-radius:13px;cursor:pointer;min-height:40px;box-shadow:0 2px 0 #987c4438}
#meal button:hover,#meal .on{background:#297968;color:white}
#meal .danger{color:#fff;background:#a34732}
#meal article{padding:9px 0;border-top:1px solid #c6af8059}
#meal p{margin:8px 0}#meal strong{color:#267662}#meal small{display:block;color:#725f49}
#meal .meter{height:13px;border-radius:10px;background:linear-gradient(90deg,#e3ba70 42.85%,#4baf80 42.85% 74.3%,#e3ba70 74.3%);position:relative;margin:10px}
#meal .meter i{position:absolute;top:-4px;height:21px;width:5px;background:#382815;border-radius:4px}
@media(max-width:780px) and (orientation:portrait){#meal section,#meal section.right{top:auto;bottom:0;left:0;right:auto;width:50%;max-height:44vh;border-radius:16px 16px 0 0;padding:9px}#meal section.right{left:50%}#meal section.solo{width:100%}#meal section.bottom{width:96%;bottom:1vh}#meal h2{font-size:18px}}
@media(max-height:540px){#meal header{top:0;padding:0}#meal section,#meal section.right{padding:8px;max-height:80vh}#meal section.right{top:17vh}#meal button{padding:6px;min-height:33px}}
`;
const btn = (a: string, label: string, cls = '') =>
  '<button data-m="' + a + '" class="' + cls + '">' + label + '</button>';
const name = (k: string) => ITEMS[k]?.icon + ' ' + ITEMS[k]?.name;
const esc = (v: string) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
let active: Panel | undefined;
export function openStation(l: LifeData, key: string, save: () => void) {
  wake();
  const s = station(l, key);
  if (!s) return;
  active?.close();
  active = new Panel(s, save);
}
class Panel {
  el = document.createElement('div');
  abort = new AbortController();
  help = false;
  confirm = 0;
  mode = 'book';
  recipe = 'food-tomato-egg';
  ingredients: string[] = [];
  fry = false;
  n = 1;
  msg = '';
  last = 0;
  start = performance.now();
  placed = false;
  beat = '';
  cameraStart: any;
  gear?: (working: boolean) => void;
  restore?: () => void;
  constructor(
    public s: Station,
    public save: () => void,
  ) {
    this.el.id = 'meal';
    document.body.append(this.el);
    document.body.classList.add('meal-open');
    this.el.onclick = (e) => {
      const a = (e.target as HTMLElement).closest('button')?.dataset.m;
      if (a) this.click(a);
    };
    window.addEventListener(
      'keydown',
      (e) => {
        e.stopImmediatePropagation();
        if (e.code === 'Escape') this.click(this.help ? 'help' : 'close');
        if (e.code === 'F1') {
          e.preventDefault();
          this.click('help');
        }
        if (e.code === 'Space') {
          e.preventDefault();
          this.click('heat');
        }
      },
      { capture: true, signal: this.abort.signal },
    );
    this.draw();
  }
  close() {
    this.restore?.();
    this.abort.abort();
    this.el.remove();
    document.body.classList.remove('meal-open');
    active = undefined;
  }
  click(a: string) {
    const { l, key } = this.s,
      t = Date.now(),
      [cmd, k] = a.split('/'),
      j = data(l).jobs[key];
    this.msg = '';
    if (cmd === 'close') {
      this.close();
      return;
    }
    if (cmd === 'help') this.help = !this.help;
    else if (this.help) return;
    else if (cmd === 'confirm') this.confirm = +k;
    else if (this.s.kind === 'poultry') {
      this.msg = tend(l, key, t, cmd, +k);
      this.confirm = 0;
      this.save();
      cue('鸡');
    } else if (j) {
      if (cmd === 'heat') timeHeat(j, t);
      if (cmd === 'skip') {
        if (this.s.last) this.s.last = { ...j, start: t - 9000 };
        finish(l, key, t, true);
        this.msg = '已装盘 · ' + name(j.food) + ' ×' + j.n;
      }
      this.save();
    } else if (cmd === 'mode') {
      this.mode = k;
      this.n = 1;
    } else if (cmd === 'recipe') this.recipe = k;
    else if (
      cmd === 'add' &&
      this.ingredients.length < 5 &&
      this.ingredients.filter((x) => x === k).length < l.bag[k]
    )
      this.ingredients.push(k);
    else if (cmd === 'undo') this.ingredients.pop();
    else if (cmd === 'method') this.fry = k === 'fry';
    else if (cmd === 'qty') this.n = Math.max(1, Math.min(20, this.n + Number(k)));
    else if (cmd === 'cook') {
      if (begin(l, key, t, this.mode === 'free' ? this.ingredients : this.recipe, this.n, this.fry)) {
        this.ingredients = [];
        this.save();
        playCue('plant');
      } else this.msg = '请检查食材和份数';
    }
    this.draw();
  }
  draw() {
    const { l, key } = this.s,
      m = data(l),
      j = m.jobs[key],
      t = Date.now(),
      coop = this.s.kind === 'poultry';
    let html =
      '<style>' +
      css +
      '</style><header>' +
      btn('help', this.help ? '返回操作' : 'F1 帮助') +
      btn('close', '离开 ×') +
      '</header>';
    if (this.help)
      html +=
        '<section class="solo"><h2>田园手册</h2><p>按 V 在设施里放置田园鸡舍或凝露小厨。靠近按 F 或点提示。主岛公园门口也有公共厨房。</p><p>在鸡舍领取两只幼鸡和种子。田边选种后自动浇水，干土补水，火除草、风授粉、物理或暗元素增肥。番茄可采三轮。靠近未成熟田按 U 或点立即催熟，再按 F 收获。全世界共享每日五次，北京时间零点恢复。高肥力玉米、卷心菜成熟前授粉有机会长成巨型。</p><p>一份玉米或小麦磨两份谷粮。补粮加水后成长，缺少任一项就暂停。15 分钟成年，每 8 分钟收一轮蛋，最多存六轮。分别抚摸两只成鸡，留空位配对，15 分钟后接雏。出栏会永久移除成鸡，保护或孵化中的鸡不可出栏。</p><p>番茄加鸡蛋做炒蛋，玉米加鸡肉炖汤。自由配菜可放 1～5 份。点引火后自动出锅，指针进入绿色时点控火或按空格可得精制奖励。离开也会继续，成品在背包食用。F1 返回。</p></section>';
    else if (coop) {
      const c = pen(l, key, t),
        n = Math.max(1, c.birds.length),
        mins = (x: number) => Math.ceil(x / minute);
      if (this.confirm) {
        const b = c.birds.find((a) => a.id === this.confirm)!;
        html +=
          '<section class="bottom"><h2>确认出栏？</h2>🐔 ' +
          esc(b.name) +
          ' · 亲密 ' +
          b.bond +
          ' / 5<p>这只鸡将永久离开，获得鸡肉 ×2。未领取的蛋一并收取。</p>' +
          btn('confirm/0', '留下') +
          btn('ship/' + b.id, '确认出栏', 'danger') +
          '</section>';
      } else
        html +=
          '<section><h2>田园鸡舍 · ' +
          c.birds.length +
          ' / 6</h2>贝壳 ' +
          l.coins +
          ' · 谷粮 ' +
          (l.bag['art-grain'] ?? 0) +
          '<p>余粮 ' +
          mins(c.feed / n) +
          ' 分钟 · 水 ' +
          mins(c.water / n) +
          ' 分钟</p>' +
          (!m.gift && !l.records['meadow-gift'] ? btn('gift', '领取幼鸡和种子', 'on') : '') +
          btn('buy', '幼鸡 · 20 贝壳') +
          btn('mill', '磨粮 · 玉米或小麦') +
          btn('feed', '一键补粮') +
          btn('water', '添水') +
          btn('collect', '收取全部蛋和羽毛', 'on') +
          '<article>' +
          (c.nest
            ? c.nest.left
              ? '孵化中 · ' + mins(c.nest.left) + ' 分钟'
              : btn('hatch', '接雏', 'on')
            : btn('breed', '配对孵蛋')) +
          '<small>两只亲密度至少 1 的成鸡，需有空位、水和饲料。</small></article><strong>' +
          this.msg +
          '</strong></section><section class="right"><h2>鸡群</h2>' +
          c.birds
            .map(
              (b) =>
                '<article>' +
                (b.age >= adult ? '🐔' : '🐥') +
                ' ' +
                esc(b.name) +
                ' · ♥ ' +
                b.bond +
                '<small>' +
                (b.age >= adult ? '成年 · 蛋 ' + b.eggs : '还需 ' + mins(adult - b.age) + ' 分钟成年') +
                '</small>' +
                btn('pet/' + b.id, '抚摸') +
                btn('lock/' + b.id, b.locked ? '解除保护' : '保护') +
                (b.age >= adult && !b.locked && !c.nest?.parents.includes(b.id)
                  ? btn('confirm/' + b.id, '出栏')
                  : '') +
                '</article>',
            )
            .join('') +
          '</section>';
    } else if (j)
      html +=
        '<section class="bottom"><b>' +
        name(j.food) +
        ' ×' +
        j.n +
        '</b>　<span id="meal-step"></span><div class="meter"><i></i></div>' +
        btn('heat', j.tried ? (j.fine ? '精制成功' : '正常火候') : '绿色时控火 · 可选', 'on') +
        btn('skip', '直接出锅') +
        '</section>';
    else {
      const free = this.mode === 'free',
        r = free ? combine(this.ingredients, this.fry) : RECIPES.find((x) => x.id === this.recipe);
      const first = ['food-tomato-egg', 'food-chicken-corn'];
      html +=
        '<section><h2>凝露小厨</h2>' +
        btn('mode/book', '食谱', free ? '' : 'on') +
        btn('mode/free', '自由配菜', free ? 'on' : '') +
        '<article>' +
        (free
          ? Object.keys(l.bag)
              .filter(edible)
              .map((k) => btn('add/' + k, name(k) + ' ×' + l.bag[k]))
              .join('') || '背包暂无食材'
          : [...RECIPES]
              .sort((a, b) => Number(first.includes(b.id)) - Number(first.includes(a.id)))
              .map((x) => btn('recipe/' + x.id, name(x.id), x.id === this.recipe ? 'on' : ''))
              .join('')) +
        '</article></section><section class="right"><h2>' +
        (r ? name(r.id) : '选择 1～5 份食材') +
        '</h2>' +
        (free
          ? btn('method/soup', '炖煮', this.fry ? '' : 'on') +
            btn('method/fry', '翻炒', this.fry ? 'on' : '') +
            btn('undo', '撤回一份')
          : '') +
        '<p>' +
        Object.entries(r?.needs ?? {})
          .map(([k, n]) => name(k) + '　' + (l.bag[k] ?? 0) + ' / ' + n * this.n)
          .join('<br>') +
        '</p>' +
        btn('qty/-1', '−') +
        ' ' +
        this.n +
        ' 份 ' +
        btn('qty/1', '＋') +
        '<p>' +
        btn('cook', '引火制作', 'on') +
        '</p><small>约 9 秒自动装盘，可跳过。绿色区间控火可延长增益。</small><strong>' +
        this.msg +
        '</strong></section>';
    }
    const scroll = Array.from(this.el.querySelectorAll('section')).map((x) => x.scrollTop);
    this.el.innerHTML = html;
    this.el.querySelectorAll('section').forEach((x, i) => (x.scrollTop = scroll[i] ?? 0));
  }
}
export function meadowFrame(
  scene: any,
  camera: any,
  l: LifeData,
  save: () => void,
  slime: any,
  actor: any,
  walker?: any,
  steps?: (boxes: any[]) => void,
) {
  const t = Date.now(),
    now = performance.now(),
    a = active;
  gardenLod(camera);
  animateStations(scene, t, now / 1000);
  for (const k of Object.keys(l.meadow?.jobs ?? {})) {
    const done = finish(l, k, t);
    if (done) {
      save();
      if (a?.s.key === k) {
        a.msg = '已装盘 · ' + name(done.food) + ' ×' + done.n;
        a.draw();
        playCue('harvest');
      }
    }
  }
  if (!a) return;
  const s = a.s,
    g = s.group;
  let root = g;
  while (root.parent) root = root.parent;
  if (root !== scene) {
    a.close();
    return;
  }
  const coop = s.kind === 'poultry',
    j = l.meadow?.jobs[s.key],
    d = j ? (t - j.start) / 1000 : 0;
  if (coop && !a.help && now - a.last > 3000) {
    a.last = now;
    a.draw();
  }
  if (j) {
    const beat = d < 1 ? '备菜' : d < 2.5 ? '切配' : d < 3.5 ? '下锅' : d < 6 ? '掌勺' : d < 7 ? '揭盖' : '装盘';
    const el = a.el.querySelector<HTMLElement>('#meal-step'),
      bar = a.el.querySelector<HTMLElement>('i');
    if (el) el.textContent = beat;
    if (bar) bar.style.left = Math.min(100, Math.max(0, ((d - 3.5) / 3.5) * 100)) + '%';
    if (a.beat !== beat) {
      a.beat = beat;
      cue(beat, j.fry);
      if (!actor && (beat === '下锅' || beat === '装盘')) {
        if (walker) walker.vy = 4;
        else slime.jump();
      }
    }
  }
  const world = (x: number, y: number, z: number) => g.localToWorld(new T.Vector3(x, y, z));
  if (!a.placed && (coop || s.parts.step)) {
    a.placed = true;
    a.cameraStart = camera.clone();
    const up = camera.up.clone();
    slime.setMenuPointer('help', true);
    a.restore = () => {
      camera.up.copy(up);
      slime.setMenuPointer('help', false, false);
    };
    slime.keys?.clear();
    if (!coop) {
      const step = s.parts.step,
        x = actor ? 0.025 : -0.56,
        z = actor ? -0.68 : -0.98,
        h = actor ? 0.68 : 1.09;
      if (step) {
        step.visible = true;
        step.scale.y = h / 1.1;
        step.position.set(x, h - 0.068 * step.scale.y, z);
      }
      const target = world(x, h, z),
        previous = a.restore;
      let release = () => {};
      if (!actor && walker) {
        const ground = walker.ground,
          old = ground.extraFloor,
          n = target.clone().normalize(),
          back = walker.n.clone();
        ground.extraFloor = (p: any) =>
          p.distanceTo(n) * ground.r < 0.51 ? target.length() - ground.r : (old?.(p) ?? -Infinity);
        walker.reset(n);
        walker.heading = 0;
        release = () => {
          ground.extraFloor = old;
          walker.reset(back);
        };
      } else if (!actor) {
        const old = slime.position.slice(),
          name = 'meadow-step';
        steps?.([
          {
            name,
            min: [target.x - 0.44, target.y - 0.12, target.z - 0.44],
            max: [target.x + 0.44, target.y, target.z + 0.44],
          },
        ]);
        slime.teleport(
          target
            .clone()
            .add(new T.Vector3(0, 0.04, 0))
            .toArray(),
        );
        slime.forward = world(0.36, 0, 1)
          .sub(world(0, 0, 0))
          .normalize()
          .toArray();
        release = () => {
          steps?.([]);
          slime.teleport(old);
        };
      }
      s.parts.human = !!actor;
      const oldPosition = actor?.position.clone(),
        oldRotation = actor?.quaternion.clone();
      const hidden: any[] = [];
      actor?.traverse((o: any) => {
        if (o.visible && o.name.startsWith('BellfallSword')) {
          hidden.push(o);
          o.visible = false;
        }
      });
      a.gear = (working) => {
        for (const o of hidden) o.visible = !working;
      };
      a.restore = () => {
        s.parts.human = false;
        if (actor) {
          releaseChef(actor);
          actor.position.copy(oldPosition);
          actor.quaternion.copy(oldRotation);
          actor.updateMatrixWorld(true);
        }
        for (const o of hidden) o.visible = true;
        if (step) step.visible = false;
        release();
        previous?.();
      };
    }
  }
  if (!a.placed) return;
  if (!coop && actor) {
    a.gear?.(!!j);
    poseChef(actor, s, !!j);
  } else if (!coop && j && !walker) slime.plantingPose((d * 1.6) % 1);
  const tall = innerHeight > innerWidth,
    dist = Math.max(1, 1.4 / camera.aspect) * (coop ? 1.58 : 1) * (j ? 0.88 : 1.04);
  const eye = world((actor ? 1.1 : -0.84) * dist, 1.28 + 1.19 * dist, 3.02 * dist),
    target = world(
      coop ? 0 : actor ? 0 : -0.28,
      (coop ? 0.66 : actor ? 1.47 : 1.35) - (tall && !j ? 0.52 * dist : 0),
      0,
    );
  camera.up.copy(
    world(0, 1, 0)
      .sub(world(0, 0, 0))
      .normalize(),
  );
  camera.position.copy(eye);
  camera.lookAt(target);
  const k = Math.min(1, (now - a.start) / 520);
  camera.position.lerp(a.cameraStart.position, (1 - k) ** 3);
  camera.quaternion.slerp(a.cameraStart.quaternion, (1 - k) ** 3);
  camera.updateMatrixWorld();
}
