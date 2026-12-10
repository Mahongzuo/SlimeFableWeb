import { COUNTRIES } from './meta.js';
import { inside, names, district, roads, nearest, sites, entrances } from './plan.js';
import { infill } from './regions.js';
import { extras } from './quarters.js';
import { footprints } from './vegas.js';
import { lots } from './districts.js';
import { local } from './roads.js';
import { rotY } from '../../config.js';
import { models } from './vehicles.js';
import { showName } from './sphere.js';
export class HUD {
  constructor() {
    document.head.insertAdjacentHTML(
      'beforeend',
      `<style>
 #us{position:fixed;inset:0;pointer-events:none;color:#fff;font:14px/1.55 "Segoe UI","Microsoft Yahei",sans-serif;text-shadow:0 2px 5px #000}
 #badge{position:absolute;left:26px;top:24px;font-weight:600;font-size:23px;letter-spacing:2px}#badge small{display:block;font:11px/1.8 monospace;letter-spacing:3px;color:#ffda96}
 #usmap{position:absolute;left:25px;bottom:29px;width:184px;height:184px;border:2px solid #ffffffa6;border-radius:50%;box-shadow:0 5px 30px #0006}
  #usmap[hidden]{display:none} #usmap.big{left:50%;bottom:50%;width:min(76vh,82vw);height:min(76vh,82vw);transform:translate(-50%,50%);border-radius:12px}
 #dash{position:absolute;left:237px;bottom:49px;font-weight:600;font-size:18px}#dash small{font-size:13px;color:#ffe2ad}
 #keys{position:absolute;bottom:23px;right:24px;background:#0a1526c9;border-radius:8px;padding:9px 15px;font-size:13px;max-width:430px}
 #keys strong{color:#ffd191}#us[hidden]{display:none}
 </style>`,
    );
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div id="us"><div id="badge"></div><canvas id="usmap" width="768" height="768"></canvas><div id="dash"></div><div id="keys"></div></div>',
    );
    this.el = document.querySelector('#us');
    this.map = document.querySelector('#usmap');
    this.g = this.map.getContext('2d');
    this.big = false;
    this.help = false;
    this.hidden = location.search.includes('render');
  }
  draw(d) {
    let i = d.i,
      p = d.travel,
      t = d.t,
      active = d.mode === 'play',
      car = p.car,
      [x, z] = local(i, active ? p.p : d.camera.position, t),
      e = entrances[i];
    this.el.hidden = this.hidden;
    document.querySelector('#map-switch').style.display = this.hidden ? 'none' : '';
    if (this.hidden) return;
    let put = (id, s) => {
      let a = document.getElementById(id);
      if (a.innerHTML !== s) a.innerHTML = s;
    };
    put(
      'badge',
      '<small>WORLD SLICES   /   V     ·     ' +
        (d.night > 0.5 ? 'BLUE HOUR' : 'GOLDEN HOUR') +
        '</small>' +
        (d.mode === 'tour' || d.all ? '美国八城' : COUNTRIES[i] + '   ' + names[i]),
    );
    let prompt =
      p.under >= 0
        ? 'E 返回地面'
        : car
          ? '停稳后 E 下车'
          : p.nearby(t)
            ? 'E 驾驶 ' + models[p.nearby(t).k]
            : Math.hypot(x - e.x, z - e.z) < 6
              ? 'E 搭乘地下升降梯'
              : '';
    put(
      'dash',
      active && !this.big
        ? district(i, x, z) +
            '<br><small>' +
            nearest(i, x, z).name +
            '　' +
            prompt +
            '</small>' +
            (car ? '<br>' + Math.round(Math.abs(3.6 * p.speed)) + ' km/h' : '')
        : '',
    );
    put(
      'keys',
      this.help
        ? '<strong>美国八城 · 操作</strong><br>1–8 定位城市　Shift + 数字 切换机位　K 天际线<br>0 全盘　C 地核　F 自由飞行　Q/E 升降<br>G 步行　WASD 移动　Shift 加速　鼠标转向<br>E 上下车或乘升降梯　Space 手刹　V 切换视角<br>Tab 地图　R 返回公路　Esc 退出漫游<br>N 昼夜　M 声音　T 导览　Shift + T 全程夕阳　B 环线回放<br>Sphere　J 换节目或恢复轮播　U 播放本地视频<br>P 摄影模式　H 收起帮助'
        : active
          ? 'WASD 移动　E 互动　Tab 地图　N 昼夜　H 帮助'
          : i === 4 && !d.all
            ? 'K 天际线　Sphere · ' + showName() + '　J 换节目　U 本地视频　N 昼夜　H 帮助'
            : '1–8 城市　K 天际线　G 步行与驾驶　N 昼夜　T 导览　H 帮助',
    );
    this.map.hidden = !active && !this.big;
    if (this.map.hidden) return;
    let stamp = [
      i,
      this.big,
      Math.round(x * 2),
      Math.round(z * 2),
      Math.round((p.yaw + (car ? 0 : p.turn)) * 100),
    ].join('/');
    if (this.stamp === stamp) return;
    this.stamp = stamp;
    this.map.classList.toggle('big', this.big);
    let g = this.g,
      S = this.big ? 0.25 : 2.35;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#102738';
    g.fillRect(0, 0, 768, 768);
    g.translate(384, 384);
    g.scale(S, S);
    g.translate(this.big ? -2160 : -x, this.big ? 0 : -z);
    this.land ??= [];
    if (!this.land[i]) {
      let m = document.createElement('canvas');
      m.width = 350;
      m.height = 280;
      let ctx = m.getContext('2d');
      for (let X = 0; X < 350; X++)
        for (let Z = -140; Z < 140; Z++)
          if (inside(10 * X, 10 * Z, 0)) {
            let h = d.world.ctx[i].h(X * 10, Z * 10);
            if (h > 0) {
              ctx.fillStyle = h > 130 ? '#706c61' : i === 4 ? '#755645' : '#475447';
              ctx.fillRect(X, Z + 140, 1, 1);
            }
          }
      this.land[i] = m;
    }
    g.drawImage(this.land[i], 0, -1400, 3500, 2800);
    g.fillStyle = '#1b3039';
    for (const group of [lots[i], infill[i], extras[i], i === 4 ? footprints : []])
      for (const b of group) {
        g.save();
        g.translate(b.x, b.z);
        g.rotate(-(b.yaw || 0));
        g.fillRect(-b.w / 2, -b.d / 2, b.w, b.d);
        g.restore();
      }
    for (let r of roads[i]) {
      g.strokeStyle = r.main ? '#ffc35d' : '#d6d2c3';
      g.lineWidth = r.main ? 16 : 9;
      g.beginPath();
      for (let a of r.p) g.lineTo(...a);
      g.stroke();
    }
    g.font = (this.big ? 42 : 12) + 'px Segoe UI';
    for (let a of sites[i]) {
      g.fillStyle = '#ffc35d';
      g.fillRect(a.x - 5, a.z - 5, 10, 10);
      g.fillStyle = 'white';
      g.fillText(
        a.id === 'GardenArena' ? 'MSG · 麦迪逊广场花园' : a.id === 'Sphere' ? 'Sphere · 拉斯维加斯球幕' : a.id,
        a.x + 7,
        a.z,
      );
    }
    g.fillStyle = '#55f4e7';
    g.fillText('◆ 地下入口', e.x, e.z);
    for (let a of p.cars)
      if (a.i === i && a !== car) {
        g.fillStyle = '#f9d768';
        g.fillRect(a.x - 4 / S, a.z - 4 / S, 8 / S, 8 / S);
      }
    g.fillStyle = '#55f4e7';
    g.translate(x, z);
    g.rotate(rotY(i) - p.yaw - (car ? 0 : p.turn));
    g.scale(1 / S, 1 / S);
    g.beginPath();
    g.moveTo(0, 24);
    g.lineTo(-16, -18);
    g.lineTo(0, -10);
    g.lineTo(16, -18);
    g.closePath();
    g.fill();
    g.strokeStyle = 'black';
    g.lineWidth = 2;
    g.stroke();
  }
}
