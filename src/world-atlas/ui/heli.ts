import { tr as l } from '../core/catalog';
import { button, el } from './book';
import './heli.css';

export class FlightPanel {
  readonly node: HTMLElement;
  private speed: HTMLElement;
  private height: HTMLElement;
  private heading: HTMLElement;
  private mode: HTMLElement;
  private land: HTMLButtonElement;
  private marks: HTMLElement;
  private keys = new Set<string>();
  private touch = new Map<number, string>();
  stick = [0, 0];
  constructor(h: HTMLElement, land: () => void, view: () => void) {
    const p = (this.node = el(h, 'div', '', 'heli'));
    p.dataset.i18nSkip = '';
    const dash = el(p, 'div', '', 'heli-dash');
    const dial = (title: string, unit: string) => {
      const cell = el(dash, 'div', '', 'heli-dial');
      el(cell, 'span', title);
      const value = el(cell, 'b', '0');
      el(cell, 'em', unit);
      return value;
    };
    this.speed = dial(l('航速', 'Speed'), 'km/h');
    const course = el(dash, 'div', '', 'heli-course');
    this.heading = el(course, 'b');
    const tape = el(course, 'div', '', 'heli-tape');
    this.marks = el(tape, 'div');
    for (let i = -6; i <= 6; i++) el(this.marks, 'span');
    this.height = dial(l('离地', 'Height'), 'm');
    this.mode = el(p, 'div', '', 'heli-mode');
    const row = el(p, 'div', '', 'heli-tools');
    button(row, l('V  视角', 'V  View'), view);
    this.land = button(row, l('9  降落', '9  Land'), land);
    el(
      p,
      'div',
      l(
        'W S  前后　 A D  转向　 Q E  侧移　 空格 / C  升降　 Shift  加速',
        'W S  Move　 A D  Turn　 Q E  Strafe　 Space / C  Altitude　 Shift  Boost',
      ),
      'heli-hint',
    );
    const joystick = el(p, 'div', '', 'heli-stick'),
      knob = el(joystick, 'i');
    joystick.setAttribute('aria-label', l('前后与转向', 'Move and turn'));
    const drive = (e: PointerEvent) => {
      const r = joystick.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / 36,
        z = (r.top + r.height / 2 - e.clientY) / 36;
      const d = Math.max(1, Math.hypot(x, z));
      this.stick = [x / d, z / d];
      knob.style.transform = 'translate(' + (x / d) * 31 + 'px,' + (-z / d) * 31 + 'px)';
    };
    joystick.onpointerdown = (e) => {
      e.preventDefault();
      joystick.setPointerCapture(e.pointerId);
      drive(e);
    };
    joystick.onpointermove = (e) => {
      if (joystick.hasPointerCapture(e.pointerId)) drive(e);
    };
    joystick.onlostpointercapture = () => {
      this.stick = [0, 0];
      knob.style.transform = '';
    };
    const pad = el(p, 'div', '', 'heli-pad');
    for (const [code, title] of [
      ['ShiftLeft', l('加速', 'Boost')],
      ['Space', l('上升', 'Up')],
      ['KeyC', l('下降', 'Down')],
    ]) {
      const b = button(pad, title, () => {});
      b.onpointerdown = (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.touch.set(e.pointerId, code);
      };
      b.onlostpointercapture = (e) => this.touch.delete(e.pointerId);
    }
  }
  reset() {
    this.keys.clear();
    this.touch.clear();
    this.stick = [0, 0];
    this.node.querySelector<HTMLElement>('.heli-stick i')!.style.transform = '';
  }
  key(code: string, on: boolean) {
    if (on) this.keys.add(code);
    else this.keys.delete(code);
  }
  pressed(code: string) {
    if (this.keys.has(code)) return 1;
    for (const k of this.touch.values()) if (k === code) return 1;
    return 0;
  }
  show(title: string, flying: boolean, speed: number, height: number | null, yaw: number) {
    this.land.disabled = !flying;
    this.node.classList.toggle('heli-ready', flying);
    this.mode.textContent = title;
    this.speed.textContent = String(Math.round(3.6 * speed));
    this.height.textContent = height === null ? '—' : String(Math.max(0, Math.round(height)));
    const angle = ((((-yaw * 180) / Math.PI) % 360) + 360) % 360,
      tick = Math.round(angle / 15);
    this.heading.textContent = String(Math.round(angle) % 360).padStart(3, '0') + '°';
    this.marks.style.transform = 'translateX(' + (tick - angle / 15) * 30 + 'px)';
    const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    for (let i = 0; i < 13; i++) {
      const j = (tick + i + 18) % 24;
      const label = j % 3 === 0 ? labels[j / 3] : '';
      const mark = this.marks.children[i];
      if (mark.textContent !== label) mark.textContent = label;
    }
  }
}
