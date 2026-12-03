import * as T from "three";
import { sigil } from "./shared.js";
import { spells } from "./guardian-combat.js";

export function guardianEffects(scene) {
  const loader = new T.TextureLoader(),
    sealMap = sigil(),
    spark = loader.load("/forms/blade-glint.png");
  const fire = loader.load("/forms/bell-flame.png");
  const plus = {
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  };
  const gold = new T.Color(1.85, 0.63, 0.07),
    white = new T.Color(1.75, 1.3, 0.62);
  const sharedGlint = new T.SpriteMaterial({
    ...plus,
    map: spark,
    color: white,
  });
  const amber = new T.MeshBasicMaterial({ ...plus, color: gold });
  const pearl = new T.MeshBasicMaterial({ ...plus, color: white });
  const frost = new T.MeshBasicMaterial({ ...plus, color: 0x65dfff });
  const floorMat = new T.MeshBasicMaterial({
    ...plus,
    map: sealMap,
    color: gold,
  });
  const fireMat = new T.MeshBasicMaterial({
    ...plus,
    map: fire,
    color: gold,
    opacity: 0.84,
  });
  const jewel = new T.OctahedronGeometry(1);
  const flat = new T.PlaneGeometry(2, 2);
  const orbit = new T.TorusGeometry(1, 0.025, 6, 64);
  const shell = new T.LatheGeometry(
    [
      [1, 0.03],
      [1.04, 0.11],
      [0.88, 0.25],
      [0.78, 0.97],
      [0.55, 1.28],
      [0.26, 1.48],
      [0.1, 1.69],
    ].map(([x, y]) => new T.Vector2(x, y)),
    48,
  );
  const active = new Map();
  function mesh(parent, geo, mat) {
    const o = new T.Mesh(geo, mat);
    parent.add(o);
    return o;
  }
  function glint(parent) {
    const o = new T.Sprite(sharedGlint);
    parent.add(o);
    return o;
  }
  function make(h) {
    const o = new T.Group();
    scene.add(o);
    if(h.kind==="pulse"){
      for(const mat of [pearl,amber]){
        const ring=mesh(o,orbit,mat);
        ring.rotation.x=Math.PI/2;
      }
      for(let i=0;i<12;i++){
        const bead=mesh(o,jewel,pearl),a=i*Math.PI/6;
        bead.position.set(Math.sin(a),0,Math.cos(a));bead.scale.set(.018,.15,.018);
      }
    }else if (h.kind === "bolt") {
      o.name="FrostBolt";
      const tip = mesh(o, jewel, pearl);
      tip.scale.set(0.095, 0.095, 0.39);
      if(h.name==="slash4"){
        tip.scale.multiplyScalar(1.55);
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3,crystal=mesh(o,jewel,frost);
          crystal.position.set(.23*Math.cos(a),.23*Math.sin(a),-.18);
          crystal.scale.set(.06,.06,.29);
        }
      }
      glint(o).scale.setScalar(0.68);
      for (const sign of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= 18; i++) {
          const u = i / 18,
            a = u * 5 + sign * 1.57;
          pts.push(
            new T.Vector3(
              Math.cos(a) * 0.13 * (1 - u),
              Math.sin(a) * 0.13 * (1 - u),
              -0.05 - u * 1.21,
            ),
          );
        }
        const ribbon = new T.TubeGeometry(
          new T.CatmullRomCurve3(pts),
          18,
          0.021,
          4,
          false,
        );
        mesh(o, ribbon, amber).userData.transientGeometry = true;
      }
    } else {
      const glyph = mesh(o, flat, floorMat);
      glyph.rotation.x = -Math.PI / 2;
      const edge = mesh(o, orbit, pearl);
      edge.rotation.x = Math.PI / 2;
      const bell = mesh(o, shell, fireMat);
      const rim = mesh(bell, orbit, amber);
      rim.rotation.x = Math.PI / 2;
      glint(bell).position.y = 1.4;
    }
    return o;
  }
  const charge = new T.Group(),
    halo = mesh(charge, orbit, amber),
    star = glint(charge);
  scene.add(charge);
  charge.name="FrostCharge";
  const crown=mesh(charge,orbit,frost);
  charge.visible = false;
  function drop(h, o) {
    scene.remove(o);
    o.traverse((n) => {
      if (n.userData.transientGeometry) n.geometry.dispose();
    });
    active.delete(h);
  }
  function update(s) {
    const r = s.ranged;
    charge.visible = !!r.cast && !!s.focus;
    if (charge.visible) {
      const u = Math.min(1, r.cast.t / spells[r.cast.name].wind);
      charge.position.copy(s.focus);
      crown.visible=r.cast.name==="slash4";
      crown.rotation.set(-.6,s.time*3,0);
      crown.scale.setScalar(.44-.19*u);
      halo.rotation.set(1.0, s.time * 4, s.time * 5);
      halo.scale.setScalar(0.16 + 0.28 * u);
      star.scale.setScalar(0.25 + u * 0.97);
    }
    for (const [h, o] of active) if (!r.hazards.includes(h)) drop(h, o);
    for (const h of r.hazards) {
      let o = active.get(h);
      if (!o) {
        o = make(h);
        if(h.kind==="bolt"&&s.focus)o.userData.launch=s.focus.clone();
        active.set(h, o);
      }
      const height=(h.y??s.groundY??0)-(s.groundY??0);
      if(h.kind==="pulse"){
        o.visible=h.t>=0;
        const radius=Math.max(.02,h.t*h.spec.speed);
        o.position.set(h.x,height+.18,h.z);o.scale.set(radius,1,radius);o.rotation.y=h.t*2.2;
        o.children[1].position.y=.29;o.children[1].scale.setScalar(.965);
      }else if (h.kind === "bolt") {
        o.position.set(h.x, height+1.06, h.z);
        // Leave the crystal once, then merge into the existing collision path.
        // Never drag an airborne bolt along with the next wrist gesture.
        const launch=o.userData.launch;
        if(launch&&h.t<.13)o.position.lerp(launch,(1-h.t/.13)**2);
        else delete o.userData.launch;
        o.scale.setScalar(.12+.88*Math.min(1,h.t/.09));
        o.rotation.set(0, h.yaw, h.t * 8, "YXZ");
      } else {
        const u = Math.min(1, h.t / h.delay),
          rad = h.spec.radius;
        o.position.set(h.x, height+0.045, h.z);
        const [glyph, edge, bell] = o.children;
        glyph.scale.setScalar(rad);
        glyph.rotation.z = s.time * 0.87;
        edge.scale.setScalar(rad * (1 - 0.86 * u));
        bell.position.y = 0.15 + 3.7 * (1 - u * u);
        bell.rotation.y = s.time * 2.3;
        bell.scale.setScalar(0.22 + 0.76 * u);
      }
    }
  }
  return {
    update,
    dispose() { this.reset(); for(const r of [sealMap,spark,fire,sharedGlint,amber,pearl,frost,floorMat,fireMat,jewel,flat,orbit,shell])r.dispose(); },
    reset() {
      for (const [h, o] of active) drop(h, o);
      charge.visible = false;
    },
  };
}
