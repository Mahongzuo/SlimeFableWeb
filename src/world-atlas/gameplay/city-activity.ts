import { changeShells } from '../../life/shell-wallet';
import type { Box, Vec } from '../../slime/types';
import { newCityProgress, type CityProgress } from '../persistence/state';
import { tr } from '../core/catalog';
import { CityScenery } from './city-scenery';
import type { DistrictHome } from './home';

type Words = [string, string];
const boatTitle: Words = ['雨中的菱舟', 'Rain on the lake'];
const lampTitle: Words = ['找不到地址的灯铺', 'A shop without an address'];
const lakeSteps: Words[] = [
  ['沿湖岸找装菱角的小舟', 'Find the chestnut boat on the lakeshore'],
  ['游到船侧，推舟向桥前的荷花', 'Swim against the hull towards the lotus before the bridge'],
  ['从两列荷花之间穿过石拱桥', 'Guide the boat between the lotus markers and under the arch'],
  ['先对准两根护木，再直推入埠', 'Guide the boat between the wooden dock fenders'],
  ['靠近船头按 F 系缆', 'Press F beside the bow to moor'],
];
const hillSteps: Words[] = [
  ['沿长梯下到江岸灯摊', 'Follow the long staircase down to the lantern stall'],
  ['提灯登石梯，找夹层门牌', 'Carry the lantern up the stairs to the gallery sign'],
  ['按住 C 摊开，从卷帘下穿过', 'Hold C to flatten and pass under the shutter'],
  ['朝木墙持续移动，贴墙翻上栈道', 'Keep moving into the timber wall to climb onto the upper walk'],
  ['在门楣下按 F 挂灯开铺', 'Press F beneath the shop sign to hang the lantern'],
];
const dist = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const flat = (p: Vec, q: Vec) => Math.hypot(p[0] - q[0], p[2] - q[2]);

export class CityActivity {
  art: CityScenery;
  path: Vec[];
  state: CityProgress;
  playing = false;
  private climbed = false;
  private enteredShutter = false;
  private boatPos: Vec = [0, 0, 0];
  private yaw = 0;
  private velocity = [0, 0];
  private turning = 0;
  private lastSave = 0;
  private lifting=0;
  private cargo=3;
  private sheltered=false;
  get onLift(){return this.lifting>0}
  get liftFraction(){return Math.min(1,this.lifting/2.4)}
  get load(){return this.cargo}
  constructor(
    public home: DistrictHome,
    public lake: boolean,
  ) {
    const { a, t } = home;
    this.state = (a.data.cities ??= {})[t.r.id] ??= newCityProgress();
    this.art = new CityScenery(home);
    this.path = lake ? this.lakeCourse() : this.hillCourse();
    const [x, y, z] = t.sites[0].land;
    this.art.sign(
      [x - 2, y, z],
      lake ? '湖岸 · 菱舟埠' : '江岸 · 灯摊 ↓',
      lake ? 'Lakeside boat' : 'Lantern stall ↓',
    );
    this.restoreBoat();
    this.pose();
  }
  private lakeCourse(): Vec[] {
    const { t } = this.home,
      gate = t.sites[0].land;
    // Follow the line from the gate to the existing stone arch until the keel is afloat.
    let start: Vec = [1910, 0, -200];
    for (let i = 0; i <= 200; i++) {
      const u = i / 200,
        x = gate[0] + (1780 - gate[0]) * u,
        z = gate[2] + (-154 - gate[2]) * u;
      if (
        t.water(x, z) !== undefined &&
        [
          [0, 0],
          [3, 0],
          [-3, 0],
          [0, 3],
          [0, -3],
        ].every(([u, v]) => t.height(x + u, z + v) < -0.8)
      ) {
        start = [x, 0, z];
        break;
      }
    }
    const end: Vec = [1814, 0, -108];
    this.art.makeBoat();
    for (const [x, z] of [
      [1780, -151],
      [1780, -108],
    ])
      for (const dx of [-4, 4]) this.art.marker([x + dx, 0.08, z]);
    for (const dz of [-1.42, 1.42]) {
      this.art.box('dock fender', [end[0], 0.24, end[2] + dz], [6, 0.3, 0.22], '#866046');
      for (const dx of [-2.7, 2.7])
        this.art.box('dock pile', [end[0] + dx, -1, end[2] + dz], [0.31, 3, 0.31], '#663e2e');
    }
    this.art.box('landing', [end[0] + 4, 0.3, end[2]], [1.8, 0.35, 4.8], '#b08456');
    // Eight separate bays connect the low landing to the higher lakeside causeway.
    for(let bay=0;bay<8;bay++){
      const z=end[2]-2.4-(bay+.5)*2, y=.54+bay*.29;
      this.art.box('jetty tread',[end[0]+4,y-.15,z],[1.8,.30,2],'#a7794e');
      if(bay%2===0)for(const side of [-.64,.64]){
        const floor=t.height(end[0]+4+side,z);
        if(floor<y-.3)this.art.box('jetty pile',[end[0]+4+side,(floor+y-.3)/2,z],[.19,y-.3-floor,.19],'#624731');
      }
    }
    this.art.sign([end[0] + 4, 0.48, end[2] + 1.7], '菱舟埠', 'Boat landing');
    return [start, [1780, 0, -151], [1780, 0, -108], end, end];
  }
  private hillCourse(): Vec[] {
    const { t } = this.home;
    const stair = (z: number): Vec => [1522, t.top(1522, z, t.height(1522, z), 45) + 0.03, z];
    const start = stair(-59),
      entrance = stair(-19),
      y = entrance[1],
      z = entrance[2],
      art = this.art;
    // The existing staircase ends at x=1525. Join the gallery along that edge.
    art.box('gallery floor', [1532, y - 0.22, z], [14, 0.44, 3.8], '#976a46');
    art.box('shutter', [1531, y + 1.21, z], [0.38, 1.72, 3.8], '#795747');
    for (const side of [-1, 1]) {
      art.box('gallery rail', [1531.9, y + 0.61, z + side * 1.85], [13.8, 1.22, 0.1], '#713f30');
      art.box('shutter frame', [1531, y + 1.06, z + 1.68 * side], [0.56, 2.12, 0.22], '#ad693e');
    }
    art.box('climbing wall', [1540, y + 1.65, z], [2, 3.3, 3.8], '#a76843');
    art.box('upper walk', [1544, y + 3.1, z], [6, 0.4, 3.8], '#bb885a');
    art.box('shop wall', [1546.9, y + 4.7, z], [0.24, 2.8, 3.8], '#6c4439');
    art.window = art.box('shop window', [1546.74, y + 4.7, z], [0.07, 1.1, 1.7], '#dc9346', false);
    art.box('shop eaves', [1546.4, y + 6.22, z], [1.4, 0.22, 4.3], '#494a43');
    const stallSign = stair(start[2] + 3.2);
    art.sign([stallSign[0] - 1.5, stallSign[1], stallSign[2]], '江岸灯摊', 'Lantern stall');
    art.sign([1525.4, y, z + 1.4], '夹层 →', 'Gallery →');
    art.sign([1543.25, y + 3.3, z + 1.28], '山城灯铺', 'Hillside lamps');
    art.stall(start);
    art.furnishShop(y, z);
    art.lamp();
    return [start, [1526, y, z], [1532.25, y, z], [1540, y + 3.3, z], [1545.4, y + 3.3, z]];
  }
  title() {
    return tr(...(this.lake ? boatTitle : lampTitle));
  }
  private steps() {
    return this.lake ? lakeSteps : hillSteps;
  }
  hint() {
    const idx = this.playing ? this.state.step : 0,
      p = this.playing ? this.path[idx] : this.resumePoint();
    const s = this.home.a.s,
      dx = p[0] - s.position[0],
      dz = p[2] - s.position[2];
    const angle = Math.atan2(-dx, -dz) - s.yaw;
    const arrow = ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][(Math.round((angle * 4) / Math.PI) + 16) % 8];
    if (!this.playing && !this.state.step && this.state.completions && flat(s.position, this.path[4]) < 8)
      return this.title() + ' · ' + tr('最佳', 'Best') + ' ' + Math.ceil(this.state.best) + ' s';
    const label =
      !this.playing && this.state.step ? tr('返回上次进度', 'Resume activity') : tr(...this.steps()[idx]);
    return label + ' ' + arrow + ' ' + Math.round(Math.hypot(dx, dz)) + ' m';
  }
  help(): Words[] {
    const extra: Words[] = this.lake
      ? [
          [
            '在湖岸菱舟旁按 F 解缆。摇杆或 WASD 游向船尾推动，顶船侧可转向。荷叶摆向提示横流。',
            'Press F beside the boat to untie it. Swim against the stern with the stick or WASD. Push the side to steer. Watch the lotus leaves for the current.',
          ],
          [
            '先到桥南两朵荷花，再从拱孔穿向北侧。按住 C 或触屏下潜看桥墩。把舟沿护木对正后，在船旁按 F 系缆。',
            'Reach the southern lotus pair, then pass under the arch to the north. Hold C or Dive to inspect the piers. Align the hull between the fenders and use F to moor.',
          ],
          [
            '要扶正小舟，停在船边按 F。小舟回到最近一段，玩家一起回到船尾。',
            'Stop beside the hull and press F to right it. You and the boat return to the last checkpoint.',
          ],
        ]
      : [
          [
            '从主锚往江岸走，下长石梯，在灯摊按 F 提灯。沿梯向上，在夹层门牌处右转。',
            'Descend the long stone stairs from the gate. Press F at the riverside lantern stall. Carry the lamp up to the gallery sign and turn onto the deck.',
          ],
          [
            '键鼠按住 C，触屏按住摊开，同时往卷帘下移动。过门后松开，朝尽头木墙走到翻上栈道，也可在木墙前按 F 乘升降梯。',
            'Hold C or the touch Flatten button while moving under the shutter. Release and push into the timber wall to climb. Or press F at the lift before it.',
          ],
          [
            '在店门下按 F 挂灯。跌下栈道会回到上个落脚处，灯仍在手中。',
            'Use F at the shop door to hang the light. A fall returns you to the last platform with the lantern.',
          ],
        ];
    return [
      this.lake ? boatTitle : lampTitle,
      this.steps()[this.state.step],
      ...extra,
      [
        '可选：重玩刷新个人时间。中途离开，下次在检查点或主锚路牌旁按 F 续玩。',
        'Optional: replay for a best time. After a break, use F at the checkpoint or gate sign to resume.',
      ],
    ];
  }
  private resumePoint() {
    return this.path[Math.max(0, this.state.step - 1)];
  }
  private restoreBoat() {
    if (!this.lake) return;
    this.boatPos = [...this.resumePoint()];
    this.velocity = [0, 0];
    this.turning = 0;
    const next = this.path[Math.min(3, Math.max(1, this.state.step))];
    this.yaw = Math.atan2(this.boatPos[2] - next[2], next[0] - this.boatPos[0]);
  }
  private save() {
    this.home.a.save.write();
    this.lastSave = this.state.elapsed;
  }
  suspend() {
    if (!this.playing) return;
    if(this.lifting){this.home.a.s.releaseDeck();this.lifting=0}
    this.playing = false;
    this.climbed = this.enteredShutter = false;
    this.save();
    this.restoreBoat();
    this.pose();
  }
  private advance() {
    this.state.step++;
    this.save();
    this.home.a.game.ui.toast(tr(...this.steps()[this.state.step]), 2600);
  }
  private finish() {
    if (!this.playing || this.state.step !== 4) return;
    const s = this.state,
      first = !s.completions;
    s.best = s.best ? Math.min(s.best, s.elapsed) : s.elapsed;
    s.completions++;
    s.elapsed = 0;
    s.step = 0;
    if (first) changeShells(this.home.a.save.data.life, 15, 'earn', 'voyage');
    this.playing = false;
    this.save();
    this.pose();
    this.home.a.game.life.refresh(this.home.a.save.data.life);
    this.home.a.game.ui.toast(
      this.title() +
        ' · ' +
        tr('完成', 'Complete') +
        ' · ' +
        Math.ceil(s.best) +
        ' s' +
        (first ? tr(' · 15 贝壳', ' · 15 shells') : ''),
      4600,
    );
  }
  private restartPlayer() {
    const { a } = this.home,
      point = this.resumePoint();
    if (this.lake) {
      this.restoreBoat();
      a.move([point[0] - Math.cos(this.yaw) * 2.5, 0.04, point[2] + Math.sin(this.yaw) * 2.5]);
    } else a.move([point[0], point[1] + 0.1, point[2]]);
  }
  interactable() {
    const { a, t } = this.home,
      p = a.s.position,
      step = this.state.step;
    if (a.flying || a.stage.spectate || a.game.forms.busy) return;
    let words: Words, action: () => void, target = this.path[0];
    if (!this.playing) {
      const resume = step > 0 && (dist(p, t.sites[0].land) < 5 || dist(p, this.resumePoint()) < 5);
      if (!resume && dist(p, this.path[0]) > 4.8) return;
      if (resume) target = dist(p, t.sites[0].land) < 5 ? t.sites[0].land : this.resumePoint();
      words = resume
        ? ['继续上次活动', 'Resume activity']
        : this.lake
          ? ['解开菱舟', 'Untie boat']
          : ['提起店灯', 'Take lantern'];
      action = () => {
        this.playing = true;
        this.sheltered=false;
        this.cargo=3;
        if(!step)a.game.ui.toast(this.lake?tr('雨要来了。三篮菱角，过桥避雨，再靠岸。','Three baskets aboard. Take shelter under the arch before docking.'):tr('十八楼，出门就是地面。替我找到那扇黑着的窗。','The eighteenth floor opens onto a street. Find the dark window.'),4000);
        this.climbed = this.enteredShutter = false;
        if (step) {
          this.restartPlayer();
        } else {
          this.state.elapsed = 0;
          this.state.step = 1;
          this.restoreBoat();
        }
        this.save();
        this.pose();
      };
    } else if(!this.lake&&step===3&&this.lifting===0&&Math.hypot(p[0]-1536,p[2]+19)<1.7&&Math.abs(p[1]-this.path[1][1])<1){
      target=[1536,this.path[1][1],-19];
      words=['乘升降梯','Take lift'];action=()=>{this.lifting=.001};
    } else if (step === 4 && dist(p, this.path[4]) < (this.lake ? 4.3 : 2.8)) {
      words = this.lake ? ['系缆靠岸', 'Moor boat'] : ['挂灯开铺', 'Hang lantern'];
      target = this.path[4];
      action = () => this.finish();
    } else if (this.lake && dist(p, this.boatPos) < 3.2 && Math.hypot(...this.velocity) < 0.55) {
      words = ['扶正菱舟', 'Right boat'];
      target = this.boatPos;
      action = () => this.restartPlayer();
    } else return;
    return {
      id: 'city-activity',
      position: target,
      radius: 5,
      prompt: () => ({ title: tr(...words), sub: this.title() }),
      act: action,
    };
  }
  hull(): Box | undefined {
    if (!this.lake) return;
    const [x, , z] = this.boatPos;
    return {
      name: 'water chestnut hull',
      min: [x - 1.7, -0.3, z - 0.6],
      max: [x + 1.7, 0.42, z + 0.6],
      yaw: this.yaw,
      walkable: false,
      climbable: false,
    };
  }
  private push(dt: number) {
    const { s } = this.home.a,
      [x, , z] = this.boatPos;
    const dx = x - s.position[0],
      dz = z - s.position[2],
      c = Math.cos(this.yaw),
      b = Math.sin(this.yaw);
    const along = dx * c - dz * b,
      side = dx * b + dz * c;
    const contact =
      Math.hypot(Math.max(0, Math.abs(along) - 1.7), Math.max(0, Math.abs(side) - 0.6)) < 0.85 &&
      Math.abs(s.position[1]) < 1.3;
    if (contact) {
      const u = s.velocity[0],
        v = s.velocity[2],
        toward = u * dx + v * dz;
      if (toward > 0) {
        this.velocity[0] += u * dt * 2.3;
        this.velocity[1] += v * dt * 2.3;
        this.turning += (dx * v - dz * u) * dt * 0.38;
      }
    }
    const current = Math.sin(this.home.a.time * 0.6 + z * 0.12);
    const underBridge=Math.abs(x-1780)<11&&Math.abs(z+135)<4.6;
    if(underBridge&&!this.sheltered){
      this.sheltered=true;
      this.home.a.game.ui.toast(tr('桥下风息了。顺水对正北岸的荷花。','Shelter! Line up with the lotus across the bridge.'),2800);
    }
    const shoal=z<-151&&x>1790&&x<1880&&Math.abs(z-(-151-(x-1780)*.39))<4.2;
    // Rainwater weighs the baskets down. Under the arch they can drain.
    this.cargo=Math.max(3,Math.min(5,this.cargo+dt*(underBridge?-.86:this.home.shadows?.life.weather?.042:-.18)));
    const drag = Math.exp(-(shoal?1.17:1.34+this.cargo*.025) * dt);
    this.velocity[0] = this.velocity[0] * drag + current * (underBridge?0:this.home.shadows?.life.weather ? .19 : .084) * dt;
    this.velocity[1] *= drag;
    this.turning *= Math.exp(-2.2 * dt);
    let angle = this.yaw + this.turning * dt;
    if (Math.hypot(...this.velocity) > 0.2) {
      const bearing = Math.atan2(-this.velocity[1], this.velocity[0]);
      const delta = bearing - angle;
      angle += Math.atan2(Math.sin(2 * delta), Math.cos(2 * delta)) * 0.7 * dt;
    }
    const u = x + this.velocity[0] * dt,
      v = z + this.velocity[1] * dt;
    const { t } = this.home;
    const navigable = (u: number, v: number, angle: number) =>
      [-1.7, 0, 1.7].every((d) => {
        const px = u + Math.cos(angle) * d,
          pz = v - Math.sin(angle) * d;
        if (t.height(px, pz) > -0.34 || t.water(px, pz) === undefined) return false;
        if (Math.abs(pz + 135) < 5.3 && Math.abs(px - 1780) > 12 && Math.abs(px - 1780) < 36) return false;
        const [dockX,,dockZ]=this.path[3];
        if(px>=dockX-3.3 && px<dockX+3.4 && Math.abs(Math.abs(pz-dockZ)-1.42)<.62)return false;
        return !(px>=dockX+3.1 && px<dockX+5.2 && pz>dockZ-18.5 && pz<dockZ+2.8);
      });
    if (navigable(u, v, angle)) {
      this.boatPos = [u, 0, v];
      this.yaw = angle;
    } else {
      // A glancing blow slides along a pier. Rejecting both axes would pin the boat
      // against the first fender while the swimmer is trying to correct its heading.
      if (navigable(u, z, this.yaw)) this.boatPos[0] = u;
      else this.velocity[0] = 0;
      if (navigable(this.boatPos[0], v, this.yaw)) this.boatPos[2] = v;
      else this.velocity[1] = 0;
      if (navigable(this.boatPos[0], this.boatPos[2], angle)) this.yaw = angle;
      else this.turning = 0;
    }
    const step = this.state.step;
    if (
      step < 4 &&
      flat(this.boatPos, this.path[step]) < (step === 3 ? 2.3 : 6) &&
      (step !== 3 || Math.abs(Math.sin(this.yaw)) < 0.42)
    )
      this.advance();
  }
  tick(dt: number) {
    this.art.labels();
    const a = this.home.a,
      p = a.s.position,
      step = this.state.step;
    if (this.playing) {
      if (
        a.flying ||
        a.local?.builder.active ||
        (this.lake ? flat(p, this.boatPos) > 75 : flat(p, this.path[1]) > 165)
      ) {
        this.suspend();
        return;
      }
      this.state.elapsed += dt;
      if (this.state.elapsed - this.lastSave >= 12) this.save();
      if (this.lake && step < 4) this.push(dt);
      if (this.lifting>0){
        this.lifting+=dt;
        const u=this.liftFraction,v=u*u*(3-2*u),p:Vec=[1536+v*6,this.path[1][1]+3.33*Math.min(1,v*2),-19];
        a.s.attachDeck(p,[0,1,0]);
        if(u>=1){this.lifting=0;a.s.releaseDeck();a.move(p);this.advance()}
        this.pose();return;
      }
      if (!this.lake) {
        const goal = this.path[step],
          floor = this.path[1][1];
        if (step >= 2 && p[1] < floor - 3) {
          this.restartPlayer();
          this.climbed = this.enteredShutter = false;
        } else if (step === 1 && dist(p, goal) < 2.3 && a.s.grounded) this.advance();
        else if (step === 2) {
          if (a.s.spread > 0.65 && Math.abs(p[2] - goal[2]) < 1.65 && p[0] > 1529.8 && p[0] < 1531)
            this.enteredShutter = true;
          if (this.enteredShutter && a.s.spread > 0.55 && dist(p, goal) < 0.9) this.advance();
        } else if (step === 3) {
          if (a.s.cling && Math.abs(p[0] - 1539) < 1.6 && Math.abs(p[2] - goal[2]) < 2.2) this.climbed = true;
          if (this.climbed && dist(p, goal) < 2 && p[1] >= goal[1] - 0.2) this.advance();
        }
      }
    }
    this.pose();
  }
  private pose() {
    const { a } = this.home;
    if (this.lake) {
      this.art.boat.position.set(this.boatPos[0], 0.07 + (3-this.cargo)*.035 + 0.035 * Math.sin(a.time * 2), this.boatPos[2]);
      this.art.boat.rotation.set(0.018 * Math.sin(a.time * 1.6), this.yaw, 0);
      this.art.leaves.forEach((q, i) => {
        q.rotation.z = 0.15 * Math.sin(a.time * 0.6 + q.position.z * 0.12);
        q.position.y = 0.09 + 0.035 * Math.sin(a.time + i);
      });
    } else {
      const p = this.playing ? a.s.position : this.state.completions ? this.path[4] : this.path[0];
      if(this.playing)this.art.lantern.position.set(p[0],p[1]+1,p[2]+.42);
      else if(this.state.completions)this.art.lantern.position.set(1545.85,p[1]+1.78,p[2]-1.17);
      else this.art.lantern.position.set(p[0]-2.25,p[1]+1.36,p[2]-.7);
      this.art.window.material.emissive.setHex(this.state.completions ? 0xffa73b : 0x281408);
    }
  }
  dispose() {
    this.suspend();
    this.art.dispose();
  }
}
