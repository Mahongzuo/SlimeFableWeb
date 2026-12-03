import { FLOROLO_MOVES } from "./florolo-combat.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { TAU, seed } from "./shared.js";

const V = (x, y, z) => new T.Vector3(x, y, z);
const smooth = T.MathUtils.smoothstep;
const ease = (t) => 1 - (1 - t) ** 3;
const transparent = { transparent: true, depthWrite: false, toneMapped: false };

// One stem carries a radial umbel. Each recurved tepal has a dark reverse
// edge, a pale ridge and a separate, much longer gold-tipped stamen.
function lilyGeometry() {
  const parts = [];
  const color = new T.Color(),
    tipColor = new T.Color(0xffb79d);
  function painted(g, tint) {
    g.deleteAttribute("uv");
    g.deleteAttribute("normal");
    const rgb = [];
    color.setHex(tint);
    for (let i = 0; i < g.attributes.position.count; i++)
      rgb.push(color.r, color.g, color.b);
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function stalk(points, radius, tint, segments = 10) {
    painted(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        segments,
        radius,
        4,
        false,
      ),
      tint,
    );
  }
  stalk([V(0, 0, 0), V(0.018, 0.24, 0), V(0, 0.6, 0)], 0.015, 0x675347);
  for (let f = 0; f < 5; f++) {
    const az = (TAU * f) / 5 + 0.24,
      cos = Math.cos(az),
      sin = Math.sin(az);
    const at = (r, y, t = 0) => V(r * cos - t * sin, y, r * sin + t * cos);
    const base = at(0.19, 0.75 + 0.09 * Math.sin(2 * az));
    stalk([V(0, 0.57, 0), at(0.09, 0.68), base], 0.01, 0xbc444e);
    for (let k = 0; k < 6; k++) {
      const spin = (TAU * k) / 6 + 0.23 * f,
        dx = Math.cos(spin),
        dz = Math.sin(spin);
      const path = (t, filament) => {
        const r = filament ? 0.37 * t : 0.34 * Math.sin(t * 2.73);
        const lift = filament
          ? 0.39 * t - 0.07 * Math.sin(Math.PI * t)
          : 0.13 * Math.sin(Math.PI * 2 * t) - 0.02 * t + 0.046 * t ** 4;
        return at(
          0.19 + dx * r + 0.085 * t,
          base.y + lift + dx * 0.073 * t,
          dz * r + 0.026 * Math.sin(Math.PI * t),
        );
      };
      const p = [],
        rgb = [],
        ix = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14,
          c = path(t, false),
          width = 0.003 + 0.025 * Math.sin(Math.PI * t) ** 0.82;
        for (const edge of [-1, 0, 1]) {
          const across = at(
            -dz * width * edge,
            edge === 0 ? 0.013 * Math.sin(Math.PI * t) : 0,
            dx * width * edge,
          );
          p.push(...c.clone().add(across).toArray());
          color
            .setHex(edge === -1 ? 0xae133e : edge === 0 ? 0xfe4d5d : 0xda173f)
            .lerp(tipColor, 0.42 * t * t)
            .multiplyScalar(0.6 + 0.4 * (0.5 + 0.5 * Math.cos(spin + az)));
          rgb.push(color.r, color.g, color.b);
        }
        const n = i * 3;
        if (i < 14)
          ix.push(
            n,
            n + 1,
            n + 3,
            n + 1,
            n + 4,
            n + 3,
            n + 1,
            n + 2,
            n + 4,
            n + 2,
            n + 5,
            n + 4,
          );
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      g.setIndex(ix);
      parts.push(g);
      const tip = path(1, true);
      stalk(
        [path(0, true), path(0.38, true), path(0.72, true), tip],
        0.0056,
        0xff8185,
        7,
      );
      const anther = new T.SphereGeometry(1, 6, 4)
        .scale(0.023, 0.008, 0.009)
        .rotateY(-spin - az)
        .translate(...tip.toArray());
      painted(anther, 0xffcb84);
    }
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

function texture(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  draw(c, size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function note(c, x, y, size, double) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.fillStyle = "#ffe2aa";
  c.strokeStyle = "#944a52";
  c.lineWidth = 0.044;
  function head(x, y) {
    c.beginPath();
    c.ellipse(x, y, 0.21, 0.145, -0.38, 0, TAU);
    c.fill();
    c.stroke();
  }
  head(-0.16, 0.34);
  c.beginPath();
  c.moveTo(0.015, 0.31);
  c.lineTo(0.015, -0.53);
  if (double) {
    c.lineTo(0.59, -0.66);
    c.lineTo(0.59, 0.18);
    c.lineTo(0.52, 0.22);
    c.lineTo(0.52, -0.46);
    c.lineTo(0.085, -0.36);
  } else {
    c.bezierCurveTo(0.1, -0.33, 0.62, -0.3, 0.36, 0.05);
    c.bezierCurveTo(0.43, -0.19, 0.17, -0.15, 0.09, -0.24);
  }
  c.lineTo(0.085, 0.31);
  c.closePath();
  c.fill();
  c.stroke();
  if (double) head(0.39, 0.22);
  c.restore();
}
function scoreSeal() {
  return texture(768, (c, n) => {
    const mid = n / 2;
    c.translate(mid, mid);
    const wash = c.createRadialGradient(0, 0, 30, 0, 0, 365);
    wash.addColorStop(0, "#4e0a2900");
    wash.addColorStop(0.72, "#720c3a3c");
    wash.addColorStop(0.91, "#94204482");
    wash.addColorStop(1, "#48112800");
    c.fillStyle = wash;
    c.fillRect(-mid, -mid, n, n);
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.arc(0, 0, 282 + i * 14, 0, TAU);
      c.strokeStyle = i === 0 || i === 4 ? "#ffd5a1" : "#e98588";
      c.lineWidth = i === 4 ? 3 : 1.8;
      c.stroke();
    }
    for (let i = 0; i < 32; i++) {
      c.save();
      c.rotate((TAU * i) / 32);
      if (i % 4 === 0) {
        c.fillStyle = "#ffd0a4";
        c.fillRect(-2, -343, 4, 62);
      } else note(c, 0, -298 - (i % 3) * 10, 22, i % 3 === 0);
      c.restore();
    }
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate((TAU * i) / 12);
      c.beginPath();
      c.moveTo(0, -268);
      c.bezierCurveTo(-21, -238, -62, -238, -67, -212);
      c.bezierCurveTo(-39, -235, -6, -221, 0, -268);
      c.fillStyle = "#ed647ea0";
      c.fill();
      c.restore();
    }
  });
}

// A vermilion moon with engraved spider lilies and a broken gold leaf rim.
function moonDisc() {
  return texture(768, (c, n) => {
    c.translate(n / 2, n / 2);
    const r = 244,
      halo = c.createRadialGradient(0, 0, r * 0.88, 0, 0, 373);
    halo.addColorStop(0, "#ff57774d");
    halo.addColorStop(0.22, "#ff567877");
    halo.addColorStop(1, "#f4386010");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(0, 0, 370, 0, TAU);
    c.fill();
    const disc = c.createLinearGradient(-180, -180, 160, 210);
    disc.addColorStop(0, "#ffd5a8");
    disc.addColorStop(0.28, "#ff9b83");
    disc.addColorStop(0.67, "#ce425e");
    disc.addColorStop(1, "#73173c");
    c.save();
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.clip();
    c.fillStyle = disc;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    const rand = seed(4817);
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = i % 4 ? "#60153819" : "#ffe0ad48";
      const x = (rand() - 0.5) * 2 * r,
        y = (rand() - 0.5) * 2 * r;
      c.fillRect(x, y, 1 + rand() * 2, rand() * 2 + 0.5);
    }
    for (const [cx, cy, sz, angle] of [
      [-152, 43, 1.08, -0.32],
      [-35, 142, 0.72, 0.19],
      [95, 188, 0.91, 0.38],
    ]) {
      c.save();
      c.translate(cx, cy);
      c.rotate(angle);
      c.scale(sz, sz);
      c.strokeStyle = "#721d42";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(26, 95, 5, 250);
      c.stroke();
      for (let f = 0; f < 5; f++) {
        const a = (TAU * f) / 5,
          bx = Math.cos(a) * 24,
          by = Math.sin(a) * 12;
        for (let j = 0; j < 6; j++) {
          const a = (TAU * j) / 6 + f * 0.23;
          c.save();
          c.translate(bx, by);
          c.rotate(a);
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(14, -27, 26, -51, 13, -61);
          c.bezierCurveTo(39, -53, 27, -21, 0, 0);
          c.fillStyle = "#9e2749";
          c.fill();
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(-11, -20, 21, -43, 27, -74);
          c.lineWidth = 1.4;
          c.stroke();
          c.fillStyle = "#ffcd8d";
          c.fillRect(26, -76, 5, 2);
          c.restore();
        }
      }
      c.restore();
    }
    c.restore();
    for (let i = 0; i < 3; i++) {
      c.lineWidth = [3, 1.5, 2][i];
      c.strokeStyle = i === 2 ? "#ffadb2" : "#ffdfaa";
      for (let j = 0; j < 8; j++) {
        c.beginPath();
        c.arc(
          0,
          0,
          r + 3 + i * 12,
          (j * TAU) / 8 + 0.035,
          ((j + 1) * TAU) / 8 - 0.055 - i * 0.016,
        );
        c.stroke();
      }
    }
  });
}

export function floroloEffects(scene) {
  const lily = lilyGeometry(),
    plane = new T.PlaneGeometry(1, 1),
    seal = scoreSeal(),
    moon = moonDisc();
  const notes = [false, true].map((pair) =>
    texture(192, (c, n) => note(c, n * 0.4, n * 0.55, n * 0.76, pair)),
  );
  let casting = null;
  const live = [],
    rng = seed(6781),
    dummy = new T.Object3D();
  const petal = new T.SphereGeometry(1, 7, 4).scale(0.045, 0.015, 0.145);
  const noteMap = (i) => notes[i % 2];
  function add(o, life, animate, privateGeo = false) {
    scene.add(o);
    animate(0);
    live.push({ o, life, animate, privateGeo, owner: casting, time: 0 });
  }
  function remove(i) {
    const { o, privateGeo } = live[i];
    scene.remove(o);
    o.material.dispose();
    if (privateGeo) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    live.splice(i, 1);
  }
  function flowers(x, z, count, radius, size, life, phase = 0) {
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const o = new T.InstancedMesh(lily, mat, count);
    o.frustumCulled = false;
    const stems = Array.from({ length: count }, (_, i) => {
      const a = phase + (TAU * i) / count,
        r = radius * (0.86 + 0.18 * rng());
      return {
        x: x + Math.cos(a) * r,
        z: z + Math.sin(a) * r,
        ang: a,
        size: size * (0.83 + 0.31 * rng()),
        delay: 0.11 * (i % 3),
      };
    });
    add(o, life, (t) => {
      stems.forEach((p, i) => {
        const grow =
          smooth(t, p.delay, p.delay + 0.21) * (1 - smooth(t, 0.69, 1));
        dummy.position.set(p.x, 0.035, p.z);
        dummy.rotation.set(
          0.07 * Math.sin(t * 4 + i),
          p.ang,
          0.11 * Math.sin(t * 5 + i),
        );
        dummy.scale.set(p.size * grow, p.size * Math.sqrt(grow), p.size * grow);
        dummy.updateMatrix();
        o.setMatrixAt(i, dummy.matrix);
      });
      o.instanceMatrix.needsUpdate = true;
    });
  }
  function circle(x, z, r, life, turn = 1) {
    const o = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({
        ...transparent,
        map: seal,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, 0.068, z);
    o.renderOrder = 2;
    add(o, life, (u) => {
      o.rotation.z = turn * (ease(u) * 0.63 + u * 0.45);
      o.scale.setScalar(r * 2 * (0.58 + 0.42 * ease(Math.min(1, u * 3))));
      o.material.opacity = smooth(u, 0, 0.085) * (1 - smooth(u, 0.68, 1));
    });
  }
  function scatter(x, y, z, count, radius) {
    const o = new T.InstancedMesh(
      petal,
      new T.MeshBasicMaterial({ ...transparent, side: T.DoubleSide }),
      count,
    );
    o.frustumCulled = false;
    const bits = Array.from({ length: count }, (_, i) => {
      o.setColorAt(
        i,
        new T.Color([0xf74465, 0xff9a9f, 0xb51b4e, 0xffdb91][i % 4]),
      );
      return {
        a: rng() * TAU,
        r: radius * (0.3 + 0.7 * rng()),
        h: 0.32 + 1.25 * rng(),
        w: rng() * 5,
        size: 0.55 + rng(),
      };
    });
    add(o, 0.87, (u) => {
      bits.forEach((b, i) => {
        const a = b.a + u * 0.78;
        dummy.position.set(
          x + Math.cos(a) * b.r * ease(u),
          y + b.h * Math.sin(Math.PI * u * 0.87) - 0.49 * u * u,
          z + Math.sin(a) * b.r * ease(u),
        );
        dummy.rotation.set(b.w + u * 7, a + u * 4, b.w - u * 5);
        dummy.scale.setScalar(b.size * (1 - 0.62 * u));
        dummy.updateMatrix();
        o.setMatrixAt(i, dummy.matrix);
      });
      o.instanceMatrix.needsUpdate = true;
      o.material.opacity = 1 - smooth(u, 0.54, 1);
    });
  }
  function glyph(i, life, scale, point) {
    const o = new T.Sprite(
      new T.SpriteMaterial({ ...transparent, map: noteMap(i) }),
    );
    o.renderOrder = 3;
    add(o, life, (t) => {
      o.position.copy(point(t));
      o.scale.setScalar(scale * (0.65 + 0.35 * ease(Math.min(1, t * 6))));
      o.material.rotation = 0.14 * Math.sin(t * 5 + i);
      o.material.opacity = 1 - smooth(t, 0.72, 1);
    });
  }
  // A tapered five-line staff is progressively written between the hand and
  // the strike point. The leading note travels on the very same curve.
  function phrase(from, to, side, life, weight) {
    const dx = to.x - from.x,
      dz = to.z - from.z,
      d = Math.hypot(dx, dz) || 1;
    const point = (u, offset = 0) => {
      const arc = Math.sin(Math.PI * u),
        sway = side * arc * (0.36 + 0.13 * weight);
      return V(
        from.x + dx * u + (dz / d) * sway,
        from.y + (to.y - from.y) * u + arc * (0.45 + 0.16 * weight) + offset,
        from.z + dz * u - (dx / d) * sway,
      );
    };
    const pts = [],
      rgb = [],
      ix = [];
    for (let i = 0; i <= 48; i++) {
      for (let j = 0; j < 5; j++) {
        const col = new T.Color(
          j === 2 ? 0xffe0ae : j % 2 ? 0xf18a94 : 0xc33460,
        );
        for (const edge of [-1, 1]) {
          pts.push(
            ...point(
              i / 48,
              (j - 2) * 0.045 + edge * (j === 2 ? 0.014 : 0.009),
            ).toArray(),
          );
          rgb.push(col.r, col.g, col.b);
        }
        const k = i * 10 + j * 2;
        if (i < 48) ix.push(k, k + 1, k + 10, k + 1, k + 11, k + 10);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geo.setIndex(ix);
    const ribbon = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        ...transparent,
        vertexColors: true,
        side: T.DoubleSide,
      }),
    );
    add(
      ribbon,
      life + 0.2,
      (t) => {
        const progress = (t * (life + 0.2)) / life,
          head = Math.min(48, Math.ceil(progress * 48)),
          tail = Math.min(
            head,
            Math.max(0, Math.floor((progress - 0.54) * 48)),
          );
        geo.setDrawRange(tail * 30, (head - tail) * 30);
        ribbon.material.opacity = 1 - smooth(t, 0.64, 1);
      },
      true,
    );
    glyph(weight, life, 0.42 + 0.08 * weight, (u) => point(u));
  }
  function overture(x, z, yaw) {
    const disc = new T.Sprite(
      new T.SpriteMaterial({ ...transparent, map: moon }),
    );
    disc.renderOrder = 1;
    add(disc, 3.38, (u) => {
      const grow = smooth(u, 0, 0.25),
        close = smooth(u, 0.79, 0.99);
      disc.position.set(
        x + Math.sin(yaw) * 1.65,
        1.45 + grow * 1.17,
        z + Math.cos(yaw) * 1.65,
      );
      disc.scale.setScalar((1.16 + 2.66 * grow) * (1 - close * 0.83));
      disc.material.opacity = grow * (1 - close) * 0.92;
    });
    const geometry = new T.BufferGeometry(),
      pts = [],
      colors = [],
      ix = [];
    const orbit = (u, k) => {
      const a = yaw + TAU * (1.23 * u - 0.12),
        r = 2.42 - 0.65 * u;
      return V(x + r * Math.cos(a), 0.18 + u * 2.05 + k, z + r * Math.sin(a));
    };
    for (let i = 0; i <= 96; i++) {
      for (let j = 0; j < 5; j++) {
        const tint = new T.Color(j % 2 ? 0xffa0a4 : 0xffdbac);
        for (const edge of [-1, 1]) {
          pts.push(...orbit(i / 96, j * 0.049 + edge * 0.008).toArray());
          colors.push(tint.r, tint.g, tint.b);
        }
        const k = i * 10 + j * 2;
        if (i < 96) ix.push(k, k + 1, k + 10, k + 1, k + 11, k + 10);
      }
    }
    geometry.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(ix);
    const staves = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        ...transparent,
        side: T.DoubleSide,
        vertexColors: true,
      }),
    );
    add(
      staves,
      3.28,
      (u) => {
        const head = Math.ceil(smooth(u, 0, 0.64) * 96),
          tail = Math.floor(smooth(u, 0.77, 1) * 96);
        geometry.setDrawRange(tail * 30, Math.max(0, head - tail) * 30);
        staves.material.opacity = 0.88 * (1 - smooth(u, 0.83, 1));
      },
      true,
    );
    for (let i = 0; i < 8; i++) {
      const o = new T.Sprite(
        new T.SpriteMaterial({ ...transparent, map: noteMap(i) }),
      );
      o.renderOrder = 3;
      add(o, 3.2, (u) => {
        const at = (i + 0.4) / 8;
        o.position.copy(orbit(at, 0.12 + 0.04 * Math.sin(u * 12 + i)));
        o.scale.setScalar(0.34 + 0.06 * Math.sin(u * 18 + i));
        o.material.opacity =
          smooth(u, at * 0.58, at * 0.58 + 0.06) * (1 - smooth(u, 0.77, 0.99));
      });
    }
  }
  function start(action, player, hand, voices) {
    if (action.name === "dodge") {
      scatter(player.x, 0.48, player.z, 19, 1.16);
      flowers(player.x, player.z, 2, 0.22, 0.56, 0.67);
      return;
    }
    casting = action;
    const { x, z } = action.target;
    if(action.name==="technique"){
      circle(x,z,1.85,1.19,-1);
      flowers(x,z,6,1.46,.85,1.28,.14);
    }
    if (action.name === "skill" || action.name === "ultimate") {
      const ult = action.name === "ultimate";
      circle(x, z, ult ? 3 : 1.9, ult ? 3.48 : 1.46);
      flowers(
        x,
        z,
        ult ? 8 : 5,
        ult ? 2.23 : 1.24,
        ult ? 1.34 : 0.93,
        ult ? 3.55 : 1.58,
        0.25,
      );
      if (ult) {
        circle(player.x, player.z, 1.08, 2.96, -1);
        overture(x, z, action.yaw);
      }
    }
    phrase(
      hand,
      V(x, 1.1, z),
      action.name === "slash2" ? -1 : 1,
      FLOROLO_MOVES[action.name].impact,
      action.name === "heavy" ? 1 + voices : 1,
    );
    if (action.name === "slash3" || (action.name === "heavy" && voices === 3)) {
      const reply = hand.clone();
      reply.y += 0.12;
      phrase(reply, V(x, 1.2, z), -1, FLOROLO_MOVES[action.name].impact, 2);
    }
    casting = null;
  }
  function beat(e) {
    const ult = e.name === "ultimate",
      field = e.name === "skill",
      heavy = e.name === "heavy";
    const powerful = heavy || e.finale;
    const amount = e.finale
      ? 36
      : heavy
        ? 14 + e.voices * 5
        : field || ult
          ? 14
          : 7;
    scatter(e.x, powerful ? 0.88 : 1.05, e.z, amount, powerful ? 2.15 : 1.02);
    if (heavy || e.finale) {
      circle(e.x, e.z, e.finale ? 3.45 : 1.05 + 0.29 * e.voices, 0.89, -1);
      flowers(
        e.x,
        e.z,
        e.finale ? 7 : 2 + e.voices,
        e.finale ? 1.46 : 0.79,
        e.finale ? 1.88 : 0.85 + 0.12 * e.voices,
        1.16,
        0.58,
      );
    }
    const n = e.finale ? 10 : field || ult ? 4 : heavy ? 2 + e.voices : 1;
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n + e.index * 1.35,
        r = ult ? 1.77 : heavy ? 1.02 : 0.72;
      glyph(i + e.index, 0.67 + 0.09 * (i % 3), ult ? 0.61 : 0.4, (t) =>
        V(
          e.x + Math.cos(a + t * 0.74) * r * (0.46 + 0.54 * t),
          0.67 + ease(t) * (0.87 + 0.19 * (i % 3)),
          e.z + Math.sin(a + t * 0.74) * r * (0.46 + 0.54 * t),
        ),
      );
    }
  }
  return {
    start,
    beat,
    dispose() { this.reset(); for (const resource of [lily,plane,seal,moon,petal,...notes]) resource.dispose(); },
    returnPhrase(e){
      phrase(V(e.x,1.05,e.z),V(e.toX,1.22,e.toZ),-1,.34,3);
      flowers(e.toX,e.toZ,3,.52,.75,.88);
    },
    reset() {
      for (let i = live.length - 1; i >= 0; i--) remove(i);
    },
    update(dt, action) {
      for (let i = live.length - 1; i >= 0; i--) {
        const e = live[i];
        if (
          e.owner &&
          e.owner !== action &&
          e.owner.t < e.owner.duration - 0.015
        ) {
          remove(i);
          continue;
        }
        e.time += dt;
        if (e.time >= e.life) remove(i);
        else e.animate(e.time / e.life);
      }
    },
  };
}
