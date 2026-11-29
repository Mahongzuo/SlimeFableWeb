const CLEAR=.9, CLEAR_W=.55;
const COL=new Float64Array(3);
let landY=null;
function surfaceAt(x,z,y0){
  COL[1]=1e9;
  const r=hypot(x,z),h=r<COURT.shore?1:landY(x,z);
  COL[0]=r<COURT.shore?COURT.water+CLEAR_W:h<0?CLEAR_W:h+CLEAR;
  COL[2]=1;
  clearanceAt(x,z,y0);
}
// move the camera from (px, py, pz) towards F[CX..CZ] (velocity F[VX..VZ]), correcting both in place. Natural ground
// lifts it; anything built higher than a stair step is a wall it slides along per axis. Long steps go in <= 2 m pieces.
function collide(px, py, pz) {
  if (!landY) return;
  const tx = F[CX], ty = F[CY], tz = F[CZ], n = min(16, ceil(hypot(tx - px, tz - pz) / 2));
  if (n < 2) { collide1(px, py, pz); return; }
  let cx = px, cy = py, cz = pz, dx = (tx - px) / n, dz = (tz - pz) / n; const dy = (ty - py) / n;
  for (let i = 0; i < n; i++) {
    F[CX] = cx + dx; F[CY] = cy + dy; F[CZ] = cz + dz; collide1(cx, cy, cz);
    if (F[CX] === cx) dx = 0; if (F[CZ] === cz) dz = 0; // an axis that hit a wall stays there
    cx = F[CX]; cy = F[CY]; cz = F[CZ];
  }
}
function collide1(px, py, pz) {
  let x = F[CX], y = F[CY], z = F[CZ];
  const lift = 0.5 + 1.5 * hypot(x - px, z - pz);
  surfaceAt(x, z, py);
  if (COL[2] < 0.5 && COL[0] - y > lift) {
    surfaceAt(x, pz, py);
    if (COL[2] > 0.5 || COL[0] - y <= lift) { z = pz; F[VZ] = 0; }
    else {
      surfaceAt(px, z, py);
      if (COL[2] > 0.5 || COL[0] - y <= lift) { x = px; F[VX] = 0; }
      else { x = px; z = pz; F[VX] = 0; F[VZ] = 0; surfaceAt(x, z, py); }
    }
  }
  if (y < COL[0]) { y = COL[0]; if (F[VY] < 0) F[VY] = 0; } else if (y > COL[1]) { y = COL[1]; if (F[VY] > 0) F[VY] = 0; }
  F[CX] = x; F[CY] = y; F[CZ] = z;
}
