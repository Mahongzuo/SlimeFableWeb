import { approachDistance } from '../core/catalog';
import { BUILD_ITEMS } from '../../home/build-catalog';
import { propDimensions } from '../../home/studio/model-catalog';
import { drawBorrowed } from '../rendering/borrowed';
import { wake } from '../rendering/wake';
import { Orchard } from './orchard';
import { clearing, forage } from './field';
import { HomeBuilder } from '../../home/builder';
import { FarmRegistry } from '../../zones/farm-registry';
import { beijingDay } from '../../life/clock';
import type { LifeData, PlacedProp } from '../../life/state';
import type { WorldAtlas } from '../travel/atlas';
import { inside, tr as l } from '../core/catalog';
import { writeDistrict, type District } from '../persistence/districts';
import type { Terrain } from '../collision/terrain';
import { button } from '../ui/book';

export class DistrictHome {
  trail: ReturnType<typeof wake>;
  orchard: Orchard;
  lastTree = -1;
  visitors = new Set<string>();
  plot?: ReturnType<typeof clearing>;
  patches: any[] = [];
  builder: HomeBuilder;
  farms: FarmRegistry;
  life: LifeData;
  scene: any;
  undoUI?: () => void;
  spot: any;
  dirty = false;
  constructor(
    public a: WorldAtlas,
    public t: Terrain,
    public data: District,
  ) {
    const { game: g, ctx, s, stage } = a,
      T = ctx.THREE,
      r = t.r;
    const global = a.save.data.life;
    // Inventory, currency and codex stay live. Local layouts and crops are separate.
    const life = (this.life = new Proxy(global, {
      get: (o, k) => (k === 'home' ? data.home : k === 'plots' ? data.plots : Reflect.get(o, k)),
      set: (o, k, v) => {
        if (k === 'home') data.home = v;
        else if (k === 'plots') data.plots = v;
        else Reflect.set(o, k, v);
        return true;
      },
    }));
    this.scene = new T.Scene();
    this.trail = wake(T, this.scene);
    const local = { ...ctx, scene: this.scene, grassField: undefined, groundY: (x, z) => t.height(x, z) };
    const save = () => this.persist(),
      toast = (msg, ms = 2500) => g.ui.toast(msg, ms);
    const ground = (x, z) => (inside(r, x, z) ? t.height(x, z) : null),
      fluid = (x, z) => t.water(x, z) ?? null;
    for (const pet of global.home?.ranch?.animals ?? [])
      if (pet.following && !data.home.ranch!.animals.some((q) => q.id === pet.id)) {
        this.visitors.add(pet.id);
        data.home.ranch!.animals.push(pet);
      }
    this.farms = new FarmRegistry({
      magicContext: local,
      T,
      scene: this.scene,
      life,
      toon: (c, o) => ctx.mats.toon(c, o),
      save,
      dayKey: beijingDay,
      openSeedPicker: (_, pick) => g.openSeedPicker(pick),
      onSaveChange: () => g.life.refresh(global),
    });
    // Recheck saved footprints against the current upstream before grading land.
    // Keep the layout editable even when a later import moves the ground.
    const conflicts = data.home.placed.filter((p) => {
      const def = BUILD_ITEMS[p.itemId];
      if (!def || def.waterAllowed || (!def.solid && !def.farmBed)) return false;
      const dim = propDimensions(def, p);
      return !!this.problem(p, dim.width, dim.depth) || Math.abs(t.height(p.x, p.z) - p.y) > 1.5;
    });
    if (conflicts.length)
      toast(
        l('原景或保护区与已有建筑重叠，请在建造中检查 ', 'Review buildings after landscape changes ') +
          conflicts.length,
        5500,
      );
    this.builder = new HomeBuilder({
      ctx: local,
      life,
      dayKey: beijingDay,
      souvenirs: () => a.save.data.souvenirs,
      ground,
      fluid,
      animalObstacles: () => s.world.boxes,
      animalGround: ground,
      localPlacement: (p, w, d) => this.problem(p, w, d),
      syncCollision: (boxes) => {
        t.foundations.apply(data.home.placed);
        t.extra = boxes;
        this.dirty = true;
      },
      farmRegistry: this.farms,
      save,
      toast,
      teleport: (p) => a.move(p),
      onFloatText: (p, text, c) => s.spawnFloatingText(p, text, c, 1.1),
      onChange: () => this.refresh(),
    });
    this.plot = clearing(this);
    this.patches = forage(this);
    this.orchard = new Orchard(this);
    const light = new T.DirectionalLight(0xffead2, 2);
    light.position.set(7, 14, 6);
    this.scene.add(light, new T.HemisphereLight(0xfff4e7, 0xb8a28d, 1.7));
    const cam = new stage.T.PerspectiveCamera();
    stage.pipeline.local = () => {
      const { camera: c } = ctx;
      if (stage.spectate) return;
      cam.position.copy(c.position);
      cam.quaternion.copy(c.quaternion);
      cam.projectionMatrix.copy(stage.camera.projectionMatrix);
      cam.projectionMatrixInverse.copy(stage.camera.projectionMatrixInverse);
      cam.near = stage.camera.near;
      cam.far = stage.camera.far;
      cam.layers.enableAll();
      const borrowed = [
        ...g.forms.atlasObjects(),
        g.oceanAdventure.angling.root,
        a.s.slashVfx.root,
        a.s.skillVfx.root,
      ].filter((o) => o?.visible && o.parent === ctx.scene);
      for (const o of borrowed) this.scene.add(o);
      try {
        drawBorrowed(stage, this.scene, cam);
      } finally {
        for (const o of borrowed) ctx.scene.add(o);
      }
    };
  }
  problem(p: PlacedProp, w: number, d: number) {
    const t = this.t,
      r = Math.hypot(w, d) / 2,
      x = p.x,
      z = p.z;
    for (const zone of t.r.building?.protected ?? [])
      if (Math.hypot(zone.x - x, zone.z - z) < zone.radius + r) return l(zone.reason.zh, zone.reason.en);
    if (!inside(t.r, x, z, r + 6)) return l('靠近圆盘边缘', 'Too close to the rim');
    if (
      t.sites.some(
        (q) =>
          Math.hypot(q.x - x, q.z - z) < r + (q.p.kind === 'main' ? 10 : 5) ||
          (q.p.kind !== 'poi' &&
            approachDistance(x, z, q.x, q.z, q.p.approach ?? 0, q.p.kind === 'main') < r + 2.4),
      )
    )
      return l('请避开传送锚点和景点', 'Keep clear of landmarks and gates');
    if (this.data.home.trees.some((q) => Math.hypot(q.x - x, q.z - z) < r + 2) || t.trees(x, z, r + 1).length)
      return l('请避开树木', 'Keep trees clear');
    for (const b of t.stage.world.colliders[t.r.i])
      if (Math.hypot(b.x - x, b.z - z) < r + b.r + 1) return l('原有建筑保护区', 'Protected building');
    for (const dx of [-0.5, 0, 0.5])
      for (const dz of [-0.5, 0, 0.5]) {
        const u = x + dx * w * Math.cos(p.yaw) + dz * d * Math.sin(p.yaw),
          v = z - dx * w * Math.sin(p.yaw) + dz * d * Math.cos(p.yaw),
          y = t.height(u, v);
        if (t.top(u, v, y, 500) > y + 0.15)
          return l('请避开原有道路或建筑', 'Keep roads and structures clear');
      }
    return '';
  }
  persist() {
    this.a.save.write();
    const ranch = this.data.home.ranch!;
    const local = {
      ...this.data,
      home: {
        ...this.data.home,
        ranch: { ...ranch, animals: ranch.animals.filter((q) => !this.visitors.has(q.id)) },
      },
    };
    void writeDistrict(this.a.save, this.t.r.id, local).catch((e) =>
      this.a.game.ui.toast(l('地区存档失败 ', 'District save failed ') + String(e), 5000),
    );
  }
  refresh() {
    const b = this.builder,
      g = this.a.game;
    if (!b?.active) return;
    g.buildUI.show(true, this.life, {
      studio: b.studioState,
      selectedId: b.selectedItemId,
      tool: b.tool,
      presetId: b.presetId,
      canUndo: b.history.canUndo,
      canRedo: b.history.canRedo,
      demolish: b.demolishMode,
      expandMode: false,
      voxelMode: b.voxelMode,
      selectedVoxelId: b.selectedVoxelId,
      voxelTint: b.voxelTint,
      voxelBlueprintId: b.voxelBlueprintId,
      souvenirCount: this.a.save.data.souvenirs.length,
    });
  }
  toggle() {
    const a = this.a,
      b = this.builder,
      g = a.game,
      ui = g.buildUI;
    if (b.active) {
      b.exit();
      this.undoUI?.();
      this.undoUI = undefined;
      a.s.play(false);
      g.ui.showHud(true);
      a.controls();
      return;
    }
    if (g.state !== 'play' || a.flying || a.stage.spectate || g.oceanAdventure.angling.active) return;
    g.ui.setQuickMenu(false, false);
    g.ui.showHud(false);
    a.s.pause();
    a.hud.hidden = true;
    const unavailable = () =>
      g.ui.toast(l('圆盘没有主岛扩地格', 'Island expansion tiles are unavailable here'), 2200);
    this.undoUI = ui.bindPlanet({
      exit: () => this.toggle(),
      studio: (k, v) => (k === 'help' ? a.book.open(true) : b.studioAction(k, v)),
      openOrchardHelp: () => a.book.open(true),
      selectItem: (k) => b.selectItem(k),
      setTool: (k) => b.setTool(k),
      restore: (v) => b.restore(v),
      transform: (v) => b.transform(v),
      toggleDemolish: () => b.setDemolish(!b.demolishMode),
      applyPreset: (k) => b.applyPreset(k),
      setExpandMode: unavailable,
      selectFrontierSlot: unavailable,
      selectExpansionTheme: unavailable,
      toggleSandboxFreeExpand: unavailable,
      confirmExpand: unavailable,
      setVoxelMode: unavailable,
      selectVoxelBlock: unavailable,
      setVoxelTint: unavailable,
      selectVoxelBlueprint: unavailable,
      saveVoxelBlueprint: unavailable,
      saveSnapshot: (k) => b.saveSnapshot(k),
      restoreSnapshot: (k) => b.restoreSnapshot(k),
      deleteSnapshot: (k) => b.deleteSnapshot(k),
    });
    b.enter(a.s.position);
    this.refresh();
  }
  fish() {
    const a = this.a,
      [x, , z] = a.s.position,
      t = this.t;
    const wet = (u, v) => (t.water(u, v) ?? -Infinity) > t.height(u, v) + 0.18;
    for (let i = 0; i < 16; i++) {
      const q = (i * Math.PI) / 8 - a.s.yaw,
        dx = Math.sin(q),
        dz = -Math.cos(q);
      for (let d = 3; d <= 10; d += 2)
        if (wet(x + dx * d, z + dz * d)) {
          a.game.oceanAdventure.angling.start({
            direction: [dx, dz],
            castPoint: [x + dx * d, z + dz * d],
            wet,
            level: (u, v) => t.water(u, v) ?? 0,
            spot: (u, v) => (Math.abs(t.water(u, v) ?? 0) < 0.1 ? 'harbor' : 'lake'),
          });
          return;
        }
    }
    a.game.ui.toast(l('请靠近有水的岸边', 'Move closer to open water'), 2400);
  }
  buttons(row: HTMLElement) {
    button(row, l('建造 V', 'Build V'), () => this.toggle());
    button(row, l('钓鱼', 'Fish'), () => this.fish());
    button(row, l('果园', 'Orchard'), () => this.orchard.open());
    if (this.plot)
      button(row, l('家园选址', 'Find land'), () => {
        this.a.tracked = this.t.r.id + '/homestead';
        this.a.game.ui.toast(
          l('已标记推荐空地，可飞行前往', 'Suggested plot marked. Fly towards the marker.'),
          2400,
        );
      });
    button(row, l('对练', 'Spar'), () => {
      const { s, game } = this.a,
        [x, y, z] = s.position;
      for (let i = 0; i < 12; i++) {
        const u = x + 4 * Math.sin((i * Math.PI) / 6),
          v = z + 4 * Math.cos((i * Math.PI) / 6),
          h = s.world.support(u, v, y + 0.8, true);
        if (h !== null && Math.abs(h - y) < 0.85 && !s.world.cast([x, y + 0.7, z], [u, h + 0.7, v], 0.28)) {
          void game.forms.planetInvite(
            this.t.r.activities?.spar ?? ['phoebe', 'guardian', 'florolo'][(this.t.r.i + this.t.r.n) % 3],
            [u, h, v],
          );
          return;
        }
      }
      game.ui.toast(l('请在平坦开阔处发起对练', 'Find open ground to spar'), 2200);
    });
    button(row, l('交互 F', 'Use F'), () => this.spot?.act());
  }
  update(dt: number) {
    const { a, builder: b } = this,
      g = a.game,
      s = a.s;
    if (a.time - this.lastTree > 1) {
      this.lastTree = a.time;
      this.orchard.sync();
    }
    this.trail.update(a.flying, s.position, s.yaw);
    b.update(a.time, dt);
    if (this.dirty) {
      a.stream(s.position);
      this.dirty = false;
    }
    if (b.active) {
      g.buildUI.setStatus(b.currentGhostStatus.reason);
      return;
    }
    if (g.oceanAdventure.angling.active) {
      g.oceanAdventure.angling.update(a.time, dt);
      return;
    }
    if (g.state !== 'play' || a.flying) return;
    b.stepPlayer(g.player, a.time, dt);
    this.farms.update(dt, g.player);
    const [x, y, z] = s.position;
    let best = Infinity;
    this.spot = undefined;
    for (const q of [...this.patches, ...this.farms.getInteractables(), ...b.getInteractables(g.player)]) {
      const d = Math.hypot(q.position[0] - x, q.position[2] - z);
      if (d < q.radius && d < best && Math.abs(q.position[1] - y) < 2.4 && q.prompt()) {
        this.spot = q;
        best = d;
      }
    }
    g.focus = this.spot ? { kind: 'spot', spot: this.spot } : null;
    g.ui.prompt(this.spot ? { x: innerWidth * 0.5, y: innerHeight * 0.62, ...this.spot.prompt() } : null);
  }
  dispose() {
    const a = this.a;
    if (this.builder.active) this.toggle();
    a.game.oceanAdventure.angling.stop();
    a.game.focus = null;
    a.game.ui.prompt(null);
    a.stage.pipeline.local = undefined;
    this.data.home.ranch!.animals = this.data.home.ranch!.animals.filter((q) => !this.visitors.has(q.id));
    this.trail.dispose();
    this.orchard.dispose();
    this.builder.dispose();
    this.scene.clear();
  }
}
