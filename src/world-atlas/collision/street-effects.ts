import type { Vec } from '../../slime/types';
import { playCue } from '../../audio/effects';

const TAU = Math.PI * 2;
const cap = 8;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
type Blast = { at: Vec; scale: number; start: number; spin: number };

// Draw soft crossing plumes in camera space. Per-instance phase avoids synchronized edges.
function plume(T: any, fire: boolean) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
     varying vec2 disk; varying vec3 tint; varying float seed;
     void main(){
       vec4 mv=modelViewMatrix*instanceMatrix[3];
       disk=position.xy;
       mv.xy+=disk*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
       seed=float(gl_InstanceID)*13.37;
       tint=instanceColor;
       gl_Position=projectionMatrix*mv;
     }`,
    fragmentShader: `
     uniform float clock; varying vec2 disk; varying vec3 tint; varying float seed;
     float hash(vec2 p){
       vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
       v+=dot(v,v.yzx+33.33);
       return fract((v.x+v.y)*v.z);
     }
     float noise(vec2 p){
       vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
     }
     void main(){
       vec2 q=disk*2.35+vec2(seed,-clock*${fire ? '3.6' : '1.2'});
       float puff=noise(q)*.54+noise(q*2.26)*.28+noise(q*5.37)*.13+noise(q*11.1)*.05;
       float r=length(disk);
       float field=.80-r+(.54-puff)*.83;
       ${
         fire
           ? `
         float heat=clamp(field*1.28+tint.g*.3-.07,0.,1.);
         vec3 rgb=mix(vec3(.95,.042,.004),vec3(1.38,.39,.012),smoothstep(.0,.45,heat));
         rgb=mix(rgb,vec3(1.65,1.25,.50),smoothstep(.37,.88,heat));
         float alpha=.88*smoothstep(-.10,.19,field)+.1*(1.-smoothstep(.62,1.,r));
       `
           : `
         vec3 rgb=tint*(.58+puff*.62+disk.y*.26)+vec3(.17,.057,.018)*max(0.,-disk.y);
         float alpha=.62*smoothstep(-.17,.39,field);
       `
       }
       gl_FragColor=vec4(rgb,alpha*(1.-smoothstep(.87,1.,r)));
       #include <colorspace_fragment>
     }`,
  });
}

// Shared pools. One draw per material, regardless of the number of vehicles in the blast.
export class StreetEffects {
  private items: Blast[] = [];
  private pool: any[] = [];
  private flash: any;
  private smoke: any;
  private spark: any;
  private bits: any;
  private tire: any;
  private ring: any;
  private tmp: any;
  private color: any;
  private light: any;
  constructor(
    private T: any,
    private scene: any,
  ) {}
  private init() {
    const T = this.T;
    this.tmp = new T.Object3D();
    this.color = new T.Color();
    const add = (geometry: any, material: any, count: number) => {
      const m = new T.InstancedMesh(geometry, material, cap * count);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
      m.userData.walkThrough = true;
      m.name = 'fx/street';
      m.count = 0;
      this.scene.add(m);
      this.pool.push(m);
      return m;
    };
    const glow = () =>
      new T.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      });
    this.flash = add(new T.PlaneGeometry(2, 2), plume(T, true), 15);
    this.flash.renderOrder = 2;
    this.spark = add(new T.OctahedronGeometry(1), glow(), 50);
    this.ring = add(new T.TorusGeometry(1, 0.012, 6, 52), glow(), 2);
    this.smoke = add(new T.PlaneGeometry(2, 2), plume(T, false), 19);
    this.smoke.renderOrder = 1;
    this.spark.renderOrder = this.ring.renderOrder = 3;
    this.bits = add(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial(), 14);
    this.tire = add(new T.TorusGeometry(0.72, 0.28, 7, 18), new T.MeshLambertMaterial({ color: 0x232536 }), 2);
    // The same light remains mounted until the district unloads to avoid shader recompiles.
    this.light = new T.PointLight(0xff8b37, 0, 10);
    this.scene.add(this.light);
  }
  burst(at: Vec, scale: number, time: number) {
    if (!this.tmp) this.init();
    if (this.items.length === cap) this.items.shift();
    this.items.push({ at, scale, start: time, spin: TAU * (time % 1) + at[0] });
    playCue('combatBreak', 0.82);
  }
  update(time: number) {
    if (!this.items.length) return;
    for (const mesh of this.pool) mesh.count = 0;
    this.items = this.items.filter((b) => time - b.start < 2.35);
    this.light.intensity = 0;
    this.smoke.material.uniforms.clock.value = this.flash.material.uniforms.clock.value = time;
    const tmp = this.tmp,
      tint = this.color;
    for (const { at, scale, start, spin } of this.items) {
      const age = Math.max(0, time - start);
      const draw = (
        mesh: any,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        color: number,
        rx = 0,
        ry = 0,
        rz = 0,
      ) => {
        tmp.position.set(at[0] + x * scale, at[1] + y * scale, at[2] + z * scale);
        tmp.rotation.set(rx, ry, rz);
        tmp.scale.set(w * scale, h * scale, d * scale);
        tmp.updateMatrix();
        mesh.setMatrixAt(mesh.count, tmp.matrix);
        mesh.setColorAt(mesh.count++, tint.setHex(color));
      };
      const flashStrength = clamp(1 - age / 0.36) ** 3;
      if (flashStrength > 0) {
        this.light.position.set(at[0], at[1] + scale * 0.75, at[2]);
        this.light.intensity = 55 * flashStrength;
      }
      // Roll from a white-hot core to overlapping orange lobes, then to rising soot.
      if (age < 0.77)
        for (let i = 0; i < 15; i++) {
          const a = spin + i * 2.4,
            t = clamp((age - (i % 4) * 0.028) / (0.48 + (i % 3) * 0.104));
          if (t >= 1 || (!t && i !== 0)) continue;
          const r = i === 0 ? 0 : (0.46 + 0.12 * (i % 5)) * (1 - Math.exp(-9 * t));
          const size =
            (i === 0 ? 1.21 : 0.49 + 0.072 * (i % 5)) * (0.45 + Math.sin(Math.sqrt(t) * Math.PI)) * (1 - t * t);
          const c =
            i === 0 ? 0xfff8cf : t > 0.63 ? 0xcf3520 : i % 3 === 0 ? 0xffd34d : i % 3 === 1 ? 0xff7918 : 0xff4626;
          draw(
            this.flash,
            Math.cos(a) * r,
            0.08 + t * (1 + (i % 4) * 0.56),
            Math.sin(a) * r,
            size,
            size * 1.13,
            size,
            c,
          );
        }
      if (age < 0.6)
        for (let j = 0; j < 2; j++) {
          const t = clamp((age - j * 0.076) / 0.52);
          if (t <= 0 || t >= 1) continue;
          const r = 0.52 + 3.8 * (1 - (1 - t) ** 2);
          const fade = clamp((1 - t) * 1.55);
          draw(
            this.ring,
            0,
            -0.14 + j * 0.42 + t * 0.39,
            0,
            r,
            r,
            r * 0.62,
            j ? 0xff9630 : 0xffef97,
            Math.PI * 0.5 + j * 0.12,
            0,
            spin,
          );
          this.ring.setColorAt(this.ring.count - 1, tint.multiplyScalar(fade));
        }
      if (age < 1.12)
        for (let i = 0; i < 50; i++) {
          const t = age / (0.48 + (i % 7) * 0.105);
          if (t >= 1) continue;
          const a = spin + 2.4 * i,
            h = (i % 6) * 0.48 + 0.42;
          const r = (2.25 + (i % 9) * 0.57) * t;
          const thick = 0.036 * (1 - t) + 0.009;
          draw(
            this.spark,
            Math.cos(a) * r,
            0.35 + 4 * h * t * (1 - t) - 0.36 * t,
            Math.sin(a) * r,
            thick,
            (0.24 + 0.16 * (i % 3)) * (1 - t),
            thick,
            i % 2 ? 0xffd84a : 0xff7734,
            0,
            -a,
            -Math.atan2(2.7, 4 * h * (1 - 2 * t)),
          );
        }
      for (let i = 0; i < 19; i++) {
        const t = (age - 0.17 - (i % 6) * 0.066) / (1.14 + (i % 5) * 0.17);
        if (t <= 0 || t >= 1) continue;
        const a = spin + i * 2.4 + t * 0.7,
          r = (0.36 + (i % 4) * 0.27) * (0.7 + t),
          s = (0.47 + (i % 5) * 0.093) * Math.sin(Math.sqrt(t) * Math.PI);
        draw(
          this.smoke,
          Math.cos(a) * r + t * t * 0.78,
          -0.26 + t * (2.5 + (i % 4) * 0.88),
          Math.sin(a) * r,
          s,
          s * 1.11,
          s,
          t < 0.35 ? 0x614d4c : t < 0.62 ? 0x736c76 : 0xa9a3ae,
          t,
          a,
          t * 1.5,
        );
      }
      // Cosmetic panels and spinning tyres follow short arcs. None are physical obstacles.
      for (let i = 0; i < 16; i++) {
        const t = age / (1.05 + (i % 4) * 0.17);
        if (t >= 1) continue;
        const a = spin + 2.4 * i,
          r = (1.44 + (i % 6) * 0.37) * Math.min(1, t * 1.28);
        const s = clamp((1 - t) * 4);
        const y = Math.max(-0.37, ((i % 5) * 0.56 + 1.6) * 4 * t * (1 - t) - t * 0.84);
        if (i < 2)
          draw(
            this.tire,
            Math.cos(a) * r,
            y,
            Math.sin(a) * r,
            0.27 * s,
            0.27 * s,
            0.27 * s,
            0xffffff,
            a + t * 8,
            t * 13,
            a,
          );
        else
          draw(
            this.bits,
            Math.cos(a) * r,
            y,
            Math.sin(a) * r,
            0.24 * s,
            0.095 * s,
            0.39 * s,
            [0xffba4d, 0x303343, 0xb6ccda, 0xd74932][i % 4],
            t * 11,
            a + t * 6,
            t * 14,
          );
      }
    }
    for (const m of this.pool) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  dispose() {
    for (const m of this.pool) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
      m.dispose();
    }
    this.light?.removeFromParent();
    this.light?.dispose();
    this.items.length = this.pool.length = 0;
  }
}
