import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSwimmer } from '../../src/home/pelagic';
const ids = [
  'sea-turtle',
  'moon-jelly',
  'abyss-jelly',
  'manta-ray',
  'reef-squid',
  'lantern-fish',
  'oarfish',
  'clownfish',
  'blue-tang',
] as const;
const names = [
  '悠游绿海龟',
  '荧光海月水母',
  '幽蓝巨水母',
  '云翼蝠鲼',
  '流光海鱿',
  '深海灯笼鱼',
  '银带深海鱼',
  '珊瑚小丑鱼',
  '碧波蓝倒吊',
];
let current = 0;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(35, 1, 0.01, 60),
  time = { value: 0 };
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
const stage = document.querySelector('#stage')!;
stage.appendChild(renderer.domElement);
const control = new OrbitControls(cam, renderer.domElement);
control.enablePan = false;
control.minDistance = 0.6;
control.maxDistance = 8;
cam.layers.enable(1);
const all = ids.map((id, i) => {
  const obj = createSwimmer(id, time);
  obj.group.traverse((o) => o.layers.set(0));
  scene.add(obj.group);
  const b = document.createElement('button');
  b.textContent = names[i];
  b.onclick = () => select(i);
  document.querySelector('nav')!.appendChild(b);
  return obj;
});
scene.add(new T.HemisphereLight(0xd9ffff, 0xb8b6e7, 1.55));
for (const [x, y, z, c, p] of [
  [-3, 4, 2, 0xfff0d5, 2.45],
  [1, 2, -2, 0x83ecff, 2.6],
]) {
  const light = new T.DirectionalLight(c, p);
  light.position.set(x, y, z);
  scene.add(light);
}
function select(n: number) {
  all.forEach((o, i) => (o.group.visible = i === n));
  document.querySelectorAll('nav button').forEach((o, i) => o.setAttribute('aria-pressed', String(i === n)));
  current = n;
  const box = new T.Box3().setFromObject(all[n].group, true);
  const center = box.getCenter(control.target),
    s = box.getSize(new T.Vector3());
  cam.position
    .copy(center)
    .addScaledVector(
      new T.Vector3(n < 4 ? 0.87 : 2.2, n === 0 ? 0.81 : n === 3 ? 1.14 : 0.29, 1).normalize(),
      Math.max(s.y, s.x, s.z) * (n === 3 ? 1.57 : n === 0 ? 1.71 : 2.19),
    );
  control.update();
}
function fit() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h);
  cam.aspect = w / h;
  cam.zoom = Math.min(1, cam.aspect);
  cam.updateProjectionMatrix();
}
const observer = new ResizeObserver(fit);
observer.observe(stage);
fit();
select(0);
const phase = document.querySelector<HTMLInputElement>('#phase')!;
const play = document.querySelector<HTMLButtonElement>('#play')!;
const elapsed = document.querySelector('#elapsed')!;
let running = true,
  last = 0;
function playback(on: boolean) {
  running = on;
  play.textContent = running ? '暂停' : '播放';
}
play.onclick = () => playback(!running);
phase.oninput = () => {
  playback(false);
  time.value = phase.valueAsNumber;
};
document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
  time.value = phase.valueAsNumber = 0;
  all[current].pose?.(0);
  select(current);
};
let visible = true;
new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(stage);
renderer.setAnimationLoop((t) => {
  if (!visible) return;
  if (running) time.value += Math.min(0.05, (t - last) * 0.001);
  last = t;
  if (running) phase.valueAsNumber = time.value % 8;
  elapsed.textContent = phase.valueAsNumber.toFixed(2) + ' s';
  all[current].pose?.(time.value);
  renderer.render(scene, cam);
});
