// Architectural prototypes are modelled in metres in a local x/z frame.
// The same solids are registered for camera clearance when the prototype is placed.
function hallModel(spec, far, solids) {
  const m = new MB(),
    { width, depth, height, bays, tile, mode } = spec;
  const open = mode === 'gate' || mode === 'gallery',
    shop = mode === 'shop';
  const record = (hx, hz, bottom, top, x = 0, z = 0) => solids?.push({ hx, hz, bottom, top, x, z });
  function box(mat, x, y, z, w, h, d, bevel = 0, solid = false) {
    m.mat = mat;
    const firstVertex = m.nv;
    m.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, far ? 0 : bevel);
    if (mat === M.WINDOW) {
      // Real pane UVs let reflections and the inset reveal follow a rotated facade.
      for (let v = firstVertex; v < m.nv; v++) {
        const across = w > d ? (m.f[v*5]-x)/w : (m.f[v*5+2]-z)/d;
        m.b[v*20+17] = round(clamp(across+.5,0,1)*255);
        m.b[v*20+18] = round(clamp((m.f[v*5+1]-y)/h,0,1)*255);
        m.b[v*20+19] = round((.35+.22*cos(x+z))*255);
      }
    }
    if (solid) record(w / 2, d / 2, y, y + h, x, z);
  }
  function post(x, z, base, h, r) {
    m.lathe(
      [
        [r * 1.42, base, M.TRIM],
        [r * 1.42, base + r * 0.32],
        [r * 1.14, base + r * 0.6, M.RED],
        [r, base + r * 0.74],
        [r * 0.89, base + h],
      ],
      { cx: x, cz: z, seg: far ? 6 : 10 },
    );
    record(r, r, base, base + h, x, z);
    box(M.JADE, x, base + h - r * 0.7, z, r * 3, r * 0.7, r * 2.7);
    if (!far) {
      box(M.JADE, x, base + h - r * 1.5, z, r * 4.6, r * 0.55, r * 1.15);
      box(M.OCHRE, x, base + h - 0.1 * r, z, r * 5.0, r * 0.4, r * 1.5);
    }
  }
  // A roof is a series of hipped rings shrinking onto a ridge. The cant at
  // each corner rises independently of the steepening pitch near the ridge.
  function roof(w, d, y, rise, material) {
    const a = w / 2,
      b = d / 2,
      ridge = max(a * 0.1, a - b * 0.9),
      lip = clamp(b * 0.055, 0.19, 0.85);
    const altitude = (x, z) => {
      const u = clamp(max((abs(x) - ridge) / (a - ridge), abs(z) / b), 0, 1);
      const corner = pow(clamp((abs(x) - ridge) / (a - ridge), 0, 1) * clamp(abs(z) / b, 0, 1), 2.3);
      return y + rise * pow(1 - u, 1.48) + corner * rise * 0.29;
    };
    solids?.push({ x: 0, z: 0, hx: a, hz: b, roof: altitude, lip });
    const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ],
      steps = far ? 4 : 9,
      sides = far ? 6 : 16;
    for (let side = 0; side < 4; side++) {
      const from = corners[side],
        to = corners[(side + 1) % 4];
      const sample = (u, t) => {
        const x = mix(from[0], to[0], t) * mix(ridge, a, u),
          z = mix(from[1], to[1], t) * b * u;
        return [x, altitude(x, z), z];
      };
      let prev;
      for (let j = 0; j <= steps; j++) {
        const ring = [];
        for (let k = 0; k <= sides; k++) {
          const p = sample(j / steps, k / sides),
            [x, h, z] = p,
            eps = 0.03;
          const nx = (altitude(x - eps, z) - altitude(x + eps, z)) / (2 * eps),
            nz = (altitude(x, z - eps) - altitude(x, z + eps)) / (2 * eps);
          // Per-face UVs preserve the direction of the tile rows on rotated houses.
          m.ea = round((k / sides) * 255);
          m.eb = round((j / steps) * 255);
          m.ec = round(min(120, (side % 2 ? d : w) / 0.52));
          m.mat = material;
          const top = m.v(x, h, z, nx, 1, nz);
          m.mat = M.WOOD;
          const under = m.v(x, h - lip, z, -nx, -1, -nz, 0.65);
          ring.push([top, under]);
          if (k && prev)
            for (let f = 0; f < 2; f++) m.quad(prev[k - 1][f], prev[k][f], ring[k][f], ring[k - 1][f]);
        }
        prev = ring;
      }
      m.ea = m.eb = m.ec = 0;
      m.mat = material === M.GILT ? M.OCHRE : M.JADE;
      const edge = Array.from({ length: sides + 1 }, (_, k) => [...sample(1, k / sides), lip * 0.59]);
      m.tube(edge, far ? 4 : 6, false);
      // Round glazed verge tiles catch the low sun across the broad palace roofs.
      if (!far && material === M.GILT) {
        const rows = round((side % 2 ? d : w) / 0.9);
        for (let j = 1; j < rows; j++) {
          const rib = [];
          for (let k = 0; k <= 5; k++) {
            const p = sample(0.15 + (0.85 * k) / 5, j / rows);
            p[1] += 0.045;
            rib.push([...p, 0.1]);
          }
          m.mat = M.GILT;
          m.tube(rib, 4, false);
        }
      }
      m.mat = material === M.GILT ? M.OCHRE : M.JADE;
      const hip = Array.from({ length: steps + 1 }, (_, k) => {
        const p = sample(k / steps, 0);
        p[1] += 0.12;
        return [...p, lip * 0.46];
      });
      m.tube(hip, 5, false);
      if (!far && w > 11) {
        const p = sample(1, 0),
          [sx, sz] = from;
        m.tube(
          [
            [p[0] - 0.4 * sx, p[1], p[2] - 0.4 * sz, lip * 0.75],
            [p[0] + 0.5 * sx, p[1] + lip * 0.55, p[2] + 0.5 * sz, lip * 0.58],
            [p[0] + 0.85 * sx, p[1] + lip * 2.1, p[2] + 0.85 * sz, 0.045],
          ],
          6,
        );
      }
    }
    m.mat = material === M.GILT ? M.OCHRE : M.SLATE;
    m.tube(
      [
        [-ridge, y + rise, 0, lip * 0.62],
        [ridge, y + rise, 0, lip * 0.62],
      ],
      6,
    );
    if (w > 18)
      for (const sign of [-1, 1])
        m.tube(
          [
            [sign * (ridge - 0.7), y + rise, 0, lip],
            [sign * ridge, y + rise + 0.4, 0, lip * 0.8],
            [sign * (ridge + 0.6), y + rise + lip * 2, 0, lip * 0.2],
          ],
          6,
        );
  }
  function level(w, d, y, h, n, opened, upper = false) {
    const r = clamp(h * 0.065, 0.22, 1.12),
      bay = w / n;
    const X = w / 2,
      Z = d / 2;
    if (!opened) {
      const coreW = w * 0.86,
        coreD = d * 0.77;
      const palace = mode === 'palace', wall = shop ? M.LIME : M.RED;
      const pitch = coreW / n, thick = clamp(h * .10, .30, .68);
      const sill = h * .22, head = h * .79;
      const innerD = coreD - 2 * thick;
      for (const side of [-1, 1]) {
        const wallX = side * (coreW - thick) / 2;
        box(wall, wallX, y, 0, thick, sill, innerD, 0, true);
        box(wall, wallX, y + head, 0, thick, h - head, innerD, 0, true);
        const sideBays = palace ? 5 : 3, bayD = innerD / sideBays;
        for (let j = 0; j < sideBays; j++) {
          const z = (j - (sideBays - 1) / 2) * bayD;
          for (const k of [-1, 1]) {
            box(wall, wallX, y + sill, z + k*.396*bayD, thick, head-sill, bayD*.208, 0, true);
          }
          const paneX = side * (coreW/2 - thick + .065);
          box(M.WINDOW, paneX, y+sill, z, .10, head-sill, bayD*.584, 0, true);
          if (!far) {
            box(M.WOOD, paneX+side*.09, y+sill, z, .072, head-sill, .11);
            for (const k of [-1,1]) box(M.WOOD, paneX+side*.09, y+sill+(head-sill)*.68,
              z+k*(bayD*.584+.11)/4, .072, .1, (bayD*.584-.11)/2);
          }
        }
      }
      // The plinth is the ground floor. Upstairs gets its own solid floor.
      if (upper) box(M.WOOD, 0, y, 0, coreW - 2 * thick, .15, innerD, 0, true);
      box(M.WOOD, 0, y + h - .17, 0, coreW - 2 * thick, .17, innerD, 0, true);
      for (const side of [-1, 1]) {
        const face = side * coreD / 2, wallZ = face - side * thick / 2;
        box(wall, 0, y + head, wallZ, coreW, h - head, thick, 0, true);
        for (let i = 0; i < n; i++) {
          const bayIndex = i - (n - 1) / 2, x = bayIndex * pitch;
          const door = !upper && abs(bayIndex) <= (palace ? 1 : 0);
          const clear = pitch * (door ? .83 : .68), pier = (pitch - clear) / 2;
          for (const k of [-1, 1]) {
            box(wall, x + k * (clear + pier) / 2, y, wallZ, pier, head, thick, 0, true);
          }
          if (door) {
            const jamb = min(.18, clear * .053);
            for (const k of [-1, 1]) {
              box(M.WOOD, x + k * (clear - jamb) / 2, y, wallZ, jamb, head, thick + .18, .024, true);
            }
            box(M.WOOD, x, y + head, face + side * .10, clear + .26, .18, .16, .025);
            // The two panelled leaves stand open into the room, mounted on the inner jamb.
            const leaf = (clear - 2 * jamb) / 2, angle = 1.05;
            for (const k of [-1, 1]) {
              const hinge = x + k * (clear / 2 - jamb);
              const hingeZ = face - side * (thick + .04);
              m.fr = [hinge, y, hingeZ, cos(angle), -side * k * sin(angle), 1];
              const mid = -k * leaf / 2, base = .045, top = head - .055;
              box(M.WOOD, mid, base, 0, leaf - .035, top - base, .12, .035);
              if (!far) {
                for (const [bottom, high] of [[.07,.36],[.43,.90]]) {
                  box(palace ? M.RED : M.SCREEN, mid, top * bottom, side * .078,
                    leaf * .78, top * (high - bottom), .052, .027);
                }
                for (const u of [-.30,.30]) {
                  box(M.GOLD, mid + u * leaf, top * .39, side * .076, .10, .10, .06, .02);
                }
                const handle = -k * leaf * .82;
                m.mat = M.GOLD;
                const ring = Array.from({length:11}, (_,j) => {
                  const a = TAU * j / 10, r = min(.115, leaf * .12);
                  return [handle + r * cos(a), top * .51 + r * sin(a), side * .13, r * .22];
                });
                m.tube(ring, 5, false);
              }
              m.fr = null;
              // Narrow stepped boxes follow the turned leaf, keeping the walking gap clear.
              for (let j = 0; j < 3; j++) {
                const dist = leaf * (j + .5) / 3;
                record(leaf * cos(angle) / 6 + .055, leaf * sin(angle) / 6 + .035,
                  y + base, y + top, hinge - k * dist * cos(angle), hingeZ - side * dist * sin(angle));
              }
            }
          } else {
            box(wall, x, y, wallZ, clear, sill, thick, 0, true);
            const paneZ = face - side * (thick - .065), paneH = head - sill;
            box(M.WINDOW, x, y + sill, paneZ, clear, paneH, .10, 0, true);
            box(M.TRIM, x, y + sill - .10, face + side * .10, clear + .20, .12, .22, .025);
            if (!far) {
              const barZ = paneZ + side * .094, bar = min(.12, clear * .039);
              for (const u of [-.32, 0, .32]) {
                box(M.WOOD, x + u * clear, y + sill, barZ, bar, paneH, .076);
              }
              for (const f of [.25, .72, .85]) {
                let left = -clear / 2;
                for (const right of [-.32*clear-bar/2, -bar/2, .32*clear-bar/2, clear/2]) {
                  box(M.WOOD, x+(left+right)/2, y+sill+paneH*f, barZ, right-left, bar*.80, .076);
                  left=right+bar;
                }
              }
            }
          }
        }
      }
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i <= n; i++) post(-X + i * bay, s * Z, y, h, r);
      box(M.JADE, 0, y + h - 0.35, s * Z, w + 2 * r, 0.7, 1.6 * r);
      if (!far) {
        box(M.OCHRE, 0, y + h - 0.45, s * Z, w + 2 * r, 0.1, 1.68 * r);
        if (!opened && !shop)
          for (let i = 0; i < n; i++) {
            const xx = -X + (i + 0.5) * bay;
            box(M.JADE, xx, y + h * 0.82, s * (d * 0.385 + 0.1), bay * 0.72, h * 0.095, 0.25);
            box(M.OCHRE, xx, y + h * 0.825, s * (d * 0.385 + 0.25), bay * 0.6, 0.1, 0.09);
          }
      }
      if (mode === 'palace' && !far) {
        // Dougong forks transfer the overhanging eaves to each column head.
        for (let i = 0; i <= n; i++) {
          const x = -X + i * bay;
          for (const side of [-1, 1]) {
            m.mat = M.WOOD;
            m.tube([[x, y+h-1.42*r, s*Z, .38*r],
              [x+side*.92*r,y+h-1.35*r,s*(Z+.35*r),.40*r],
              [x+side*1.8*r,y+h-.52*r,s*(Z+.8*r),.33*r]], 4, false);
            box(M.RED,x+side*1.8*r,y+h-.56*r,s*(Z+.8*r),.89*r,.48*r,1.4*r,.035);
          }
          box(M.JADE,x,y+h-.38*r,s*(Z+.72*r),4.8*r,.33*r,1.85*r,.035);
        }
        for (let i = 0; i < n; i++) {
          const x = -X + (i+.5)*bay;
          box(M.WOOD,x,y+h-.95,s*Z,bay*.78,.60,r*1.30,.06);
          box(M.JADE,x,y+h-.86,s*(Z+r*.69),bay*.70,.39,r*.14,.035);
          m.mat = M.GOLD;
          m.tube([[x-bay*.23,y+h-.66,s*(Z+r*.79),.045],
            [x,y+h-.55,s*(Z+r*.79),.065],[x+bay*.23,y+h-.66,s*(Z+r*.79),.045]],6,false);
        }
      }
      // Keep the return beam below the shallow hip, even on the small gallery.
      box(M.WOOD, s * X, y + h - 0.77, 0, r * 1.8, 0.7, d - 1.6 * r);
    }
  }
  if (mode === 'hex') {
    const r = width / 2,
      h = height;
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      post(r * 0.76 * cos(a), r * 0.76 * sin(a), 0, h, 0.26);
    }
    m.mat = M.WOOD;
    m.poly(
      Array.from({ length: 6 }, (_, i) => [r * cos((i * TAU) / 6), h, r * sin((i * TAU) / 6)]),
      [0, -1, 0],
    );
    m.lathe(
      [
        [r, h, M.JADE],
        [r, h + 0.22, tile],
        [r * 0.72, h + 0.58],
        [r * 0.4, h + 1.35],
        [r * 0.13, h + 2.55],
        [0, h + 3.2],
      ],
      { seg: 6, flat: true },
    );
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      m.mat = M.JADE;
      m.tube(
        [
          [0, h + 3.2, 0, 0.14],
          [r * 0.4 * cos(a), h + 1.4, r * 0.4 * sin(a), 0.14],
          [r * cos(a), h + 0.3, r * sin(a), 0.14],
          [(r + 0.4) * cos(a), h + 0.8, (r + 0.4) * sin(a), 0.07],
        ],
        5,
      );
    }
    m.lathe(
      [
        [0.22, h + 3.1, M.OCHRE],
        [0.3, h + 3.6],
        [0.1, h + 4.0],
        [0, h + 4.25],
      ],
      { seg: 8 },
    );
    const contour = [
      [0, 3.2],
      [0.13, 2.55],
      [0.4, 1.35],
      [0.72, 0.58],
      [1, 0.22],
    ];
    const cap = (x, z) => {
      const q = clamp(max(abs(z) / 0.8660254, abs(x) + abs(z) / 1.7320508) / r, 0, 1);
      for (let i = 1; i < contour.length; i++)
        if (q <= contour[i][0]) {
          const [a, lo] = contour[i - 1],
            [b, hi] = contour[i];
          return h + mix(lo, hi, (q - a) / (b - a));
        }
      return h + 0.22;
    };
    solids?.push({ x: 0, z: 0, hx: r, hz: r, hex: r, bottom: h, cap });
    record(0.25, 0.25, h + 3.1, h + 4.25);
  } else {
    const plinth = open ? 0 : clamp(height * 0.085, 0.28, 1.55);
    if (plinth) {
      // Carve the stairs into the forecourt footprint. Raised gate decks and hillside
      // foundations terminate at this edge and cannot support a projecting tread.
      const outer = depth / 2 + .65, half = width / 2 + .65;
      const steps = ceil(plinth / .19), pitch = width / bays;
      const run = min(.38,(outer - depth*.385 - .14)/(steps-1));
      const inner = outer - (steps-1)*run;
      const centers = mode === 'palace' ? [-pitch,0,pitch] : [0];
      const stairW = pitch * .67;
      box(M.TRIM,0,0,0,half*2,plinth,inner*2,0,true);
      for (const side of [-1,1]) {
        let left = -half;
        const edgeZ = side * (inner + outer)/2;
        for (const x of centers) {
          const edge = x - stairW/2;
          box(M.TRIM,(left+edge)/2,0,edgeZ,edge-left,plinth,outer-inner,0,true);
          for (let k=1;k<steps;k++)
            box(M.STEP,x,0,side*(outer-(k-.5)*run),stairW,plinth*k/steps,run,0,true);
          left = x + stairW/2;
        }
        box(M.TRIM,(left+half)/2,0,edgeZ,half-left,plinth,outer-inner,0,true);
      }
    }
    const double = mode === 'palace' || mode === 'temple',
      h = height;
    if (shop) {
      level(width, depth, plinth, h * 0.48, bays, false);
      roof(width + 1.7, depth + 1.6, plinth + h * 0.48, 1.15, M.SLATE);
      level(width * 0.95, depth * 0.94, plinth + h * 0.5, h * 0.51, bays, false, true);
    } else level(width, depth, plinth, h, bays, open);
    const projection = open ? 1.15 : clamp(depth * 0.18, 1.05, 4);
    roof(width + 2 * projection, depth + 2 * projection, h + plinth, depth * (open ? 0.31 : 0.38), tile);
    if (mode === 'palace') {
      for (const side of [-1,1]) {
        const x = side*18, z = -depth*.16;
        box(M.TRIM,x,plinth,z,8,.28,2.8,.09,true);
        box(M.WOOD,x,plinth+.28,z,5.7,1.10,1.65,.12,true);
        box(M.JADE,x,plinth+1.38,z,6.2,.25,1.95,.10,true);
        m.lathe([[1.05,0,M.GOLD],[.87,.13],[.72,.36],[.54,.43]],
          {cx:x,cy:plinth+1.63,cz:z,seg:16});
        for (const tilt of [0,.92]) {
          m.mat = tilt ? M.OCHRE : M.GOLD;
          const ring = Array.from({length:33},(_,j)=>{
            const a=TAU*j/32,u=1.24*cos(a);
            return [x+u*cos(tilt),plinth+3.20+1.24*sin(a),z+u*sin(tilt),.073];
          });
          m.tube(ring,6,false);
        }
        for (const col of [-1,1]) post(x+col*5,z,plinth,h,.46);
      }
      for (const x of [-24, -11, 11, 24]) {
        const z = depth / 2, y = h + plinth - .40;
        m.lathe([[.12,-.82,M.GOLD],[.12,0]],{cx:x,cy:y,cz:z,seg:8});
        m.lathe([[0,-2.83,M.GOLD],[.34,-2.76],[.40,-2.58,M.RED],[.67,-2.33],
          [.72,-1.49],[.62,-1.23,M.OCHRE],[.36,-1.02],[.18,-.82],[0,-.82]],
          {cx:x,cy:y,cz:z,seg:12,flat:true});
        if (!far) for (let j=0;j<8;j++) {
          const a=j*TAU/8, point=(r,dy)=>[x+r*cos(a),y+dy,z+r*sin(a),.036];
          m.mat=M.GOLD;
          m.tube([point(.41,-2.58),point(.685,-2.33),point(.733,-1.49),point(.63,-1.23)],5,false);
        }
      }
    }
    if (mode === 'palace' || spec.inscription) {
      // Inscription cast from the system serif font at load; only the gold strokes
      // become geometry. Adjacent runs share a face, with no external font asset.
      const front = depth / 2 + 0.85,
        bottom = plinth + height - 4.0;
      box(M.OCHRE, 0, bottom, front, 10.4, 3.2, 0.32, 0.08);
      box(M.JADE, 0, bottom + 0.16, front + 0.2, 10.04, 2.88, 0.16);
      if (!far) {
        const board = typeof document==='undefined' ? null : document.createElement('canvas');
        let data;
        if(board){
        board.width = 144;
        board.height = 42;
        const g = board.getContext('2d', { willReadFrequently: true });
        g.fillStyle = 'white';
        g.font = 'bold 35px "SimSun","Noto Serif CJK SC",serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(spec.inscription || '沧阙殿',72,22);
        data = g.getImageData(0, 0, 144, 42).data;
        } else {data=signPixels(spec.inscription || '沧阙殿');}
        const unit = 0.063;
        m.mat = M.OCHRE;
        for (let j = 0; j < 42; j++) {
          let start = -1;
          for (let i = 0; i <= 144; i++) {
            const ink = i < 144 && data[(j * 144 + i) * 4 + 3] > 95;
            if (ink && start < 0) start = i;
            if (!ink && start >= 0) {
              const x0 = (start - 72) * unit,
                x1 = (i - 72) * unit,
                y0 = bottom + 1.6 + (20 - j) * unit,
                z = front + 0.29;
              m.poly(
                [
                  [x0, y0, z],
                  [x1, y0, z],
                  [x1, y0 + unit, z],
                  [x0, y0 + unit, z],
                ],
                [0, 0, 1],
              );
              start = -1;
            }
          }
        }
      }
    }
    if (double) {
      const ww = width * 0.79,
        dd = depth * 0.69,
        base = h + plinth + depth * 0.16;
      level(ww, dd, base, depth * 0.16, bays - 2, false, true);
      roof(ww + projection * 2.1, dd + projection * 2, base + depth * 0.16, depth * 0.38, tile);
    }
  }
  return m.build();
}

const HALLS = {
  throne: { width: 72, depth: 25, height: 9.5, bays: 9, tile: M.GILT, mode: 'palace' },
  greatGate:{inscription:'照潮门',width:44,depth:12,height:6.5,bays:7,tile:M.GILT,mode:'hall'},
  watch:{width:21,depth:8,height:4.7,bays:5,tile:M.GREEN,mode:'hall'},
  corner:{width:14,depth:11,height:3.6,bays:5,tile:M.GREEN,mode:'temple'},
  audienceGate:{width:35,depth:9,height:6.1,bays:5,tile:M.GILT,mode:'gate'},
  rearGate:{width:16,depth:6,height:4.5,bays:3,tile:M.GREEN,mode:'gate'},
  courtWalk:{width:43,depth:4,height:3.5,bays:9,tile:M.GREEN,mode:'gallery'},
  residence:{width:41,depth:15,height:6.2,bays:7,tile:M.GILT,mode:'hall'},
  sideHouse:{width:19,depth:6,height:4,bays:5,tile:M.SLATE,mode:'hall'},
  warehouse:{width:28,depth:10,height:5,bays:5,tile:M.SLATE,mode:'hall'},
  wing: { width: 22, depth: 9, height: 6, bays: 5, tile: M.GREEN, mode: 'hall' },
  gate: { width: 25, depth: 7, height: 8, bays: 3, tile: M.GREEN, mode: 'gate' },
  harbor: { inscription:'望潮渡', width: 29, depth: 7, height: 11, bays: 3, tile: M.GREEN, mode: 'gate' },
  garden: { width: 14, depth: 7, height: 5, bays: 3, tile: M.GREEN, mode: 'gallery' },
  shop: { width: 9, depth: 7, height: 7, bays: 3, tile: M.SLATE, mode: 'shop' },
  house: { width: 12, depth: 7, height: 4.5, bays: 3, tile: M.SLATE, mode: 'hall' },
  temple: { width: 32, depth: 16, height: 10, bays: 5, tile: M.GREEN, mode: 'temple' },
  hex: { width: 11, depth: 11, height: 6, bays: 6, tile: M.GREEN, mode: 'hex' },
};
