import {createPortalSculpture} from './portal-art';
import {silk} from './lantern-light';
import {buildTimePortalFrame, landmarkBronze} from './plaza-art';
import type {MeshStandardMaterial} from 'three';
import {gatePalette, type Gate} from '../game/mode-gates';
import {Vec} from '../slime/types';
import {PortalSlot} from './layout';
import {
  attachPortalWindow,
  calibratePortalColors,
  createPortalArchRibbons,
  createPortalFloorAura,
  createPortalMembraneMaterial,
  PORTAL_ARCH_H,
  PORTAL_ARCH_W,
  PORTAL_BASE,
  PORTAL_STEP_TOP,
  type PortalVfxUniforms,
} from './portal-vfx';

/** Two story arches and four mode arches, all facing the lectern. */
export class TimePortal {
  readonly group: any;
  gate: Gate | null = null;
  hover = 0;
  private open = 0;
  private disc: any;
  private ribbon: any;
  private floorAura: any;
  private uniforms: PortalVfxUniforms;
  private sculpture: ReturnType<typeof createPortalSculpture>;
  private inlay: MeshStandardMaterial;
  private lamps: any[] = [];

  get openLevel() { return this.open; }
  get rimColor() { return this.uniforms.uRim.value; }

  constructor(ctx: any, readonly slot: PortalSlot) {
    const T = ctx.THREE;
    const g = this.group = new T.Group();
    g.name = `time-portal-${slot.slot}`;
    g.userData.skipHeightBake = true;
    g.position.fromArray(slot.position);
    g.rotation.y = slot.yaw;

    const frame = buildTimePortalFrame(slot.slot);
    this.inlay = frame.inlay;
    g.add(frame.root);
    const lampGlass = silk(0xffd596);
    const lantern = new T.CylinderGeometry(.092, .109, .245, 6);
    for (const side of [-1, 1]) {
      const pivot = new T.Group();
      pivot.position.set(side * 1.44, 4.186, .265);
      const cord = new T.Mesh(new T.CylinderGeometry(.012,.012,.148,6), landmarkBronze);
      cord.position.y = -.071;
      const cap = new T.Mesh(new T.CylinderGeometry(.071,.136,.067,6), landmarkBronze);
      cap.position.y = -.177;
      const paper = new T.Mesh(lantern, lampGlass);
      paper.position.y = -.324;
      const base = new T.Mesh(new T.CylinderGeometry(.119,.060,.055,6), landmarkBronze);
      base.position.y = -.474;
      pivot.add(cord, cap, paper, base);
      g.add(pivot);
      this.lamps.push(pivot);
    }

    // Only the aperture, frame trim and threshold belong to the harbor scene.
    const shape = new T.Shape();
    shape.moveTo(-PORTAL_ARCH_W, PORTAL_STEP_TOP);
    shape.lineTo(PORTAL_ARCH_W, PORTAL_STEP_TOP);
    shape.lineTo(PORTAL_ARCH_W, PORTAL_BASE + PORTAL_ARCH_H);
    shape.absarc(0, PORTAL_BASE + PORTAL_ARCH_H, PORTAL_ARCH_W, 0, Math.PI, false);
    shape.lineTo(-PORTAL_ARCH_W, PORTAL_STEP_TOP);

    const {material: discMat, uniforms} = createPortalMembraneMaterial(slot.slot);
    this.uniforms = uniforms;
    this.disc = new T.Mesh(new T.ShapeGeometry(shape, 32), discMat);
    this.disc.name = 'fx-portal-membrane';
    this.disc.layers.set(1);
    this.disc.renderOrder = 5;
    g.add(this.disc);
    this.sculpture = createPortalSculpture(slot, uniforms);
    attachPortalWindow(ctx, slot.slot, this.disc, this.sculpture.root, uniforms);

    this.ribbon = createPortalArchRibbons(this.uniforms);
    g.add(this.ribbon);

    this.floorAura = createPortalFloorAura(this.uniforms);
    g.add(this.floorAura);

    ctx.scene.add(g);
  }

  setGate(gate: Gate | null, _complete: boolean) {
    this.gate = gate;
    if (!gate) {
      this.inlay.color.setHex(0x537170);
      this.inlay.emissiveIntensity = 0;
      return;
    }
    const palette = gatePalette(gate);
    const {core, mid, rim} = calibratePortalColors(palette[0], palette[1]);
    this.uniforms.uCore.value.copy(core);
    this.uniforms.uMid.value.copy(mid);
    this.uniforms.uRim.value.copy(rim);
    this.inlay.color.copy(rim);
    this.inlay.emissive.copy(mid);
  }

  /** Local coordinates of a world point: x across the door, z through it. */
  local(p: Vec): Vec {
    const dx = p[0] - this.slot.position[0], dz = p[2] - this.slot.position[2], c = Math.cos(this.slot.yaw), s = Math.sin(this.slot.yaw);
    return [dx * c - dz * s, p[1], dx * s + dz * c];
  }

  update(t: number, dt: number) {
    const target = this.gate ? 1 : 0;
    const phaseOff = this.slot.slot * 1.13;

    // Subtle lantern wind sway
    for (let i = 0; i < this.lamps.length; i++) {
      this.lamps[i].rotation.z = Math.sin(t * 1.65 + phaseOff + i * 1.4) * 0.065;
    }

    this.open += (target - this.open) * (1 - Math.exp(-dt * 3));
    this.uniforms.uTime.value = t;
    this.uniforms.uOpen.value = this.open;
    this.uniforms.uHover.value = this.hover;
    this.sculpture.update(t, this.open, this.hover);

    const vis = this.open > .01;
    this.disc.visible = vis;
    this.ribbon.visible = vis;
    this.floorAura.visible = vis;
    this.inlay.emissiveIntensity = this.open * (.57 + .72 * this.hover + .10 * Math.sin(t * 1.8 + phaseOff));
  }
}
