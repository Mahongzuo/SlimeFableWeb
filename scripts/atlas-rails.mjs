// Adapt the pinned snapshot at compile time. Keep posts in the same geometry
// batch as the handrail so both survive the same distance cut.
export function palaceRails(g, { beam, box, orb, ivory, pale }) {
  // Each foot is inset on a real tread. The previous rail centres were
  // 10 cm outside the edges of the two 9 m flights and the 15 m flight.
  for (const z of [-29.3, -20.7, -7.3, -2.15, 2.15, 7.3, 20.7, 29.3]) {
    const height = (x) => 3.84 + ((x - 1183) * 5.48) / 19;
    const end = 1183 + 35 * 0.52;
    beam(g, ivory, [1183, height(1183), z], [end, height(end), z], 0.126, 8);
    for (const k of [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 35]) {
      const x = 1183 + k * 0.52,
        y = 3 + (k + 1) * 0.15,
        top = height(x);
      const terminal = k === 0 || k === 35;
      const shaft = terminal ? 0.235 : 0.176;
      box(g, pale, x, y - 0.032, z, 0.35, 0.147, 0.34);
      box(g, ivory, x, y + 0.115, z, shaft, top - y - 0.115 + (terminal ? 0.19 : 0.015), shaft);
      box(g, pale, x, top - 0.224, z, 0.254, 0.103, 0.236);
      if (terminal) {
        box(g, ivory, x, top + 0.19, z, 0.318, 0.087, 0.31);
        orb(g, ivory, x, top + 0.357, z, 0.12, 0.137, 0.12, 8);
      }
    }
  }
}

// Position each rail bay's two feet, sharing the last upright with the next
// bay. A junction, short final bay or changing drop can interrupt either side.
export function pathPosts(last, side, d, end, heightAt, post) {
  if (last[side] !== d) post(d, heightAt(d));
  post(end, heightAt(end));
  last[side] = end;
}

export function rialtoRails(d, marble, span, halfWidth, deckY) {
  for (const side of [-1, 1]) {
    const z = side * (halfWidth - 0.25),
      pts = [];
    d.style(marble);
    for (let i = 0; i <= 36; i++) {
      const x = (i / 18 - 1) * (span * 0.5 + 1.2);
      const u = Math.max(-1, Math.min(1, (2 * x) / span));
      // Follow the piecewise planar deck, including its higher bank caps.
      const t = (u + 1) * 12,
        j = Math.min(23, Math.floor(t));
      const a = deckY(j / 12 - 1),
        b = deckY((j + 1) / 12 - 1);
      const y = Math.abs(x) >= span * 0.5 - 1.4 ? 3.52 : a + (b - a) * (t - j);
      pts.push([x, y + 1.08, z]);
      // The portico piers themselves support the rails on either side of the arch.
      if (Math.abs(x) > 3.2 && Math.abs(x) < 5.8) continue;
      d.cylinder(x, y - 0.045, z, 0.092, 0.077, 1.15, 6, false);
    }
    d.tube(pts, 0.14, 5, { caps: true });
  }
}

export function adaptRails(path, source, replace) {
  if (path.endsWith('/vol3/palace.js')) {
    source = replace(
      source,
      `  for (let z of [-29.6, -20.4, -7.6, -2, 2, 7.6, 20.4, 29.6])
    beam(g, ivory, [1183, 3.84, z], [1202, 9.32, z], 0.17);`,
      '  palaceRails(g,{beam,box,orb,ivory,pale});',
    );
    // The last tread is already the upper terrace (x >= 1200.5, y = 8.4).
    source = replace(
      source,
      'for (let z of [-25, 0, 25]) box(g, ivory, x, 3, z, 0.53, y - 3, z ? 9 : 15);',
      'if(j<35) for (let z of [-25, 0, 25]) box(g, ivory, x, 3, z, 0.52, y - 3, z ? 9 : 15);',
    );
    return 'import {palaceRails} from "@atlas-rails";\n' + source;
  }
  if (path.endsWith('/countries/iceland.js')) {
    // The old detail batch dropped the posts and treads while both stringers stayed visible.
    source = replace(
      source,
      'd.style(S([0.27, 0.19, 0.1], M.BOARDS, 1));\n    for (let i = 0; i < steps; i++)',
      'g.style(S([0.27, 0.19, 0.1], M.BOARDS, 1));\n    for (let i = 0; i < steps; i++)',
    );
    source = replace(
      source,
      'd.box(x, ya + (i + 1) * (rise / steps) - 0.06, lerp(za, zb, t), 1.5, 0.06, Math.abs(zb - za) / steps + 0.03);',
      'g.box(x, ya + (i + 1) * (rise / steps) - 0.29, lerp(za, zb, t), 1.43, 0.29, Math.abs(zb - za) / steps);',
    );
    source = replace(
      source,
      'for (const side of [-0.78, 0.78]) {\n      g.tube([[x + side, ya',
      'for (const side of [-0.63, 0.63]) {\n      g.tube([[x + side, ya',
    );
    return replace(
      source,
      'd.style(DARKWOOD);\n        d.box(x + side, lerp(ya, yb, t) - 0.1, lerp(za, zb, t), 0.08, 1.1, 0.08);',
      'g.box(x + side, lerp(ya, yb, t) - 0.167, lerp(za, zb, t), 0.08, 1.135, 0.08);',
    );
  }
  if (path.endsWith('/vol2/countries/italy.js')) {
    const a = source.indexOf('    // ---- Carved White Marble Balustrades Along Both Outer Edges');
    const b = source.indexOf('\n  }));', a);
    if (a < 0 || b < a || !source.slice(a, b).includes('Math.abs(bx) > 5.6'))
      throw Error('Rialto rail source changed');
    return (
      'import {rialtoRails} from "@atlas-rails";\n' +
      source.slice(0, a) +
      '    rialtoRails(d,MARBLE_POL,span,hW,deckY);' +
      source.slice(b)
    );
  }
  if (path.endsWith('/vol4/paths.js')) {
    source = replace(
      source,
      'for (let d = 7; d < L - 6; d += 3) {',
      'const lastPost={};\n      for (let d = 7; d < L - 6; d += 3) {',
    );
    return (
      'import {pathPosts} from "@atlas-rails";\n' +
      replace(
        source,
        'rod(g, iron, [d, h - 0.05, f], [d, h + 1, f], 0.057);',
        'pathPosts(lastPost,b,d,end,u=>height(s,u/L),(u,y)=>rod(g,iron,[u,y-.066,f],[u,y+1.016,f],.057));',
      )
    );
  }
  if (path.endsWith('/vol5/districts.js')) {
    return replace(
      source,
      'rail(g, 0, y + 0.19, f + 2.03, w, 1, trim);',
      'rail(g, 0, y + 0.18, f + 2.03, w, 1, trim);',
    );
  }
  throw Error('Unknown rail source ' + path);
}
