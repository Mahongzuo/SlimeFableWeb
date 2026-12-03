import * as T from "three";
import { seed, smooth, TAU } from "./shared.js";

// The editable shot and the playable version use the same split shells, gold
// bands and fracture lines. All positions here are local to the current cast.
export async function signatureEffects(scene, asset) {
  const names = [
    "bell-flame",
    "blade-scorch",
    "skill-flash",
    "pressure-wave",
    "smoke-0",
    "smoke-2",
    "smoke-4",
  ];
  const loader = new T.TextureLoader();
  const [flame, scorch, star, wave, ...smokes] = await Promise.all(
    names.map((n) => loader.loadAsync("/forms/" + n + ".png")),
  );
  const add = {
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  };
  flame.wrapS = flame.wrapT = T.RepeatWrapping;
  const anchor = new T.Group();
  anchor.scale.setScalar(0.71);
  scene.add(anchor);
  const solidMats = new Map();
  const halves = ["LeftBell", "RightBell"].map((name) => {
    const part = asset.getObjectByName(name).clone(true);
    anchor.add(part);
    part.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.material;
      if (!solidMats.has(src)) {
        const mat = src.clone();
        mat.transparent = true;
        mat.depthWrite = false;
        solidMats.set(src, mat);
      }
      o.material = solidMats.get(src);
    });
    return part;
  });
  const glow = new T.Mesh(
    new T.LatheGeometry(
      [
        [1.68, 0.08],
        [1.7, 0.21],
        [1.48, 0.46],
        [1.35, 1.65],
        [1.16, 2.29],
        [0.88, 2.65],
        [0.42, 2.91],
        [0.16, 3.1],
      ].map(([r, y]) => new T.Vector2(r, y)),
      80,
    ),
    new T.ShaderMaterial({
      ...add,
      uniforms: {
        flow: { value: flame },
        clock: { value: 0 },
        power: { value: 0 },
      },
      vertexShader: `varying vec2 v; varying vec3 n,e;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D flow; uniform float clock,power;varying vec2 v;varying vec3 n,e;
    void main(){vec2 uv=vec2(v.x*2.+v.y*.82,v.y*1.4-clock*.88);float a=texture2D(flow,uv).r;
    float b=texture2D(flow,vec2(v.x*3.-clock*.17,v.y*.86+clock*.21)).g;
    float rim=pow(1.-abs(dot(normalize(n),normalize(e))),1.8);
    gl_FragColor=vec4(mix(vec3(1.,.17,.018),vec3(1.,.85,.26),a),power*(a*.65+b*.15+rim*.56));}`,
    }),
  );
  anchor.add(glow);
  const runes = new T.Group();
  anchor.add(runes);
  const atlas = document.createElement("canvas");
  atlas.width = 1024;
  atlas.height = 128;
  const ctx = atlas.getContext("2d");
  ctx.fillStyle = "#ffe1a1";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = "bold 88px KaiTi,serif";
  for (let i = 0; i < 9; i++)
    ctx.fillText("金钟罩"[i % 3], ((i + 0.5) * 1024) / 9, 65);
  const glyphs = new T.CanvasTexture(atlas);
  glyphs.colorSpace = T.SRGBColorSpace;
  const scroll = new T.Mesh(
    new T.CylinderGeometry(1.76, 1.76, 0.48, 80, 1, true),
    new T.MeshBasicMaterial({ ...add, map: glyphs, color: 0xffc579 }),
  );
  scroll.position.y = 1.56;
  runes.add(scroll);
  for (const [r, y] of [
    [1.7, 0.16],
    [1.44, 0.66],
    [0.92, 2.61],
  ]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(r, 0.023, 6, 96),
      new T.MeshBasicMaterial({ ...add, color: 0xffcf73 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    runes.add(ring);
  }
  const fracture = new T.Group();
  scene.add(fracture);
  fracture.scale.setScalar(0.71);
  const broken = asset.getObjectByName("Bell").clone(true);
  fracture.add(broken);
  const seam = asset.getObjectByName("Fissures").clone(true);
  fracture.add(seam);
  const crack = new T.MeshBasicMaterial({
    ...add,
    color: new T.Color(1.55, 2.65, 4),
  });
  seam.traverse((o) => {
    if (o.isMesh) o.material = crack;
  });
  const random = seed(6763);
  const pieces = broken.children.map((o) => ({
    o,
    rest: o.position.clone(),
    angle: Math.atan2(o.position.z, o.position.x) + (random() - 0.5) * 0.45,
    speed: 0.56 + random() * 2.48,
    lift: 0.34 + random() * 0.94,
    turn: random() * 4 - 2,
  }));
  const fleeting = [];
  function transient(o, life, update) {
    scene.add(o);
    fleeting.push({ o, life, t: 0, update });
    update(0);
  }
  function remove(i) {
    const { o } = fleeting[i];
    scene.remove(o);
    o.material.dispose();
    if (!o.isSprite) o.geometry.dispose();
    fleeting.splice(i, 1);
  }
  function smoke(x, z, cold) {
    for (let i = 0; i < (cold ? 24 : 12); i++) {
      const a = random() * TAU,
        d = 0.36 + random() * (cold ? 2.1 : 1.3),
        lift = 0.25 + random() * (i % 3 ? 0.52 : 1.55);
      const o = new T.Sprite(
        new T.SpriteMaterial({
          map: smokes[i % 3],
          color: cold ? (i % 3 ? 0x91c4d5 : 0x65b4d4) : 0xb49b85,
          transparent: true,
          depthWrite: false,
          rotation: random() * TAU,
        }),
      );
      transient(o, 0.45 + random() * 0.56, (u) => {
        const r = 0.32 + d * (1 - (1 - u) ** 2);
        o.position.set(
          x + Math.cos(a) * r,
          0.24 + lift * u,
          z + Math.sin(a) * r,
        );
        o.scale.setScalar(0.3 + u * 1.25);
        o.material.opacity = 0.46 * (1 - u) * smooth(0, 0.08, u);
      });
    }
  }
  function flash(x, y, z, color, size) {
    const o = new T.Sprite(new T.SpriteMaterial({ ...add, map: star, color }));
    o.position.set(x, y, z);
    transient(o, 0.17, (u) => {
      o.scale.setScalar(size * (0.55 + u * 0.75));
      o.material.opacity = (1 - u) ** 1.5;
    });
  }
  function ripple(x, z, color, size) {
    const o = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ ...add, map: wave, color }),
    );
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, 0.065, z);
    transient(o, 0.41, (u) => {
      o.scale.setScalar(0.4 + size * (1 - (1 - u) ** 2));
      o.material.opacity = 1 - u;
    });
  }
  function cutRibbon(e) {
    const positions=[], indices=[], colors=[];
    const color=new T.Color();
    for(let i=0;i<=32;i++){
      const u=i/32,curve=Math.sin(Math.PI*u);
      const x=T.MathUtils.lerp(e.fromX,e.x,u), z=T.MathUtils.lerp(e.fromZ,e.z,u);
      const y=.42+u*.7+curve*(e.returning?-.23:.29);
      positions.push(x,y,z,x,y+curve*.22,z);
      color.set(e.returning?0xc39bff:0x7cbfff);
      colors.push(color.r*.5,color.g*.5,color.b*.5,1.23,1.46,1.82);
      if(i){const k=i*2;indices.push(k-2,k-1,k,k-1,k+1,k);}
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geom.setIndex(indices);
    const mat=new T.MeshBasicMaterial({...add,vertexColors:true});
    transient(new T.Mesh(geom,mat),.34,u=>{
      mat.opacity=1-u*u;
      geom.setDrawRange(0,6*Math.ceil(32*Math.min(1,u*5+.05)));
    });
  }
  function scar(e) {
    const dx = e.x - e.fromX,
      dz = e.z - e.fromZ,
      dist = Math.hypot(dx, dz);
    if (dist < 0.08) return;
    const width = 0.26,
      sideX = (dz / dist) * width,
      sideZ = (-dx / dist) * width;
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          e.fromX - sideX,
          0.043,
          e.fromZ - sideZ,
          e.fromX + sideX,
          0.043,
          e.fromZ + sideZ,
          e.x - sideX,
          0.043,
          e.z - sideZ,
          e.x + sideX,
          0.043,
          e.z + sideZ,
        ],
        3,
      ),
    );
    g.setAttribute(
      "uv",
      new T.Float32BufferAttribute([0, 0, 0, 1, 1, 0, 1, 1], 2),
    );
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { mask: { value: scorch }, age: { value: 0 } },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D mask;uniform float age;varying vec2 v;void main(){vec4 m=texture2D(mask,v);float fresh=max(0.,1.-age*5.);vec3 c=vec3(.09,.055,.055)+vec3(1.,.29,.035)*m.r*(1.-age)+vec3(.65,1.25,2.)*pow(m.r,2.)*fresh;gl_FragColor=vec4(c,m.a*(1.-smoothstep(.56,1.,age)));}`,
    });
    transient(new T.Mesh(g, mat), 2.3, (u) => {
      mat.uniforms.age.value = u;
    });
  }
  let guardAge = 10,
    breakAge = 10,
    smoked = false;
  function summon(f) {
    if (guardAge < 0.68 || f.broken) return;
    guardAge = 0;
    smoked = false;
    anchor.position.set(f.x, 0, f.z);
    flash(f.x, 0.98, f.z, 0xffc15e, 1.3);
    ripple(f.x, f.z, 0xffc780, 3.55);
  }
  function shatter(x, z) {
    guardAge = 10;
    breakAge = 0;
    fracture.position.set(x, 0, z);
    flash(x, 1, z, 0xdbf7ff, 2.8);
    ripple(x, z, 0x93ecff, 5);
    smoke(x, z, true);
  }
  function reset() {
    guardAge = breakAge = 10;
    anchor.visible = fracture.visible = false;
    for (let i = fleeting.length - 1; i >= 0; i--) remove(i);
  }
  function update(dt, f) {
    guardAge += dt;
    breakAge += dt;
    const t = guardAge;
    anchor.visible = t < 1.19 && !f.broken;
    fracture.visible = breakAge < 1.05;
    if (anchor.visible) {
      anchor.position.set(f.x, 0, f.z);
      const rise = smooth(0, 0.22, t),
        close = smooth(0.15, 0.36, t),
        fade = 1 - smooth(0.64, 1.19, t);
      for (let i = 0; i < 2; i++) {
        const o = halves[i],
          side = i ? 1 : -1;
        o.position.set(
          side * 1.0 * (1 - close),
          -2.5 * (1 - rise),
          side * 0.24 * (1 - close),
        );
        o.rotation.y = side * 0.41 * (1 - close);
      }
      for (const m of solidMats.values())
        m.opacity = (0.64 - 0.4 * smooth(0.33, 0.55, t)) * fade;
      const power = smooth(0.18, 0.38, t) * fade;
      glow.material.uniforms.power.value = power;
      glow.material.uniforms.clock.value = t;
      runes.rotation.y = t * 1.65;
      runes.children.forEach((o) => (o.material.opacity = power * 0.94));
      if (t > 0.28 && !smoked) {
        smoked = true;
        smoke(f.x, f.z, false);
      }
    }
    if (fracture.visible) {
      const t = breakAge,
        open = smooth(0.1, 0.43, t),
        burst = smooth(0.46, 1.02, t);
      seam.visible = t < 0.2;
      crack.opacity = (1 - smooth(0.12, 0.2, t)) * 0.97;
      for (const { o, rest, angle, speed, lift, turn } of pieces) {
        const d = speed * (open * 0.86 + burst * 0.6);
        o.position.copy(rest);
        o.position.x += Math.cos(angle) * d;
        o.position.z += Math.sin(angle) * d;
        o.position.y = Math.max(
          0.12,
          rest.y +
            open * lift +
            Math.sin(burst * Math.PI) * lift -
            burst * burst * (rest.y + lift),
        );
        o.rotation.set(turn * open, turn * (open + burst), turn * burst);
        o.scale.setScalar(1 - smooth(0.52, 1.04, t));
      }
    }
    for (let i = fleeting.length - 1; i >= 0; i--) {
      const e = fleeting[i];
      e.t += dt;
      if (e.t >= e.life) remove(i);
      else e.update(e.t / e.life);
    }
  }
  reset();
  return {
    dispose() { reset(); for(const texture of [flame,scorch,star,wave,...smokes,glyphs]) texture.dispose(); },
    summon,
    shatter,
    scar, cutRibbon,
    flash,
    ripple,
    update,
    reset,
    warmup() {
      anchor.visible = fracture.visible = true;
      seam.visible = true;
    },
  };
}
