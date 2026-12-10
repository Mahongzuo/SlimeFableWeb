// One-shot sounds on the timeline: delegates map-specific cues and wildlife to @map/audio.js.
import { rng, clamp, smooth } from '../lib/math.js';
import { toWorld } from './listener.js';
import { flightCues, landmarks, WILD, periodicCues } from '@map/audio.js';

export { flightCues, landmarks, periodicCues };

const rel = (right, up, fwd) => ({ rel: [right, up, fwd] });

export const wildCall = (w, R) => ({
  call: R.pick(WILD[w]), wedge: w,
  place: rel(R.range(-45, 45), R.range(-5, 14), R.range(8, 75)),
  gain: R.range(0.1, 0.24), ref: 32, v: R.int(0, 5), rate: R.range(0.94, 1.06), send: 0.16,
});

export function wildlife(duration, seed = 4711, pace = 1) {
  const out = [];
  for (let w = 0; w < 8; w++) {
    const R = rng(seed + w * 101);
    for (let t = R.range(0.2, 2.5); t < duration; t += R.range(1.3, 4.2) * pace) out.push({ t, ...wildCall(w, R) });
  }
  return out;
}

export function placeEvent(ev, L, h) {
  if (!ev.place) return { g: ev.gain, pan: 0, cut: 19000 };
  let px, py, pz;
  const place = typeof ev.place === 'function' ? ev.place(ev.t) : ev.place;
  if (place.rel) {
    const [r, u, f] = place.rel;
    px = L.pos[0] + L.right[0] * r + L.up[0] * u + L.fwd[0] * f;
    py = L.pos[1] + L.right[1] * r + L.up[1] * u + L.fwd[1] * f;
    pz = L.pos[2] + L.right[2] * r + L.up[2] * u + L.fwd[2] * f;
  } else {
    const tmp = [0, 0, 0];
    toWorld(place.w, place.p[0], place.p[1], place.p[2], L.off, tmp);
    [px, py, pz] = tmp;
  }
  const ref = ev.ref ?? 30;
  L.hear(px, py, pz, ref, h, ev.far ?? ref * 20);
  let g = Math.max(h.g, ev.floor ?? 0);
  if (ev.wedge !== undefined) g *= smooth(0.12, 0.6, L.weights[ev.wedge]) * smooth(0.2, 0.75, L.alt) * (1 - L.below) * (1 - L.core);
  g *= ev.gain;
  if (g < 0.006) return null;
  return { g, pan: h.pan, cut: h.cut < 1200 && ev.floor ? 3500 : h.cut };
}

export function crossings(states, heights, fps = 30) {
  const out = [];
  let last = -10;
  for (let f = 1; f < states.length; f++) {
    if (states[f] === states[f - 1]) continue;
    const t = f / fps;
    const high = clamp(1 - (heights[f] - 140) / 900, 0.22, 1);
    const near = t - last;
    if (near < 0.13) continue;
    const gain = high * (near < 0.45 ? 0.55 : 1);
    out.push({ t, frame: f, gain, from: states[f - 1], to: states[f] });
    last = t;
  }
  return out;
}
