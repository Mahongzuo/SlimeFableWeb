import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { coralGeometry, plantGeometry, limestone, reefMaterial } from '../../src/home/reef-art';
const names = [
  '鹿角珊瑚',
  '层盘珊瑚',
  '玫瑰海扇',
  '管海绵',
  '长叶海草',
  '金褐海带',
  '浅滩草甸',
  '赤羽藻',
  '石灰岩',
];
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
const all = Array.from({ length: 9 }, (_, i) => {
  const g = i === 8 ? limestone() : i < 4 ? coralGeometry(i) : plantGeometry(i - 4);
  const m = reefMaterial(i === 8 ? 'stone' : i < 4 ? 'coral' : 'leaf', time);
  const obj = new T.InstancedMesh(g, m, 1);
  obj.setMatrixAt(0, new T.Matrix4());
  scene.add(obj);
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
  all.forEach((o, i) => (o.visible = i === n));
  document.querySelectorAll('nav button').forEach((o, i) => o.setAttribute('aria-pressed', String(i === n)));
  const box = all[n].geometry.boundingBox!;
  const center = box.getCenter(control.target),
    s = box.getSize(new T.Vector3());
  cam.position
    .copy(center)
    .addScaledVector(
      new T.Vector3(n === 2 ? 0.26 : 0.64, 0.3, 1).normalize(),
      Math.max(s.y, s.x, s.z) * 2.19,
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
let visible = true;
new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(stage);
renderer.setAnimationLoop((t) => {
  if (!visible) return;
  time.value = t * 0.001;
  renderer.render(scene, cam);
});
