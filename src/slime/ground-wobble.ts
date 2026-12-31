import {clamp, smooth, type FrameInput, type Vec, type Wobble} from './types';

/** A driven spring for each shear axis and one for compression. The two body
 * builders share the 60 Hz motion clock, including when a mesh frame is skipped. */
class Spring {
  value = 0;
  speed = 0;

  step(dt:number, target:number, kick:number, omega:number) {
    this.speed += ((target - this.value) * omega * omega - .62 * omega * this.speed) * dt + kick;
    this.value += this.speed * dt;
  }

  reset() { this.value = this.speed = 0; }
}

export class GroundWobble {
  private x = new Spring();
  private z = new Spring();
  private stretch = new Spring();
  private phase = 0;
  private vx = 0;
  private vz = 0;
  private weight = 0;

  reset() {
    this.x.reset(); this.z.reset(); this.stretch.reset();
    this.phase = this.vx = this.vz = this.weight = 0;
  }

  step(dt:number, input:FrameInput) {
    if (!input.grounded || input.cling || input.ridePlane || input.deckAttached || input.submerged ||
        input.dewWater || input.waterNormal || input.spread >= .2 || (input.glideAmount ?? 0) > .01) {
      this.reset();
      return;
    }
    const [vx,,vz] = input.velocity;
    const speed = Math.hypot(vx,vz);
    // Cap impulses from dashes. A change of direction drives the crown towards
    // the old velocity, even when the speed itself has not changed.
    const limit = Math.min(1, 6.4 / Math.max(speed,.001));
    const dx = vx*limit - this.vx, dz = vz*limit - this.vz;
    this.vx = vx*limit; this.vz = vz*limit;
    const run = clamp((speed-3.3)/3.1, 0, 1);
    const drive = Math.min(1, Math.max(0, speed-.08)/3.22) * (1+.22*run);
    const forward = drive / Math.max(speed,.001);
    this.phase += dt * Math.min(1, speed/1.4) * (5.3 + .54*Math.min(speed,6.4));
    const p = this.phase;
    // The mass rolls across the base more slowly than it compresses. Vary
    // the relative phase so consecutive swells don't look like rigid steps.
    const roll = .064*Math.sin(p) + .012*Math.sin(1.47*p);
    const surge = .023*Math.sin(2*p-.7);
    const pulse = -.093*Math.cos(2*p) + .014*Math.sin(2.7*p);
    this.x.step(dt, forward*(vz*roll + vx*surge), -.50*dx, 15);
    this.z.step(dt, forward*(vz*surge - vx*roll), -.50*dz, 15);
    this.stretch.step(dt, drive*pulse, -.52*Math.hypot(dx,dz), 19);

    // A jump's own compression, held poses and flattening take priority.
    const landing = input.dewLanding;
    const recovery = landing && landing.speed>1.2 ? smooth((landing.age-.21)/.15) : 1;
    this.weight = input.pose.active ? 0 : recovery * (1-smooth(input.spread/.2))
      * (1-smooth(Math.max(input.impact, input.jumpStretch ?? 0)/.18));
  }

  /** Apply once to the extracted main surface. Never feed the visual strain
   * into particle radii, jump charge, collision, or a detached projectile. */
  deform(positions:Float32Array, normals:Float32Array, slots:Float32Array, count:number,
         center:Vec, floor:number):Wobble|undefined {
    if (!this.weight || !count) return;
    const amount = Math.hypot(this.x.value,this.z.value);
    const gain = this.weight / Math.sqrt(1+(amount/.16)**2);
    const x = this.x.value*gain, z = this.z.value*gain;
    const stretch = .19*this.weight*Math.tanh(this.stretch.value/.19);
    if (Math.abs(x)+Math.abs(z)+Math.abs(stretch)<.0001) return;

    // Integrating a smoothstep over the lower 10 cm pins both the sole and
    // its tangent. Scale each horizontal slice by 1/sqrt(dY/dy) to preserve
    // volume. The crown can keep moving while the lower rim stays planted.
    const heel = .10, height = .38;
    for (let i=0,j=0; i<count && slots[i]===0; i++,j+=3) {
      const h = positions[j+1]-floor;
      if (h<=0) continue;
      const t = Math.min(1,h/heel), u = Math.min(1,h/height);
      const dy = 1+stretch*t*t*(3-2*t);
      const width = 1/Math.sqrt(dy);
      const bend = u*u*(3-2*u);
      const rx = positions[j]-center[0], rz = positions[j+2]-center[2];
      positions[j] += rx*(width-1) + x*bend;
      positions[j+1] += stretch*(h>=heel ? h-heel*.5 : heel*t*t*t*(1-.5*t));
      positions[j+2] += rz*(width-1) + z*bend;

      // Inverse transpose of the same deformation keeps highlights on the
      // bending surface, including duplicated corners of the marching mesh.
      const dw = -3*stretch*t*(1-t)*width/(heel*dy);
      const db = 6*u*(1-u)/height;
      const nx = normals[j], nz = normals[j+2];
      const ny = (normals[j+1]*width - nx*(rx*dw+x*db) - nz*(rz*dw+z*db))/dy;
      const inv = 1/Math.sqrt(nx*nx+ny*ny+nz*nz || 1);
      normals[j]=nx*inv; normals[j+1]=ny*inv; normals[j+2]=nz*inv;
    }
    return {x,z,stretch};
  }
}
