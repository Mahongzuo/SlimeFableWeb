import { inside, radius, id, name, type Region } from '../core/catalog';
import type { Terrain } from '../collision/terrain';

const cache = new WeakMap<Terrain, HTMLCanvasElement>();

function relief(t: Terrain) {
  let c = cache.get(t);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 360;
  const g = c.getContext('2d')!,
    R = radius(t.r.n),
    d = R / 360;
  g.clearRect(0, 0, 360, 360);
  const img = g.createImageData(360, 360);
  const data = img.data;
  for (let j = 0; j < 360; j++) {
    const x = (360 - j) * d;
    for (let i = 0; i < 360; i++) {
      const z = (i - 180) * d;
      if (!inside(t.r, x, z)) continue;
      const y = t.height(x, z);
      const water = t.water(x, z);
      const idx = (j * 360 + i) * 4;
      if ((water ?? -Infinity) > y) {
        const depth = Math.min(1, ((water ?? 0) - y) / 14);
        data[idx] = Math.round(92 - depth * 28);
        data[idx + 1] = Math.round(166 - depth * 32);
        data[idx + 2] = Math.round(184 - depth * 20);
        data[idx + 3] = 255;
      } else {
        const s = Math.max(-22, Math.min(22, (t.height(x + d, z + d) - y) * 1.9));
        // Soft watercolor hypsometric tint: sage lowlands -> warm ochre ridges -> pale peaks.
        const elev = Math.max(0, Math.min(1, y / 180));
        const r0 = 136 + elev * 68 + s * 1.35;
        const g0 = 166 + elev * 22 + s * 1.25;
        const b0 = 122 + elev * 18 + s * 1.05;
        data[idx] = Math.max(24, Math.min(248, Math.round(r0)));
        data[idx + 1] = Math.max(28, Math.min(244, Math.round(g0)));
        data[idx + 2] = Math.max(24, Math.min(234, Math.round(b0)));
        data[idx + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(244, 224, 178, 0.62)';
  for (const b of t.stage.world.colliders[t.r.i]) {
    g.fillRect(
      180 + (b.z - (b.hd || b.r)) / d,
      360 - (b.x + (b.hw || b.r)) / d,
      Math.max(1.2, (2 * (b.hd || b.r)) / d),
      Math.max(1.2, (2 * (b.hw || b.r)) / d),
    );
  }
  cache.set(t, c);
  return c;
}

export type ChartHit = { key: string; x: number; y: number; label: string; kind: 'main' | 'beacon' | 'poi' };
type GuestMarker={symbol?:string;key:string;x:number;z:number;label:string;known:boolean;goods?:boolean;ready?:boolean;work?:boolean;trail?:[number,number][]};

export function chart(
  c: HTMLCanvasElement,
  r: Region,
  t: Terrain | undefined,
  player: number[] | undefined,
  lit: string[],
  selected: string,
  mini = false,
  hovered = '',
  guests:readonly GuestMarker[]=[],
): ChartHit[] {
  const g = c.getContext('2d')!,
    w = c.width,
    R = radius(r.n),
    scale = mini ? w / 360 : (w * 0.84) / R;
  const ox = w / 2 - (mini && player ? player[2] * scale : 0),
    oy = mini && player ? w / 2 + player[0] * scale : w * 0.93;

  // Soft watercolor sea-and-cloud backdrop.
  const bg = g.createRadialGradient(w * 0.5, w * 0.36, w * 0.06, w * 0.5, w * 0.5, w * 0.78);
  bg.addColorStop(0, '#295765');
  bg.addColorStop(1, '#163541');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, w);

  // Subtle nautical rings & radial ribs for the full atlas chart.
  if (!mini) {
    g.save();
    g.strokeStyle = 'rgba(245, 232, 198, 0.13)';
    g.lineWidth = Math.max(1, w / 460);
    for (const frac of [0.25, 0.5, 0.75, 1]) {
      g.beginPath();
      g.arc(ox, oy, R * scale * frac, -Math.PI * 0.65, -Math.PI * 0.35);
      g.stroke();
    }
    for (const ang of [-Math.PI * 0.5625, -Math.PI * 0.5, -Math.PI * 0.4375]) {
      g.beginPath();
      g.moveTo(ox, oy);
      g.lineTo(ox + Math.cos(ang) * R * scale, oy + Math.sin(ang) * R * scale);
      g.stroke();
    }
    g.restore();
  }

  // Draw wedge landmass or cartographic parchment outline.
  g.save();
  g.beginPath();
  g.moveTo(ox, oy);
  g.arc(ox, oy, R * scale, -Math.PI * 0.625, -Math.PI * 0.375);
  g.closePath();
  if (t) {
    g.save();
    g.clip();
    g.fillStyle = '#4c7b77';
    g.fill();
    g.drawImage(relief(t), ox - R * 0.5 * scale, oy - R * scale, R * scale, R * scale);
    g.restore();
  } else {
    const land = g.createLinearGradient(ox, oy - R * scale, ox, oy);
    land.addColorStop(0, '#629086');
    land.addColorStop(0.6, '#507d79');
    land.addColorStop(1, '#3d6668');
    g.fillStyle = land;
    g.fill();
    if (!mini) {
      g.save();
      g.clip();
      g.strokeStyle = 'rgba(255, 246, 218, 0.12)';
      g.lineWidth = Math.max(1, w / 520);
      const step = w / 16;
      for (let gx = 0; gx < w; gx += step) {
        g.beginPath();
        g.moveTo(gx, 0);
        g.lineTo(gx, w);
        g.stroke();
      }
      for (let gy = 0; gy < w; gy += step) {
        g.beginPath();
        g.moveTo(0, gy);
        g.lineTo(w, gy);
        g.stroke();
      }
      g.restore();
    }
  }
  g.strokeStyle = mini ? 'rgba(246, 228, 178, 0.55)' : 'rgba(246, 224, 166, 0.72)';
  g.lineWidth = mini ? 1.5 : Math.max(1.8, w / 340);
  g.stroke();
  g.restore();

  // Homestead plots (orange markers).
  if (t) {
    for (const b of t.extra) {
      const bx = ox + (b.min[2] + b.max[2]) * 0.5 * scale;
      const by = oy - (b.min[0] + b.max[0]) * 0.5 * scale;
      const sz = mini ? 4.5 : Math.max(5.5, w / 115);
      g.fillStyle = '#e8833a';
      g.strokeStyle = '#fff6df';
      g.lineWidth = Math.max(1, w / 480);
      g.fillRect(bx - sz / 2, by - sz / 2, sz, sz);
      g.strokeRect(bx - sz / 2, by - sz / 2, sz, sz);
    }
  }

  // Points of interest & anchors.
  const hits: ChartHit[] = [];
  const labelBoxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const unit = w / 460;
  for (const p of [...r.points].reverse()) {
    const s = t?.sites.find((a) => a.p === p) ?? p,
      x = ox + s.z * scale,
      y = oy - s.x * scale,
      k = id(r, p),
      isSelected = k === selected,
      isHovered = k === hovered;
    hits.push({ key: p.key, x, y, label: name(p), kind: p.kind });
    g.save();
    g.translate(x, y);
    if (isSelected || isHovered) {
      g.beginPath();
      g.arc(0, 0, (isSelected ? 15 : 12.5) * unit, 0, Math.PI * 2);
      g.fillStyle = isSelected ? 'rgba(255, 224, 138, 0.24)' : 'rgba(255, 250, 232, 0.16)';
      g.fill();
      g.strokeStyle = isSelected ? '#ffe08a' : '#f7ecd0';
      g.lineWidth = (isSelected ? 2.2 : 1.5) * unit;
      g.stroke();
    }
    g.rotate(Math.PI / 4);
    const baseSize = p.kind === 'main' ? 8.5 : p.kind === 'poi' ? 3.2 : 5.8;
    const a = baseSize * (mini ? 0.85 : unit);
    g.fillStyle =
      p.kind === 'main'
        ? '#ffd36b'
        : p.kind === 'poi'
          ? '#fff9dc'
          : lit.includes(k)
            ? '#6bf2e2'
            : '#496173';
    g.strokeStyle = p.kind === 'main' ? '#fff9e6' : '#f5e8c8';
    g.lineWidth = (p.kind === 'poi' ? 1.2 : 1.8) * (mini ? 0.85 : unit);
    g.fillRect(-a, -a, 2 * a, 2 * a);
    g.strokeRect(-a, -a, 2 * a, 2 * a);
    g.restore();
  }

  // Non-overlapping labels for main gate, beacons, and selected/hovered point on full chart.
  if (!mini) {
    const ordered = [...hits].sort((a, b) => {
      const rank = (h: ChartHit) =>
        id(r, r.points.find((q) => q.key === h.key)!) === selected
          ? 0
          : id(r, r.points.find((q) => q.key === h.key)!) === hovered
            ? 1
            : h.kind === 'main'
              ? 2
              : h.kind === 'beacon'
                ? 3
                : 4;
      return rank(a) - rank(b);
    });
    const fontSize = Math.round(12 * unit);
    g.font = `600 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    g.textBaseline = 'middle';
    for (const h of ordered) {
      const p = r.points.find((q) => q.key === h.key)!;
      const k = id(r, p);
      if (h.kind === 'poi' && k !== selected && k !== hovered) continue;
      const label = h.label.length > 10 ? h.label.slice(0, 9) + '…' : h.label;
      const tw = g.measureText(label).width;
      const padX = 6 * unit;
      const boxW = tw + padX * 2;
      const boxH = fontSize + 6 * unit;
      const offsets: [number, number][] = [
        [13 * unit, 0],
        [-boxW - 13 * unit, 0],
        [-boxW / 2, -boxH / 2 - 14 * unit],
        [-boxW / 2, boxH / 2 + 14 * unit],
      ];
      let chosen: { x0: number; y0: number; x1: number; y1: number } | null = null;
      for (const [dx, dy] of offsets) {
        const x0 = Math.max(8 * unit, Math.min(w - boxW - 8 * unit, h.x + dx));
        const y0 = Math.max(8 * unit, Math.min(w - boxH - 8 * unit, h.y + dy - boxH / 2));
        const cand = { x0, y0, x1: x0 + boxW, y1: y0 + boxH };
        const overlaps = labelBoxes.some(
          (b) => !(cand.x1 + 3 < b.x0 || cand.x0 - 3 > b.x1 || cand.y1 + 2 < b.y0 || cand.y0 - 2 > b.y1),
        );
        if (!overlaps) {
          chosen = cand;
          break;
        }
      }
      if (!chosen && k !== selected && k !== hovered) continue;
      const box = chosen ?? {
        x0: Math.max(8 * unit, Math.min(w - boxW - 8 * unit, h.x - boxW / 2)),
        y0: Math.max(8 * unit, Math.min(w - boxH - 8 * unit, h.y - boxH - 12 * unit)),
        x1: 0,
        y1: 0,
      };
      box.x1 = box.x0 + boxW;
      box.y1 = box.y0 + boxH;
      labelBoxes.push(box);
      const isHi = k === selected || k === hovered;
      g.save();
      g.fillStyle = isHi ? 'rgba(248, 241, 225, 0.96)' : 'rgba(18, 46, 56, 0.84)';
      g.strokeStyle = isHi ? '#c88d2c' : 'rgba(244, 228, 184, 0.42)';
      g.lineWidth = Math.max(1, unit);
      g.beginPath();
      g.roundRect(box.x0, box.y0, boxW, boxH, 5 * unit);
      g.fill();
      g.stroke();
      g.fillStyle = isHi ? '#3a2e25' : '#fbf4e2';
      g.fillText(label, box.x0 + padX, box.y0 + boxH / 2 + 0.5);
      g.restore();
    }

    // Corner compass rose ("N").
    g.save();
    const cx = 28 * unit,
      cy = 28 * unit;
    g.fillStyle = 'rgba(248, 241, 225, 0.14)';
    g.strokeStyle = 'rgba(246, 228, 178, 0.62)';
    g.lineWidth = 1.4 * unit;
    g.beginPath();
    g.arc(cx, cy, 15 * unit, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffe294';
    g.font = `700 ${Math.round(12 * unit)}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', cx, cy + 0.5);
    g.restore();
  }

  // Player indicator.
  if (player) {
    const px = ox + player[2] * scale;
    const py = oy - player[0] * scale;
    const pr = mini ? 6.5 : 7.5 * unit;
    g.save();
    g.beginPath();
    g.arc(px, py, pr + 3, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 118, 86, 0.30)';
    g.fill();
    g.fillStyle = '#e75a3c';
    g.beginPath();
    g.arc(px, py, pr, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fffaf0';
    g.lineWidth = 2 * (mini ? 0.9 : unit);
    g.stroke();
    g.restore();
  }

  for(const m of guests)if(m.trail?.length){
    g.save();g.strokeStyle='#d9aa65';g.lineWidth=2*unit;g.setLineDash([4*unit,3*unit]);g.beginPath();
    m.trail.forEach(([x,z],i)=>{if(i)g.lineTo(ox+z*scale,oy-x*scale);else g.moveTo(ox+z*scale,oy-x*scale);});g.stroke();g.restore();
  }
  for(const guest of guests){
    const x=ox+guest.z*scale,y=oy-guest.x*scale;
    if(x<0||x>w||y<0||y>w)continue;
    const size=mini?7:9*unit;
    g.save();g.fillStyle='#354e50';g.strokeStyle=selected.endsWith('/'+guest.key)?'#ffe08a':'#e6c58c';
    g.lineWidth=mini?1.5:2*unit;g.beginPath();g.arc(x,y,size,0,2*Math.PI);g.fill();g.stroke();
    g.fillStyle='#fff6df';g.textAlign='center';g.textBaseline='middle';g.font='bold '+size*1.6+'px sans-serif';
    g.fillText(guest.symbol|| (guest.work?'⚒':guest.goods?(guest.ready?'◆':'◇'):guest.known?'✓':'?'),x,y);g.restore();
    hits.unshift({key:guest.key,x,y,label:guest.label,kind:'poi'});
  }
  return hits;
}
