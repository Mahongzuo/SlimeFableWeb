import {fitFont, round, SERIF, tagTexture} from '../home/paper';
import {tx, type Copy} from '../i18n/locale';

type Brush = CanvasRenderingContext2D;
function disc(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** Keep the physical aspect ratio, including when the copy switches languages. */
export function paintedSign(T: any, title: Copy | string, aspect: number, style: 'jade'|'berry'|'road', sub = '') {
  return tagTexture(T, (c, w, h) => {
    const road = style === 'road';
    const ink = road ? '#193e3a' : '#fff1bf';
    const gold = road ? '#a56836' : '#efbc65';
    const base = c.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, road ? '#ffefc8' : style === 'jade' ? '#205658' : '#a93726');
    base.addColorStop(1, road ? '#ebcb90' : style === 'jade' ? '#10383c' : '#651e19');
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    c.strokeStyle = road ? '#563925' : '#47291e'; c.lineWidth = 28; c.strokeRect(0, 0, w, h);
    for (const inset of [16, 26]) {
      c.strokeStyle = gold; c.lineWidth = inset === 16 ? 5 : 2;
      round(c, inset, inset, w - 2 * inset, h - 2 * inset, 22); c.stroke();
    }
    for (const side of [-1, 1]) {
      c.save(); c.translate(side < 0 ? 55 : w - 55, h / 2); c.scale(side, 1);
      if (road) {
        for (const y of [48, h-48]) {
          disc(c, 0, y-h/2, 9, '#643725'); disc(c, 1, y-h/2-2, 5, '#d9a155');
        }
      } else {
        // Gilded plum blossom and curled leaf.
        c.strokeStyle = gold; c.lineWidth = 4; c.beginPath(); c.moveTo(-36, -52);
        c.bezierCurveTo(36, -65, 21, 55, -38, 52); c.stroke();
        for (let i=0;i<5;i++) {
          c.rotate(Math.PI*.4); disc(c, 0, 17, 10, gold);
        }
        disc(c, 0, 0, 6, ink);
      }
      c.restore();
    }
    function line(text: string, y: number, size: number) {
      const family = /[\u3400-\u9fff]/.test(text) ? '"STKaiti","KaiTi","Kaiti SC",'+SERIF : 'Georgia,serif';
      fitFont(c, text, size, 700, family, w - (road ? 134 : 214));
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = ink;
      const m = c.measureText(text);
      c.fillText(text, w/2, y + (m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
    }
    line(tx(title), h*(sub ? .38 : .5), h*(road ? sub ? .35 : .42 : .62));
    if (sub) line(tx(sub), h*.71, h*.18);
  }, 1024, Math.round(1024 / aspect));
}

/** Hand-painted butterfly on bowed paper. Left and right wings share a folded spine. */
export function paperKite(T: any, palette: string[]) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const [dark, bright, accent] = palette, cream = '#ffefae';
  c.translate(256, 225); c.lineJoin = 'round'; c.lineCap = 'round';
  for (const sign of [-1, 1]) {
    c.save(); c.scale(sign, 1);
    const paint = (draw: () => void, color: string, width = 0, outline = cream) => {
      c.beginPath(); draw(); c.closePath();
      c.fillStyle = color; c.fill();
      if (width) { c.strokeStyle = outline; c.lineWidth = width; c.stroke(); }
    };
    paint(()=>{c.moveTo(0,0); c.quadraticCurveTo(68,-151,235,-191); c.quadraticCurveTo(257,-61,146,22); c.bezierCurveTo(224,90,114,149,98,233); c.quadraticCurveTo(34,151,0,75);},dark,9);
    paint(()=>{c.moveTo(16,0); c.quadraticCurveTo(76,-119,218,-165); c.quadraticCurveTo(202,-47,110,-21);},bright,5);
    paint(()=>{c.moveTo(16,19); c.quadraticCurveTo(110,-45,147,66); c.quadraticCurveTo(77,157,16,19);},accent,5);
    paint(()=>{c.moveTo(22,9); c.quadraticCurveTo(126,-25,210,-136); c.quadraticCurveTo(171,-2,22,9);},cream);
    paint(()=>{c.moveTo(0,4); c.quadraticCurveTo(27,-119,72,-139); c.quadraticCurveTo(46,-109,12,10);},dark,4);
    for (const [x,y,r] of [[144,-86,39],[95,50,29]]) {
      disc(c,x,y,r,cream); disc(c,x,y,r*.75,dark); disc(c,x,y,r*.46,accent); disc(c,x-5,y-6,r*.16,cream);
    }
    for (let i=0;i<5;i++) disc(c, 177-i*19, 4-i*13, 5, cream);
    paint(()=>{c.moveTo(78,117); c.quadraticCurveTo(106,128,123,107); c.lineTo(96,177);},bright);
    c.restore();
  }
  for (let i=-1;i<=4;i++) disc(c,0,i*24,15-i,cream);
  disc(c,0,-26,14,dark);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy=4;
  const geo = new T.PlaneGeometry(1, .85, 12, 4), pos = geo.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setZ(i, .36 * pos.getX(i)**2);
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({map, side:T.DoubleSide, alphaTest:.45}));
  m.castShadow = true; m.name = 'butterfly-kite-fx';
  return m;
}
