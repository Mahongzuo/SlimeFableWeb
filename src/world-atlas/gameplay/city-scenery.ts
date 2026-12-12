import type { Vec, Box } from '../../slime/types';
import type { DistrictHome } from './home';
import { tr } from '../core/catalog';

// The new street furniture lives in wedge-local coordinates alongside the source landmarks.
export class CityScenery {
  root: any;
  boat: any;
  lantern: any;
  window: any;
  leaves: any[] = [];
  boxes: Box[] = [];
  private materials = new Map<string, any>();
  private resources = new Set<any>();
  private signs: { board: any; texture: any; zh: string; en: string; last: string }[] = [];
  constructor(private home: DistrictHome) {
    this.root = new home.a.ctx.THREE.Group();
    home.scene.add(this.root);
  }
  mesh(geometry: any, color: string, parent = this.root) {
    const T = this.home.a.ctx.THREE;
    let material = this.materials.get(color);
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: 0.72 });
      this.materials.set(color, material);
    }
    const mesh = new T.Mesh(geometry, material);
    parent.add(mesh);
    this.resources.add(geometry);
    return mesh;
  }
  box(name: string, p: Vec, size: Vec, color: string, solid = true, parent = this.root) {
    const T = this.home.a.ctx.THREE;
    const mesh = this.mesh(new T.BoxGeometry(...size), color, parent);
    mesh.position.set(...p);
    if (solid)
      this.boxes.push({
        name,
        min: p.map((x, i) => x - size[i] / 2) as Vec,
        max: p.map((x, i) => x + size[i] / 2) as Vec,
        camera: true,
      });
    return mesh;
  }
  sign(p: Vec, zh: string, en: string, width = 3.8) {
    const T = this.home.a.ctx.THREE;
    const centerY = 2.6, height = width * .2474, postWidth = .15;
    // Socket the post just inside the underside. Even its diagonal fits between
    // the printed faces when the board swivels about the vertical post.
    const postHeight = centerY - height / 2 + .02;
    const post = this.box('signpost', [p[0], p[1] + postHeight / 2, p[2]], [postWidth, postHeight, postWidth], '#674631');
    post.name = 'signpost';
    const texture = new T.CanvasTexture(document.createElement('canvas'));
    texture.colorSpace = T.SRGBColorSpace;
    const face = new T.MeshBasicMaterial({ map: texture });
    const geometry = new T.BoxGeometry(width, height, .26);
    // BoxGeometry orders the four edges first, then the two legible faces.
    geometry.clearGroups();
    geometry.addGroup(0, 24, 0);
    geometry.addGroup(24, 12, 1);
    const board = this.mesh(geometry, '#674631');
    board.name = 'signboard';
    board.material = [board.material, face];
    board.position.set(p[0], p[1] + centerY, p[2]);
    this.resources.add(texture);
    this.resources.add(face);
    this.signs.push({ board, texture, zh, en, last: '' });
    this.labels();
  }
  faceSigns(cameraX: number, cameraZ: number) {
    for (const { board } of this.signs) {
      const dx = cameraX - board.position.x, dz = cameraZ - board.position.z;
      if (dx * dx + dz * dz > .000001) board.rotation.y = Math.atan2(dx, dz);
    }
  }
  labels() {
    for (const sign of this.signs) {
      const value = tr(sign.zh, sign.en);
      if (value === sign.last) continue;
      sign.last = value;
      const texture = sign.texture, c = texture.image;
      c.width = 512;
      c.height = 128;
      const g = c.getContext('2d');
      const gradient = g.createLinearGradient(0, 0, 0, 128);
      gradient.addColorStop(0, this.home.t.r.i === 6 ? '#813b27' : '#345b49');
      gradient.addColorStop(1, this.home.t.r.i === 6 ? '#47291e' : '#203d35');
      g.fillStyle = gradient;
      g.fillRect(0, 0, 512, 128);
      g.strokeStyle = '#d6aa69';
      g.lineWidth = 4;
      g.strokeRect(6, 6, 500, 116);
      g.lineWidth = 1.5;
      g.strokeRect(13, 13, 486, 102);
      g.fillStyle = '#fff0c9';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 46px system-ui';
      g.fillText(value, 256, 64, 472);
      texture.needsUpdate = true;
    }
  }
  makeBoat() {
    const T = this.home.a.ctx.THREE;
    const boat = (this.boat = new T.Group());
    this.root.add(boat);
    const hull = new T.Shape();
    hull.moveTo(-1.8, 0);
    hull.quadraticCurveTo(-0.6, -0.9, 1.1, -0.63);
    hull.quadraticCurveTo(1.85, -0.4, 2.05, 0);
    hull.quadraticCurveTo(1.45, 0.75, 0, 0.73);
    hull.quadraticCurveTo(-1.38, 0.65, -1.8, 0);
    const wood = this.mesh(
      new T.ExtrudeGeometry(hull, {
        depth: 0.27,
        bevelEnabled: true,
        bevelSize: 0.1,
        bevelThickness: 0.09,
        bevelSegments: 1,
      }),
      '#783e25',
      boat,
    );
    wood.rotation.x = -Math.PI / 2;
    const rimPoints = [
      [-1.79, 0],
      [-1.15, -0.46],
      [-0.3, -0.66],
      [0.55, -0.69],
      [1.22, -0.54],
      [1.75, -0.28],
      [2.04, 0],
      [1.55, 0.41],
      [0.85, 0.62],
      [0, 0.73],
      [-0.9, 0.52],
      [-1.79, 0],
    ];
    for (let i = 1; i < rimPoints.length; i++) {
      const [x, z] = rimPoints[i - 1],
        [u, v] = rimPoints[i];
      const rail = this.box(
        'gunwale',
        [(x + u) / 2, 0.37, (z + v) / 2],
        [Math.hypot(u - x, v - z), 0.095, 0.085],
        '#dba367',
        false,
        boat,
      );
      rail.rotation.y = -Math.atan2(v - z, u - x);
    }
    for (const dz of [-0.36, -0.12, 0.12, 0.36])
      this.box('floor slat', [0.05, 0.327, dz], [2.52, 0.03, 0.15], '#b68359', false, boat);
    const oar = this.box('bamboo oar', [-0.55, 0.54, -0.43], [2.1, 0.055, 0.065], '#e4bb78', false, boat);
    oar.rotation.y = 0.35;
    this.box('paddle blade', [-1.61, 0.49, -0.04], [0.58, 0.07, 0.2], '#ce9456', false, boat).rotation.y =
      0.35;
    for (const x of [-0.85, 0, 0.85]) {
      this.box('seat', [x, 0.37, 0], [0.23, 0.09, 1.12], '#cd9151', false, boat);
      const basket = this.mesh(new T.CylinderGeometry(0.4, 0.28, 0.36, 12), '#ad7544', boat);
      basket.position.set(x + 0.21, 0.58, 0);
      for (const h of [0.49, 0.59, 0.72]) {
        const ring = this.mesh(new T.TorusGeometry(0.31 + (h - 0.49) * 0.3, 0.021, 4, 14), '#e5bb7c', boat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(x + 0.21, h, 0);
      }
      for (let j = 0; j < 5; j++) {
        const nut = this.mesh(new T.OctahedronGeometry(0.12), '#502d36', boat);
        nut.position.set(x + 0.21 + Math.cos(j * 2.4) * 0.19, 0.79, Math.sin(j * 2.4) * 0.18);
        nut.scale.set(1.25, 0.7, 1);
      }
    }
  }
  marker(p: Vec) {
    const T = this.home.a.ctx.THREE;
    const leaf = this.mesh(new T.CylinderGeometry(0.68, 0.58, 0.08, 9), '#408b67');
    leaf.position.set(...p);
    this.leaves.push(leaf);
    const bloom = this.mesh(new T.OctahedronGeometry(0.26), '#e7a39f', leaf);
    bloom.position.y = 0.23;
  }
  stall(start:Vec) {
    const [x,y,z]=start;
    this.box('lamp stall',[x-2.25,y+.38,z-.7],[1.05,.76,1.7],'#76452e');
    this.box('countertop',[x-2.25,y+.82,z-.7],[1.19,.12,1.84],'#ba8b5b');
    for(const side of [-1,1])this.box('stall post',[x-2.68,y+1.48,z-.7+side*.76],[.10,1.32,.10],'#975736');
    this.box('stall canopy',[x-2.18,y+2.18,z-.7],[1.24,.12,1.87],'#a4553d');
    for(const v of [-.56,0,.56])this.box('fabric valance',[x-1.59,y+2.02,z-.7+v],[.06,.20,.42],'#ddb06c',false);
  }
  furnishShop(y: number, z: number) {
    const T = this.home.a.ctx.THREE;
    this.box('lamp bracket',[1546.19,y+5.68,z-1.17],[.89,.10,.12],'#835135',false);
    for(const h of [.45,1.42,2.45])this.box('climbing batten',[1538.96,y+h,z],[.07,.09,3.54],'#76472f',false);
    // Carved window, lacquered timber joints and tiles face the stairway.
    for (const end of [-1, 1]) {
      this.box('shop post', [1546.65, y + 4.74, z + end * 1.73], [0.23, 2.85, 0.24], '#9b4931');
      this.box('window frame', [1546.67, y + 4.7, z + end * 0.95], [0.15, 1.42, 0.14], '#633b2a', false);
      for (const x of [1541.4, 1543.8, 1546.4]) {
        this.box('balcony post', [x, y + 3.81, z + end * 1.84], [0.14, 1, 0.14], '#915735');
        const foot = this.home.t.height(x,z+end*1.54) - .15;
        const beamTop = y+2.9;
        if(foot<beamTop)this.box('pier', [x,(foot+beamTop)/2,z+end*1.54], [.27,beamTop-foot,.27], '#815238');
      }
      this.box('balcony rail', [1543.87, y + 4.31, z + end * 1.84], [5.25, 0.14, 0.18], '#a05032');
      this.box('balcony rail', [1543.88, y + 3.81, z + end * 1.84], [5.14, 0.11, 0.1], '#a97548', false);
      for (const x of [1526.4, 1533.5, 1538.5]) {
        const h = Math.max(1, y - this.home.t.height(x, z + end * 1.62));
        this.box('stilt', [x, y - h / 2 - 0.22, z + end * 1.62], [0.26, h, 0.26], '#78533a', false);
      }
    }
    for (const h of [4.06, 5.34])
      this.box('window sill', [1546.62, y + h, z], [0.25, 0.13, 2.03], '#ad744b', false);
    for (let k = -2; k <= 2; k++)
      this.box('window lattice', [1546.67, y + 4.7, z + k * 0.3], [0.055, 1.14, 0.05], '#77462d', false);
    for (const h of [4.43, 4.99])
      this.box('window lattice', [1546.63, y + h, z], [0.045, 0.05, 1.82], '#77462d', false);
    for (let k = -8; k <= 8; k++) {
      const tile = this.mesh(new T.CylinderGeometry(0.12, 0.125, 1.63, 8), '#536463');
      tile.rotation.z = Math.PI * 0.47;
      tile.position.set(1546.35, y + 6.38, z + k * 0.245);
    }
    for (let k = 0; k < 9; k++)
      this.box('roller slat', [1530.78, y + 0.5 + k * 0.18, z], [0.035, 0.04, 3.48], '#ba8b59', false);
    this.box('roller bar', [1530.75, y + 0.4, z], [0.1, 0.075, 3.6], '#cfaa70', false);
    for (let i = 0; i < 2; i++) {
      const jar = this.mesh(new T.SphereGeometry(0.27, 10, 7), i ? '#506760' : '#8b583e');
      jar.scale.set(1, 1.17, 1);
      jar.position.set(1545.94, y + 3.53, z + 0.95 + i * 0.52);
      const lip = this.mesh(new T.TorusGeometry(0.14, 0.026, 5, 12), '#c09e6d');
      lip.rotation.x = Math.PI / 2;
      lip.position.set(jar.position.x, y + 3.8, jar.position.z);
    }
  }
  lamp() {
    const T = this.home.a.ctx.THREE,
      group = (this.lantern = new T.Group());
    this.root.add(group);
    const shade = this.mesh(new T.SphereGeometry(0.34, 10, 8), '#ff9938', group);
    shade.scale.y = 1.24;
    shade.material.emissive.setHex(0xce5518);
    for (let k = 0; k < 8; k++) {
      const angle = (k * Math.PI) / 4;
      const rib = this.mesh(new T.TorusGeometry(0.343, 0.011, 4, 18), '#a24b26', group);
      rib.rotation.y = angle;
      rib.scale.y = 1.24;
    }
    const handle = this.mesh(new T.TorusGeometry(0.13, 0.016, 5, 14), '#b78851', group);
    handle.position.y = 0.49;
    for (const y of [-0.38, 0.38])
      this.box('lamp rim', [0, y, 0], [0.36, 0.07, 0.36], '#814225', false, group);
    this.box('tassel', [0, -0.54, 0], [0.065, 0.27, 0.065], '#ad3a29', false, group);
  }
  dispose() {
    this.root.removeFromParent();
    for (const r of this.resources) r.dispose();
    for (const m of this.materials.values()) m.dispose();
  }
}
