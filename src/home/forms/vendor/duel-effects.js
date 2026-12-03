import * as T from "three";
import { sigil, TAU } from "./shared.js";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";

export function fighterTrails(scene, actor) {
  const blade = actor.getObjectByName("BellfallSword"),
    tip = new T.Vector3(),
    heel = new T.Vector3();
  const count = 12,
    coords = new Float32Array(count * 6),
    shade = new Float32Array(count * 6),
    indices = [];
  for (let i = 0; i < count; i++) {
    const f = (1 - i / count) ** 1.6;
    shade.set(
      [1.6 * f, 1.32 * f, 0.78 * f, 0.28 * f, 0.46 * f, 0.56 * f],
      i * 6,
    );
    if (i < count - 1) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.BufferAttribute(coords, 3).setUsage(T.DynamicDrawUsage),
  );
  geo.setAttribute("color", new T.BufferAttribute(shade, 3));
  geo.setIndex(indices);
  const trail = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  trail.frustumCulled = false;
  scene.add(trail);
  let valid = 0,
    lastAction = null,
    clock = 0;
  const echoes = Array.from({ length: 3 }, () => {
    const clone = cloneSkeleton(actor),
      pairs = [],
      mat = new T.MeshBasicMaterial({
        color: 0x8cd9ef,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
    clone.traverse((o) => {
      if (o.isBone) pairs.push([o, actor.getObjectByName(o.name)]);
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = false;
        o.material = mat;
        o.visible = !o.name.endsWith("_ink");
      }
    });
    clone.visible = false;
    scene.add(clone);
    return { clone, mat, pairs, life: 0 };
  });
  function reset() {
    valid = 0;
    trail.visible = false;
    clock = 0;
    lastAction = null;
    for (const e of echoes) {
      e.life = 0;
      e.clone.visible = false;
    }
  }
  function update(dt, a) {
    if (a !== lastAction) {
      valid = 0;
      clock = 0;
      lastAction = a;
    }
    if (a && a.name !== "dodge" && a.t < a.duration * 0.82) {
      blade.updateWorldMatrix(true, false);
      tip.set(0, 0, 1.081).applyMatrix4(blade.matrixWorld);
      heel.set(0, 0, 0.24).applyMatrix4(blade.matrixWorld);
      coords.copyWithin(6, 0, (count - 1) * 6);
      tip.toArray(coords, 0);
      heel.toArray(coords, 3);
      valid = Math.min(valid + 1, count);
      trail.geometry.attributes.position.needsUpdate = true;
      trail.geometry.setDrawRange(0, Math.max(0, valid - 1) * 6);
      trail.visible = valid > 1;
    } else trail.visible = false;
    if (
      a &&
      (a.name === "dodge" || a.name === "skill") &&
      a.t < (a.path ? 0.73 : 0.25)
    ) {
      clock -= dt;
      if (clock <= 0) {
        clock = 0.067;
        const e = echoes.reduce((x, y) => (x.life < y.life ? x : y));
        e.life = 0.17;
        e.clone.visible = true;
        e.clone.position.copy(actor.position);
        e.clone.quaternion.copy(actor.quaternion);
        for (const [copy, bone] of e.pairs)
          copy.quaternion.copy(bone.quaternion);
      }
    }
    for (const e of echoes)
      if (e.life > 0) {
        e.life = Math.max(0, e.life - dt);
        e.mat.opacity = 0.25 * (e.life / 0.17) ** 1.4;
        e.clone.visible = e.life > 0;
      }
  }
  reset();
  return { reset, update };
}

// Opaque enamel edges keep the star readable against bright grass and sky.
function compassRose(){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const c=canvas.getContext("2d");
  c.translate(192,192);
  c.lineJoin="round";
  for(let i=0;i<8;i++){
    c.rotate(Math.PI/4);
    const length=i%2?173:103;
    c.beginPath();c.moveTo(0,-length);c.lineTo(18,-46);c.lineTo(0,-12);c.lineTo(-18,-46);c.closePath();
    c.strokeStyle=i%2?"#bc7026":"#2762ac";c.lineWidth=7;c.stroke();
    c.fillStyle=i%2?"#ffd668":"#72dbff";c.fill();
    c.beginPath();c.moveTo(0,-length);c.lineTo(0,-12);c.lineTo(-18,-46);c.fillStyle="#fffce0";c.fill();
    c.beginPath();c.arc(0,0,81,.08,.66);c.strokeStyle="#ffe599";c.lineWidth=4;c.stroke();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export function createEffects(scene) {
  let compass;
  const basic = {
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  };
  const effects = [],
    loader = new T.TextureLoader(),
    glint = loader.load("/forms/blade-glint.png");
  const arcMap = loader.load("/forms/prism-arc.png");
  const ward = new T.Mesh(
    new T.SphereGeometry(1.12, 40, 22),
    new T.ShaderMaterial({
      ...basic,
      uniforms: {
        strength: { value: 0.28 },
        tint: { value: new T.Color(0xffc878) },
      },
      vertexShader: `varying vec3 n,v;varying vec2 tex;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);n=normalize(normalMatrix*normal);tex=uv;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 n,v;varying vec2 tex;uniform float strength;uniform vec3 tint;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.8);float lines=pow(max(0.,cos(tex.y*81.68)),42.)*.19;gl_FragColor=vec4(tint,(rim+lines)*strength);}`,
    }),
  );
  scene.add(ward);
  ward.scale.set(1, 1.12, 1);
  const seal = new T.Mesh(
    new T.PlaneGeometry(2.9, 2.9),
    new T.MeshBasicMaterial({
      ...basic,
      map: sigil(),
      color: 0xffb969,
      opacity: 0.52,
    }),
  );
  seal.rotation.x = -Math.PI / 2;
  scene.add(seal);
  const tell = new T.Mesh(
    new T.RingGeometry(3.25, 3.35, 128),
    new T.MeshBasicMaterial({ ...basic, color: 0xff7158 }),
  );
  tell.rotation.x = -Math.PI / 2;
  scene.add(tell);
  const countdown = tell.clone();
  countdown.material = tell.material.clone();
  scene.add(countdown);
  function effect(o, life, update, disposeGeo = true) {
    scene.add(o);
    effects.push({ o, t: 0, life, update, disposeGeo });
    return o;
  }
  function ring(x, z, size, color) {
    const o = new T.Mesh(
      new T.RingGeometry(0.85, 1, 90),
      new T.MeshBasicMaterial({ ...basic, color }),
    );
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, 0.055, z);
    effect(o, 0.38, (u) => {
      o.scale.setScalar(0.25 + size * (1 - (1 - u) ** 2));
      o.material.opacity = (1 - u) ** 1.3;
    });
  }
  const shard = new T.OctahedronGeometry(1, 0);
  function burst(x, z, color, strong) {
    const center = new T.Vector3(x, 1.12, z);
    for (let i = 0; i < (strong ? 27 : 14); i++) {
      const dir = new T.Vector3(
        Math.random() - 0.5,
        Math.random() * 0.75 - 0.22,
        Math.random() - 0.5,
      ).normalize();
      const o = new T.Mesh(
        shard,
        new T.MeshBasicMaterial({ ...basic, color: i % 3 ? color : 0xfff1c8 }),
      );
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      const dist = (0.4 + Math.random()) * (strong ? 2 : 1.1),
        length = 0.09 + Math.random() * 0.22;
      effect(
        o,
        0.16 + Math.random() * 0.21,
        (u) => {
          o.position
            .copy(center)
            .addScaledVector(dir, dist * (1 - (1 - u) ** 2));
          o.position.y -= 0.22 * u * u;
          o.scale.set(0.015 * (1 - u), length * (1 - u), 0.015 * (1 - u));
          o.material.opacity = 1 - u;
        },
        false,
      );
    }
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: glint,
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    o.position.copy(center);
    effect(
      o,
      0.19,
      (u) => {
        o.scale.set((strong ? 3.2 : 2.3) * (1 - u), 1.8 * (1 - u), 1);
        o.material.opacity = 1 - u;
      },
      false,
    );
  }
  // A single impact opens into a two-tone compass rose. All pieces share the
  // existing glint, sigil and shard assets and expire with the normal effect pool.
  function starfall(p) {
    const x=p.x+1.44*Math.sin(p.yaw),z=p.z+1.44*Math.cos(p.yaw);
    const gold=0xffc04c,ice=0x51cfff;
    const star=new T.Sprite(new T.SpriteMaterial({
      map:compass??=compassRose(),transparent:true,depthWrite:false,toneMapped:false,
    }));
    star.position.set(x,1.07,z);
    effect(star,.59,u=>{
      star.scale.setScalar(.24+1.64*(1-(1-u)**6));
      star.material.rotation=.58*(1-u)**4+Math.PI/8;
      star.material.opacity=1-u*u;
    },false);
    const dial=seal.clone();
    dial.name="Starfall";dial.visible=true;
    dial.material=seal.material.clone();
    dial.material.color.set(gold);
    dial.position.set(x,.067,z);
    effect(dial,.72,u=>{
      dial.rotation.z=p.yaw+.65*u;
      dial.scale.setScalar(.34+.76*(1-(1-u)**4));
      dial.material.opacity=.86*(1-u*u);
    },false);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6+Math.PI/12,major=i%3===0;
      const dir=new T.Vector3(Math.cos(a),Math.sin(a)*.66,.18).normalize();
      dir.applyAxisAngle(new T.Vector3(0,1,0),p.yaw);
      const ray=new T.Mesh(shard,new T.MeshBasicMaterial({...basic,color:i%2?ice:gold}));
      ray.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
      effect(ray,.48+.06*(i%3),u=>{
        const open=1-(1-u)**4,fade=1-u*u;
        ray.position.set(x,1.04,z).addScaledVector(dir,.12+open*(major?1.23:.82));
        ray.scale.set(.075*fade,(major?.86:.36)*open*fade,.046*fade);
        ray.material.opacity=fade;
      },false);
    }
    burst(x,z,ice,true);
    ring(x,z,1.64,gold);
  }
  function sweep(p, name) {
    if(name==="slash4"){
      starfall(p);
      sweep(p,"sunArc");
      sweep(p,"moonArc");
      return;
    }
    if(name==="slash3"){
      const streak=new T.Mesh(shard,new T.MeshBasicMaterial({...basic,color:0xb6f5ff}));
      streak.rotation.set(0,p.yaw,0);streak.rotateX(Math.PI/2);
      effect(streak,.24,u=>{
        const d=.6+1.42*(1-(1-u)**3);
        streak.position.set(p.x+d*Math.sin(p.yaw),.96,p.z+d*Math.cos(p.yaw));
        streak.scale.set(.09*(1-u),.96-.46*u,.06*(1-u));
        streak.material.opacity=1-u;
      },false);
      return;
    }
    const finale=name==="sunArc"||name==="moonArc";
    const special = name === "skill",
      heavy = name === "heavy"||finale,
      reverse = name === "slash2"||name==="moonArc";
    const r = special ? 2.4 : heavy ? 1.96 : 1.65,
      positions = [],
      uv = [],
      idx = [];
    for (let i = 0; i <= 48; i++) {
      const u = i / 48,
        angle = (u - 0.5) * (heavy ? 4.9 : 3.7) * (reverse ? -1 : 1);
      const width =
        0.02 + Math.sin(u * Math.PI) ** 0.7 * (special ? 0.41 : 0.24);
      for (const k of [0, 1]) {
        const radius = r - width * k;
        positions.push(
          Math.sin(angle) * radius,
          0.92 + (u - 0.5) * (reverse ? -1.1 : 0.81) + k * 0.055,
          Math.cos(angle) * radius,
        );
        uv.push(u, k);
      }
      if (i < 48) {
        const n = i * 2;
        idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const o = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        ...basic,
        map: arcMap,
        color: finale ? (reverse?0x54caff:0xffbd45) : special ? 0xa1faff : 0xffdeb0,
        opacity: 1,
      }),
    );
    o.position.set(p.x, 0.05, p.z);
    o.rotation.y = p.yaw;
    if(finale)o.rotation.z=reverse?-.48:.48;
    effect(o, finale ? .46 : special ? 0.34 : 0.23, (u) => {
      o.rotation.y = p.yaw + (u - 0.4) * (reverse ? -1 : 1) * 0.9;
      o.material.opacity = 1 - u * u;
      o.scale.setScalar(0.88 + 0.22 * u);
      geo.setDrawRange(0, Math.max(6, Math.ceil(Math.min(1, u * 5) * 48) * 6));
    });
  }
  function remove(i) {
    const { o, disposeGeo } = effects[i];
    scene.remove(o);
    o.material.dispose();
    if (disposeGeo) o.geometry.dispose();
    effects.splice(i, 1);
  }
  return {
    dispose() { this.reset(); shard.dispose(); glint.dispose(); arcMap.dispose(); compass?.dispose(); },
    sweep,
    burst,
    ring,
    reset() {
      for (let i = effects.length - 1; i >= 0; i--) remove(i);
    },
    update(dt, s) {
      const f = s.foe;
      ward.position.set(f.x, 1, f.z);
      ward.visible = !s.ultimate && !f.broken && !f.recover && f.hp > 0;
      ward.material.uniforms.strength.value =
        0.15 +
        0.025 * Math.sin(s.time * 3) +
        f.recoil * 2.5 +
        (f.windup ? 0.42 : 0);
      seal.visible = !s.ultimate && f.hp > 0;
      seal.position.set(f.x, 0.024, f.z);
      seal.rotation.z = s.time * 0.1;
      seal.material.opacity = f.broken ? 0.13 : 0.43;
      tell.visible = f.windup > 0;
      tell.position.set(f.x, 0.042, f.z);
      tell.material.opacity =
        0.46 + 0.48 * (0.5 + 0.5 * Math.cos(f.windup * 35));
      countdown.visible = tell.visible;
      countdown.position.copy(tell.position);
      countdown.position.y += 0.008;
      countdown.scale.setScalar(0.16 + (0.84 * f.windup) / 0.74);
      countdown.material.opacity = 0.72;
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i];
        e.t += dt;
        if (e.t >= e.life) remove(i);
        else e.update(e.t / e.life);
      }
    },
  };
}

export function duelAudio(getOutput) {
  let ctx,
    noise,
    muted = false;
  function unlock() {
    if (!ctx) {
      ctx = new AudioContext();
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.45, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  function tone(hz, end, time, vol, type = "sine", delay = 0) {
    const start = ctx.currentTime + delay,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz, start);
    o.frequency.exponentialRampToValueAtTime(end, start + time);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, start + time);
    o.connect(g).connect(getOutput(ctx));
    o.start(start);
    o.stop(start + time);
  }
  function hiss(hz, end, time, vol) {
    const o = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      t = ctx.currentTime;
    o.buffer = noise;
    f.type = "bandpass";
    f.Q.value = 0.8;
    f.frequency.setValueAtTime(hz, t);
    f.frequency.exponentialRampToValueAtTime(end, t + time);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(f).connect(g).connect(getOutput(ctx));
    o.start();
    o.stop(t + time);
  }
  function play(e, florolo = false) {
    if (!ctx || muted) return;
    if(e.type==="enemyCharge" || e.type==="enemyRelease"){
      const wind=e.type==="enemyCharge",i=e.index||0;
      const pitches={thorn:[7],lily:[-5],crescent:[3,0],feather:[7,3],string:[2],current:[5,-5],bud:[0,3,7],moth:[8,5],eclipse:[3,-2],lotus:[0,3,-5],
        blade:[0],lance:[7],mirror:[4],cross:[5,0],saber:[2,7],prism:[9],wheel:[7,4],star:[12,7],comet:[4,0],sun:[0,5,7],
        needle:[0,2,7],ridge:[-5],bell:[0],flake:[7,12],wall:[2,-3],shard:[9],cage:[0,7],fault:[0,2,4,7],fin:[-7,0],crown:[-5,2,-12]};
      const beat=2**((pitches[e.move.motif]?.[i]||0)/12);
      if(e.element==="florolo"){
        tone(174*beat,(wind?147:110)*beat,wind?.38:.32,.077,"triangle");
        tone(349*beat,(wind?294:348)*beat,.38,.042,"sine",.045);
      }else if(e.element==="phoebe"){
        [1,1.5,2,2.5].forEach((ratio,j)=>{
          const f=196*beat*ratio;tone(f,f,wind?.36:.72,.038/(1+j*.39),"sine",j*.023);
        });
        tone(wind?480:770,wind?720:560,.24,.046,"triangle");
        hiss(wind?1900:4400,1250,.17,.085);
      }else{
        [1245,1865,2330].forEach((f,i)=>tone(f*beat,f*beat*(wind?1.04:.88),.21+i*.035,.034,"sine",i*.023));
        if(!wind) hiss(4800,1700,.14,.083);
      }
      return;
    }

    if (florolo && e.type === "scoreBeat") {
      const scale = [293.66,349.23,440,523.25,587.33];
      const step = e.name.startsWith("slash") ? Number(e.name.at(-1))-1 : e.index;
      const pitch = scale[step % scale.length];
      const chord = e.finale ? [1,1.2,1.5,2] : e.name === "heavy" ? [1,1.2,1.5,2].slice(0,1+e.voices) : [1];
      chord.forEach((ratio,i)=>{
        const hz = pitch*ratio;
        tone(hz,hz*.998,.48,.061,"triangle",i*.024);
        tone(hz*2,hz*2,.29,.025,"sine",i*.024+.008);
      });
      if(e.finale) tone(146.83,146.83,.83,.10,"sine");
      return;
    }
    if (florolo && e.type === "move") {
      if (e.name === "ultimate") tone(146.83,220,.5,.074,"sine");
      else if(e.name === "dodge") hiss(1900,700,.16,.07);
      else tone(587.33,880,.14,.027,"sine");
      return;
    }
    if (e.type === "move") {
      hiss(
        e.name === "dodge" ? 1000 : e.name === "heavy" ? 1700 : 3200,
        480,
        e.name === "heavy" ? 0.26 : 0.19,
        0.23,
      );
      if (e.name === "skill") tone(240, 780, 0.25, 0.08);
      if (e.name === "slash4") {
        tone(165,64,.32,.12,"triangle",.22);
        tone(988,986,.43,.055,"sine",.31);
        tone(1480,1476,.51,.035,"sine",.34);
      }
      return;
    }
    if (e.type === "cut") {
      hiss(2200 + e.index * 520, 680, 0.1, 0.16);
      return;
    }
    if (e.type === "block" || e.type === "break") {
      for (const [f, v] of [
        [610, 0.1],
        [971, 0.06],
        [1560, 0.035],
      ])
        tone(
          f,
          f * 0.96,
          e.type === "break" ? 0.55 : 0.24,
          e.flurry ? v * 0.65 : v,
        );
      hiss(4700, 1200, 0.12, 0.21);
    }
    if (
      (e.type === "hit" || e.type === "block") &&
      (e.name === "heavy" || e.name === "slash3")
    )
      tone(107, 41, 0.19, 0.16, "triangle");
    if (e.type === "break") {
      tone(226, 170, 0.42, 0.12, "triangle");
      tone(840, 410, 0.23, 0.04, "sine", 0.035);
    }
    if (["hit", "hurt", "break", "wave"].includes(e.type)) {
      tone(125, 36, 0.19, 0.16);
      hiss(2100, 160, 0.19, 0.29);
    }
    if (e.type === "warning") {
      tone(380, 470, 0.22, 0.09);
      tone(560, 660, 0.18, 0.08, "sine", 0.25);
    }
    if (e.type === "perfect" || e.type === "won") {
      tone(690, 820, 0.25, 0.07);
      tone(1010, 1180, 0.3, 0.05, "sine", 0.09);
    }
  }
  return {
    unlock,
    play,
    dispose() { ctx?.close().catch(()=>{}); },
    toggle() {
      muted = !muted;
      return muted;
    },
  };
}
