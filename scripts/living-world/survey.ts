import * as T from 'three';
import { EcologyModels } from '../../src/home/ecology/models';
import { ecologyCatalog, ecologyKinds, ecologyZones } from '../../src/home/ecology/catalog';
import { createPersonModel } from '../../src/home/people/model';
import { baseLook } from '../../content/people/types';
import { animals } from '../../src/star/species';
import { specimen, disposePieces } from '../../src/star/specimen';
import { Kit, villager, bird, whale } from '../../src/whale-post/kit';
import { createBattleRig } from '../../src/themes/battle-rig';
const rows: any[] = [];
const pool = new EcologyModels();
for (const s of ecologyCatalog)
  rows.push({
    name: s.name,
    id: s.id,
    area: ecologyZones[s.zone],
    family: ecologyKinds[s.kind],
    src: s.model || 'ecology/fossils',
    async load() {
      let m = await pool.create(s, false, 0.1);
      return {
        root: m.root,
        step: (d, t) => m.update(d, t, true),
        release: () => {
          m.dispose();
          pool.trim();
        },
      };
    },
  });
for (const e of animals)
  rows.push({
    name: e.name,
    id: e.id,
    area: e.desc.split('的居民')[0],
    family: '星球生命',
    src: 'star/specimen',
    load() {
      let root = specimen(e);
      return {
        root,
        step: (d, t) => root.userData.animate(t, true, t > 1),
        release: () => disposePieces(root),
      };
    },
  });
const suits =
  'ruqun cross-robe scholar habit kasaya tunic dress jacket suit shawl field-shell sports-kit chef-coat qipao work-coat'.split(
    ' ',
  );
const names =
  '襦裙 交领袍 书生服 修道服 袈裟 长衫 洋装 短夹克 西服 披肩 户外服 运动装 厨师服 旗袍 工装'.split(' ');
for (const [i, dress] of suits.entries())
  rows.push({
    name: names[i],
    id: 'dress-' + dress,
    area: '共用人物',
    family: '人物',
    src: 'home/people/model',
    load() {
      const p = createPersonModel({
        id: 'look-' + i,
        look: {
          ...baseLook,
          dress,
          hair: 'bun twin-bun topknot waves flyaway braids parted tonsure shaved curls long bob'.split(' ')[
            i % 12
          ],
          age: ['young', 'mature', 'elder'][i % 3],
          cloth: [0x965248, 0x427578, 0x2a505f][i % 3],
          presentation: i % 2 ? 'masculine' : 'feminine',
        },
      } as any);
      return { root: p.group, step: (d, t) => p.pose(t > 1 ? 'walk' : 'idle', t), release: p.dispose };
    },
  });
for (const [i, id] of ['cangque', 'atlantis', 'four-harbors', 'paperbird', 'starwhale'].entries())
  rows.push({
    id,
    name: ['制鸢人', '守园人', '钟匠', '邮差纸鸟', '星鲸'][i],
    area: ['沧阙岛', '亚特兰蒂斯', '四津岛', '外海', '外海'][i],
    family: '鲸歌与失落的邮局',
    src: 'whale-post/kit',
    load() {
      const k = new Kit({ island: id } as any);
      if (i < 3) villager(k, ['#9c4945', '#367e81', '#596387'][i]);
      else if (i === 3) bird(k);
      else whale(k, 26);
      return { root: k.finish(), step: (d, t) => (k as any).animate?.(t), release: () => k.dispose() };
    },
  });
for (const [i, v] of ['light', 'heavy', 'captain', 'boarder', 'figurehead', undefined, undefined].entries())
  rows.push({
    id: 'rig-' + i,
    name: ['轻旗兵', '护旗手', '阵旗守将', '索具偶兵', '船首像守卫', '帆布偶兵', '旗甲兵'][i],
    area: '每日挑战',
    family: '战斗',
    src: 'themes/battle-rig',
    load() {
      const m = createBattleRig(i > 2 && i < 6, v as any);
      return { root: m.root, step: (d, t) => m.update(d, t > 1 ? 1 : 0), release: () => {} };
    },
  });
import { extra } from './more';
extra(rows);
import { courtyard } from './courtyard';
courtyard(rows);
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 1500),
  r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
cam.layers.enableAll();
const matte = new T.Color(0xdde7e2);
const key = new T.DirectionalLight(0xffedd7, 2.35),
  rim = new T.DirectionalLight(0xbce8ff, 1.25);
key.position.set(3, 6, 4);
rim.position.set(-4, 4, -4);
scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xffe0cd, 1.85));
scene.children.forEach((c) => c.layers.enableAll());
// The bind pose can be many wing lengths away from the actual animated animal.
// Measure the visible, deformed pose first, then fit to the rasterized silhouette.
// The second step includes instancing, morph targets and vertex shader offsets.
const probe = 256,
  pixels = new Uint8Array(probe * probe * 4);
const target = new T.WebGLRenderTarget(probe, probe, { samples: 4 });
const direction = new T.Vector3(),
  center = new T.Vector3(),
  bounds = new T.Box3();
function frame(root: T.Object3D, angle: number, lift: number, coverage: number) {
  root.updateMatrixWorld(true);
  bounds.makeEmpty();
  root.traverseVisible((o: any) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.isSkinnedMesh) {
      o.skeleton.update();
      o.computeBoundingBox();
    }
    if (o.isInstancedMesh) o.computeBoundingBox();
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bounds.union((o.boundingBox ?? o.geometry.boundingBox).clone().applyMatrix4(o.matrixWorld));
  });
  if (bounds.isEmpty()) throw Error('Empty pose');
  bounds.getCenter(center);
  const span = bounds.getSize(direction).length();
  if (!Number.isFinite(span) || span <= 0) throw Error('Invalid bounds');
  cam.position
    .set(Math.sin(angle), lift, Math.cos(angle))
    .normalize()
    .multiplyScalar(span * 2)
    .add(center);
  cam.lookAt(center);
  cam.far = span * 5;
  cam.near = span * 0.001;
  cam.zoom = 1.76 / span;
  cam.updateProjectionMatrix();
  scene.background = null;
  r.setRenderTarget(target);
  r.render(scene, cam);
  r.readRenderTargetPixels(target, 0, 0, probe, probe, pixels);
  r.setRenderTarget(null);
  let x0 = probe,
    y0 = probe,
    x1 = -1,
    y1 = -1;
  for (let i = 0; i < probe * probe; i++)
    if (pixels[4 * i + 3] > 8) {
      const x = i % probe,
        y = Math.floor(i / probe);
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x1 < 0) throw Error('Empty raster');
  const unit = 2 / (cam.zoom * probe);
  cam.translateX((x1 + x0 + 1 - probe) * unit * 0.5);
  cam.translateY((y1 + y0 + 1 - probe) * unit * 0.5);
  cam.zoom *= (coverage * probe) / Math.max(x1 - x0 + 1, y1 - y0 + 1);
  cam.updateProjectionMatrix();
  scene.background = matte;
  r.render(scene, cam);
  // Very thin antennae can still fall between probe samples. Retry if a final edge is occupied.
  const gl = r.getContext(),
    N = r.domElement.width;
  const edge = new Uint8Array(N * 4);
  const occupied = (x: number, y: number, w: number, h: number) => {
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, edge);
    for (let j = 0; j < edge.length; j += 4)
      if (Math.abs(edge[j] - 221) + Math.abs(edge[j + 1] - 231) + Math.abs(edge[j + 2] - 226) > 12)
        return true;
    return false;
  };
  for (let j = 0; j < 3; j++) {
    if (
      !occupied(0, 3, N, 1) &&
      !occupied(0, N - 4, N, 1) &&
      !occupied(3, 0, 1, N) &&
      !occupied(N - 4, 0, 1, N)
    )
      break;
    cam.zoom *= 0.87;
    cam.updateProjectionMatrix();
    r.render(scene, cam);
  }
}
async function render(i: number, animated = false) {
  const row = rows[i],
    m = await row.load(),
    size = animated ? 320 : 512;
  r.setSize(size, size);
  scene.add(m.root);
  const shots: string[] = [];
  try {
    m.step(0.02, 0.2);
    if (animated) {
      const sheet = document.createElement('canvas');
      sheet.width = sheet.height = 4 * size;
      const ctx = sheet.getContext('2d')!;
      for (let n = 0; n < 16; n++) {
        for (let j = 0; j < 2; j++) m.step(0.05, 1.1 + n * 0.1 + j * 0.05);
        const angle = i >= 322 && i < 442 ? (Math.PI * n) / 8 : 0.75 + 0.31 * Math.sin((n * Math.PI) / 8);
        frame(m.root, angle, 0.235, 0.786);
        ctx.drawImage(r.domElement, (n % 4) * size, Math.floor(n / 4) * size);
      }
      return sheet.toDataURL('image/webp', 0.93).split(',')[1];
    }
    for (const [n, angle] of [0, Math.PI * 0.5, Math.PI, 0.42, 0.78].entries()) {
      if (n === 4) for (let j = 0; j < 24; j++) m.step(0.05, 0.25 + j * 0.05);
      frame(
        m.root,
        angle,
        i === 59 && (n === 0 || n === 2) ? 0.68 : n === 3 ? 0.055 : n === 4 ? 0.275 : 0.12,
        n === 3 ? 0.887 : 0.792,
      );
      shots.push(r.domElement.toDataURL('image/webp', 0.944).split(',')[1]);
    }
    const info = { ...row, faces: r.info.render.triangles, calls: r.info.render.calls };
    delete info.load;
    return { info, shots };
  } finally {
    scene.remove(m.root);
    m.release();
  }
}
Object.assign(window, { rows, render, motion: (i: number) => render(i, true) });
