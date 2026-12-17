import {tx,L} from '../i18n/locale';
import {Station} from '../meadow/stations';
import {openStation} from '../meadow/panel';


import {SERIF, paperCard, tagTexture} from '../home/paper';
import {homeSurfaceMaterial} from '../home/architecture-surfaces';
import type {Box} from '../slime/types';
import type {PlayerHandle, ZoneContext} from './types';
import {signPostFoot} from './kit';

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
    prompt:()=>({title:tx(L('岛民委托','Resident requests')),sub:tx(L('F · 选单、查看材料或确认交付','F · Choose an order, check supplies or deliver'))}),
    act:()=>window.dispatchEvent(new Event('journey-requests'))});
  return (t: number, dt: number, p: PlayerHandle) => {
    player=p;
  };
}
