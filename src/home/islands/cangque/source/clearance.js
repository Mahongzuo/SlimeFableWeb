// Spatial index of solids emitted by architecture and bridges. Profiles can
// have both a floor and a ceiling, leaving arches, galleries and eaves open.
const solidCells = new Map(),
  solidKey = (x, z) => floor(x / 24) * 8192 + floor(z / 24);
function addStructure(x, y, z, yaw, scale, shapes, present) {
  const c = cos(yaw),
    s = sin(yaw);
  const obj = { x, y, z, c, s, scale, shapes, present };
  const hx = max(...shapes.map((v) => (abs(v.x) + v.hx) * scale)),
    hz = max(...shapes.map((v) => (abs(v.z) + v.hz) * scale));
  const rx = abs(c) * hx + abs(s) * hz + 0.3,
    rz = abs(s) * hx + abs(c) * hz + 0.3;
  for (let i = floor((x - rx) / 24); i <= floor((x + rx) / 24); i++)
    for (let j = floor((z - rz) / 24); j <= floor((z + rz) / 24); j++) {
      const key = i * 8192 + j;
      if (!solidCells.has(key)) solidCells.set(key, []);
      solidCells.get(key).push(obj);
    }
}
function clearanceAt(x, z, y0) {
  const list = solidCells.get(solidKey(x, z));
  if (!list) return;
  for (const b of list) {
    if (b.present && !b.present()) continue;
    const dx = x - b.x,
      dz = z - b.z,
      lx = (dx * b.c - dz * b.s) / b.scale,
      lz = (dx * b.s + dz * b.c) / b.scale;
    for (const s of b.shapes) {
      const u = lx - s.x,
        v = lz - s.z;
      if (abs(u) > s.hx + 0.08 || abs(v) > s.hz + 0.08) continue;
      if (s.halfWidthAt && abs(u)>s.halfWidthAt(v)+.08) continue;
      if (s.disc && hypot(u,v)>s.disc+.08) continue;
      if (s.hex && (abs(v) > s.hex * 0.8661 || abs(u) + abs(v) / 1.73205 > s.hex)) continue;
      let lo = s.bottom,
        hi = s.top;
      if (s.roof) {
        hi = s.roof(u, v);
        lo = hi - s.lip;
      }
      if (s.cap) hi = s.cap(u, v);
      if (s.section) {
        const along = clamp(u + s.hx, 0, s.hx * 2);
        lo = s.section(along);
        hi = s.deck(along);
      }
      const bottom = b.y + lo * b.scale,
        top = b.y + hi * b.scale;
      if (y0 < bottom - 0.18) COL[1] = min(COL[1], bottom - 0.18);
      else if (top + CLEAR > COL[0]) {
        COL[0] = top + CLEAR;
        COL[2] = 0;
      }
    }
  }
}
