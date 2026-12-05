import {tx} from '../i18n/locale';
import {Station} from '../meadow/stations';
import {openStation} from '../meadow/panel';
import {beijingDay} from '../life/clock';
import {ITEMS} from '../life/catalog';


import {deliver, requester, today} from '../life/requests';
import {SERIF, paperCard, tagTexture} from '../home/paper';
import {homeSurfaceMaterial} from '../home/architecture-surfaces';
import type {Box} from '../slime/types';
import type {PlayerHandle, ZoneContext} from './types';
import {signPostFoot} from './kit';
const dayKey = () => beijingDay();

/**
 * 凝露小厨 (shared animated kitchen) and the 委托板
 * (three requests a day, delivered for shells). Both stand at the park gate, right off the harbour plaza.
 */
export function plazaLife(z: ZoneContext, root: any, stove: [number, number], board: [number, number], boxes?: Box[]) {
  const {T, life} = z; let player: PlayerHandle | null = null;
  const addObb = (ox: number, oy: number, oz: number, yaw: number, name: string, lx: number, lz: number, w: number, d: number, y0: number, y1: number, camera = true) => {
    if (!boxes) return;
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const wx = ox + lx * c + lz * sn, wz = oz - lx * sn + lz * c;
    boxes.push({name, min: [wx - w / 2, oy + y0, wz - d / 2], max: [wx + w / 2, oy + y1, wz + d / 2], yaw, camera});
  };
  // ---- stove
  const sy = z.ground(stove[0], stove[1]), sYaw = Math.PI * .85;
  const s = new T.Group(); s.name = 'cook-stove'; s.position.set(stove[0], sy, stove[1]); s.rotation.y = sYaw; s.userData.skipHeightBake = true; root.add(s);
  addObb(stove[0],sy,stove[1],sYaw,'cook-stove',0,0,2.46,1,0,1.55);
  const kitchen=new Station('kitchen',life,'public');
  s.add(kitchen.group);
  z.interact({id:'cook-stove',position:[stove[0],sy,stove[1]],radius:2.8,prompt:()=>({title:'凝露小厨',sub:'选择食谱或自由配菜 · 可手动控火'}),act:()=>openStation(life,'public',()=>z.save())});
  const wood=homeSurfaceMaterial('timber',0x9c7950);
  // ---- request board
  const by = z.ground(board[0], board[1]), bYaw = -Math.PI * .8;
  const b = new T.Group(); b.name = 'request-board'; b.position.set(board[0], by, board[1]); b.rotation.y = bYaw; b.userData.skipHeightBake = true; root.add(b);
  addObb(board[0], by, board[1], bYaw, 'request-board-panel', 0, 0, 1.9, .17, .85, 2.05, true);
  addObb(board[0], by, board[1], bYaw, 'request-board-roof', 0, 0, 2.2, .50, 2.15, 2.26, true);
  for (const x of [-.997, .997]) {
    const px = board[0] + x * Math.cos(bYaw), pz = board[1] - x * Math.sin(bYaw);
    const foot = Math.min(0, signPostFoot(z.ground, px, pz, bYaw, .06, .06) - by);
    addObb(board[0], by, board[1], bYaw, x < 0 ? 'request-board-post-l' : 'request-board-post-r',
      x, 0, .12, .12, foot, 2.2, true);
    const p = new T.Mesh(new T.BoxGeometry(.12, 2.2 - foot, .12), wood);
    p.name='notice-support'; p.position.set(x, (2.2 + foot) / 2, 0); p.castShadow = true; b.add(p);
  }
  const panel = new T.Mesh(new T.BoxGeometry(1.9, 1.2, .17), homeSurfaceMaterial('timber', 0xb08a5e, {mapping: 'horizontal'})); panel.name='notice-panel'; panel.position.y = 1.45; panel.castShadow = panel.receiveShadow = true; b.add(panel);
  const roof = new T.Mesh(new T.BoxGeometry(2.2, .1, .5), homeSurfaceMaterial('clay', 0x5d6266)); roof.position.y = 2.2; b.add(roof);
  const boardTex = tagTexture(T, (g, w, h) => { g.fillStyle = '#f6e7c8'; g.fillRect(0, 0, w, 64); g.fillStyle = '#9d3b27'; g.textAlign = 'center'; g.font = `900 46px ${SERIF}`; g.fillText(tx('委 托 板'), w / 2, 48);
    [[40, 90, -.05], [190, 96, .04], [340, 88, -.02]].forEach(([x, y, r]) => { g.save(); g.translate(x + 60, y + 70); g.rotate(r); g.fillStyle = '#fbf6ea'; g.fillRect(-62, -70, 124, 140); g.fillStyle = '#c8553d'; g.beginPath(); g.arc(0, -62, 7, 0, 7); g.fill(); g.fillStyle = '#5b5249'; for (let k = 0; k < 5; k++) g.fillRect(-46, -38 + k * 20, 70 + (k * 23) % 22, 6); g.restore(); }); }, 512, 256);
  const face = new T.Mesh(new T.PlaneGeometry(1.8, .9), new T.MeshStandardMaterial({map: boardTex, alphaTest: .5, roughness: .92})); face.position.set(0, 1.45, .094); face.receiveShadow = true; b.add(face);
  z.interact({id: 'request-board', position: [board[0], z.ground(board[0], board[1]), board[1]], radius: 2.4,
    prompt: () => { const list = today(life, dayKey()), open = list.filter(q => !q.done); if (!open.length) return {title: '今天的委托都完成了', sub: '明天再来看看'};
      const ready = open.find(q => (life.bag[q.item] ?? 0) >= q.count), q = ready ?? open[0];
      return {title: ready ? `交付：${ITEMS[q.item].icon}${ITEMS[q.item].name}×${q.count} → ${q.reward} 🐚` : `委托 ${3 - open.length + 1}/3 · ${requester(q)}`, sub: ready ? `${requester(q)}的委托` : `想要 ${ITEMS[q.item].icon}${ITEMS[q.item].name}×${q.count} · 报酬 ${q.reward} 🐚（背包里有 ${life.bag[q.item] ?? 0}）`}; },
    act: () => { const day = dayKey(), open = today(life, day).filter(q => !q.done), q = open.find(x => (life.bag[x.item] ?? 0) >= x.count);
      if (!q) { player?.toast(open.map(x => `${ITEMS[x.item].icon}${ITEMS[x.item].name}×${x.count}`).join('　') || '今天的委托都完成了', 3600); return; }
      const r = deliver(life, day, q.id); if (r.ok) { z.save(); player?.mood('Happy', 1.4); player?.toast(`${requester(q)}：谢谢你！收到 ${r.reward} 🐚`, 3000); } }});
  return (t: number, dt: number, p: PlayerHandle) => {
    player=p;
  };
}
