import { sites } from './plan.js';
import { local } from './roads.js';
// The live engine follows the same master mute as the spatial soundscape.
export function motor(d) {
  const s = window.sound,
    c = s?.ctx;
  if (!c) return;
  if (!s.engine) {
    const gain = c.createGain(),
      filter = c.createBiquadFilter(),
      osc = [];
    gain.gain.value = 0;
    filter.type = 'lowpass';
    filter.connect(gain);
    gain.connect(s.volume);
    for (let type of ['sawtooth', 'triangle']) {
      let o = c.createOscillator();
      o.type = type;
      o.connect(filter);
      o.start();
      osc.push(o);
    }
    s.engine = { gain, filter, osc };
  }
  // Short local phrases are keyed to world time and attenuated at the venue boundary.
  let venue = ['Times', 'Marina', 'Collins', 'Jazz', 'Bellagio', 'SantaMonica', 'Painted', 'Pike'][d.i];
  let p = sites[d.i].find((a) => a.id === venue),
    [x, z] = local(d.i, d.camera.position, d.t);
  let distance = Math.hypot(x - p.x, z - p.z, d.camera.position.y - p.y);
  let beat = Math.floor(d.t / [1.1, 1.35, 0.33, 0.31, 0.24, 0.46, 1.4, 1.72][d.i]);
  if (distance < 148 && s.beat !== beat) {
    s.beat = beat;
    let notes = [
      [43, null, 50, null],
      [39, null, 46, null],
      [57, 64, 69, 67, 64, null, 60, 62],
      [48, null, 63, 67, 70, 69, null, 63, 53, 65, 68, null, 72, 70, 68, 65],
      [40, 52, 55, 59, 64, 59, 55, 52],
      [60, 64, 67, null, 72, 67, 65, 62],
      [81, null, 76, null],
      [34, null, 39, null],
    ][d.i];
    let pitch = notes[beat % notes.length];
    if (pitch !== null) {
      let o = c.createOscillator(),
        g = c.createGain(),
        now = c.currentTime;
      o.type = d.i === 4 ? 'square' : d.i === 3 ? 'triangle' : 'sine';
      o.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
      let duration = d.i === 6 ? 1.8 : d.i === 4 ? 0.21 : 0.47;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime((1 - distance / 148) ** 2 * 0.047, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.00001, now + duration);
      o.connect(g);
      g.connect(s.volume);
      o.start(now);
      o.stop(now + duration);
    }
  }
  let { gain, filter, osc } = s.engine,
    t = c.currentTime,
    active = (d.mode === 'play' || d.mode === 'replay') && d.travel.car;
  let speed = Math.abs(d.travel.speed),
    rpm = 35 + speed * 1.2 + Math.min(10, speed % 12) * 4;
  gain.gain.setTargetAtTime(active ? 0.023 + Math.min(speed, 35) * 0.0009 : 0, t, 0.08);
  filter.frequency.setTargetAtTime(130 + speed * 12, t, 0.1);
  osc.forEach((o, k) => o.frequency.setTargetAtTime(rpm * (k ? 2.012 : 1), t, 0.11));
}
