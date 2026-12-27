import {vaultArch,spire,tideLamps,windTotem} from './island-craft';
import * as T from 'three';
import {secretBase,secretPendant} from './secret-art';
import {frostCasket} from './lotus-art';
import {L, tx, type Copy} from '../i18n/locale';
import {playCue} from '../audio/effects';
import {inland, LAKE} from '../world/map';
import {addItem, record, type LifeData} from '../life/state';
import {changeShells} from '../life/shell-wallet';
import {addHomeXp} from '../life/unlocks';
import {unlockBobber} from '../life/fishing';
import type {Interactable, PlayerHandle} from '../zones/types';
import type {Box, Vec} from '../slime/types';

export type SecretZone = 'harbor' | 'park' | 'lake' | 'farm' | 'forest';

export interface IslandSecretDef {
  id: string;
  zone: SecretZone;
  name: Copy;
  hint: Copy;
  solvedNote: Copy;
  x: number;
  z: number;
  /** Optional height offset above terrain (e.g. elevated cliff pillar or water surface). */
  lift?: number;
  waterSurface?: boolean;
  /** Primary mechanic tag for logic & UI hints. */
  kind: 'flatten_arch' | 'wet_volt' | 'wind_vanes' | 'high_perch' | 'fire_mist' | 'dark_phys' | 'steam_stele' | 'wind_scarecrow' | 'wind_then_open' | 'night_water';
  shells: number;
  xp: number;
  items?: [string, number][];
  bobberUnlock?: string;
}

export const ISLAND_SECRETS: IslandSecretDef[] = [
  {
    id: 'secret-harbor-arch',
    zone: 'harbor',
    name: L('水巷低拱暗渠', 'Canal Low-Arch Vault'),
    hint: L('拱缝很低，按住 C 摊平软体贴地钻入即可取出秘宝', 'Low arch! Hold C to flatten and slide inside'),
    solvedNote: L('软体贴地钻过暗渠，寻得古船水罗盘与软木缓降浮标！', 'Slipped under the arch! Found Antique Compass & Cork Bobber!'),
    x: -16.5, z: -4.5, kind: 'flatten_arch', shells: 15, xp: 24,
    items: [['relic-compass', 1]], bobberUnlock: 'bobber-cork',
  },
  {
    id: 'secret-harbor-volt',
    zone: 'harbor',
    name: L('潮汐连电双灯', 'Tide Conductor Pylons'),
    hint: L('先用水属性泼湿地面（或等雨天），再切雷属性导电连亮双灯！', 'Wet with Water (or Rain), then strike with Lightning to conduct!'),
    solvedNote: L('电流沿水汽跃过双灯！解锁「寻宝流光浮标」与元素香饵！', 'Arc conducted across both pylons! Unlocked Treasure Bobber!'),
    x: 23.5, z: -8.0, kind: 'wet_volt', shells: 18, xp: 28,
    items: [['bait-element', 2]], bobberUnlock: 'bobber-treasure',
  },
  {
    id: 'secret-park-vanes',
    zone: 'park',
    name: L('风车山三风标', 'Windmill Trio Vanes'),
    hint: L('切风属性攻击风标 3 次，让三枚铜风标齐声共鸣！', 'Strike with Wind 3 times to spin all three bronze vanes!'),
    solvedNote: L('三枚铜风标齐鸣！解锁「六相灵韵浮标」与星露种子！', 'All three vanes resonated! Unlocked Elemental Bobber!'),
    x: 15.5, z: 58.0, kind: 'wind_vanes', shells: 18, xp: 28,
    items: [['seed-starlight', 1]], bobberUnlock: 'bobber-element',
  },
  {
    id: 'secret-park-spire',
    zone: 'park',
    name: L('蘑菇崖高台石匣', 'Mushroom Spire Casket'),
    hint: L('高台在 3.5m 之上，用 C 蓄压大跳、分身踩踏或蘑菇滑翔登顶按 F！', 'Perched 3.5m high! Use C-squash jump, clone bounce, or glide up!'),
    solvedNote: L('轻巧登顶蘑菇崖高台！获得星尘软糖 ×2！', 'Reached the Mushroom Spire! Received Star Candy ×2!'),
    x: -15.5, z: 59.5, lift: 3.4, kind: 'high_perch', shells: 20, xp: 30,
    items: [['treat-star-candy', 2]],
  },
  {
    id: 'secret-lake-frost',
    zone: 'lake',
    name: L('镜湖冰雾莲匣', 'Mirror Lake Mist Casket'),
    hint: L('按 2 或点火属性，再按 F 或点此开匣。', 'Select Fire (2), then press F or tap here.'),
    solvedNote: L('火光化开湖面寒雾！获得镜湖莲露 ×3 与加重铅坠！', 'Fire dispersed the mist! Received Lotus Dew ×3 & Lead Sinker!'),
    x: -6.5, z: 117.5, waterSurface: true, kind: 'fire_mist', shells: 18, xp: 28,
    items: [['forage-lotus-dew', 3]], bobberUnlock: 'bobber-lead',
  },
  {
    id: 'secret-lake-mortar',
    zone: 'lake',
    name: L('湖畔古石臼', 'Lakeside Stone Mortar'),
    hint: L('用暗属性念力或物理重击震裂古石臼的封印（2 次）！', 'Strike twice with Dark or Physical to crack the ancient mortar seal!'),
    solvedNote: L('石臼应声裂开！露出尘封的秘色青瓷片！', 'The ancient mortar cracked open! Found Celadon Shard!'),
    x: 18.5, z: 114.0, kind: 'dark_phys', shells: 20, xp: 30,
    items: [['relic-celadon-shard', 1]],
  },
  {
    id: 'secret-farm-steam',
    zone: 'farm',
    name: L('梯田温湿双泉碑', 'Terrace Steam Stele'),
    hint: L('10 秒内先后用水属性与火属性击打石碑，激发蒸汽共鸣！', 'Hit with Water then Fire (or vice versa) within 10s for Steam resonance!'),
    solvedNote: L('温润水汽冲开碑匣！获得星露与青莲珍稀种子！', 'Steam burst opened the stele! Found Starlight & Lotus seeds!'),
    x: -45.5, z: 11, kind: 'steam_stele', shells: 18, xp: 28,
    items: [['seed-starlight', 2], ['seed-lotus', 2]],
  },
  {
    id: 'secret-farm-scarecrow',
    zone: 'farm',
    name: L('田埂风铃稻草人', 'Terrace Wind Scarecrow'),
    hint: L('切风属性吹转稻草人风车，顺带替全农场清除杂草！', 'Hit with Wind to spin the scarecrow chime and clear all farm weeds!'),
    solvedNote: L('风铃清脆回响，全岛田畦杂草一扫而空！获得紫藤与银杏种子！', 'Wind chime cleared all weeds! Found Wisteria & Ginkgo seeds!'),
    x: -64.0, z: -6.0, kind: 'wind_scarecrow', shells: 15, xp: 24,
    items: [['seed-wisteria', 2], ['seed-ginkgo', 2]],
  },
  {
    id: 'secret-forest-cache',
    zone: 'forest',
    name: L('松果林落叶秘匣', 'Pinecone Leaf-Sealed Cache'),
    hint: L('先用风属性吹散厚落叶，再用火或物理属性劈开枯木封条！', 'Blow leaves away with Wind, then break the seal with Fire or Physical!'),
    solvedNote: L('拨云见日开启林间秘匣！获得鲜松茸 ×3 与松子油！', 'Opened the leaf-sealed forest cache! Found Matsutake ×3 & Pine Oil!'),
    x: -72.0, z: 64.0, kind: 'wind_then_open', shells: 20, xp: 30,
    items: [['forage-matsutake', 3], ['art-pine-oil', 1]],
  },
  {
    id: 'secret-forest-stars',
    zone: 'forest',
    name: L('树屋夜萤星阵', 'Treehouse Firefly Constellation'),
    hint: L('入夜后用水属性凝时轻触星阵（或白天用雷+水共鸣）点亮星轨！', 'Strike with Water at night (or Lightning+Water anytime) to freeze the constellation!'),
    solvedNote: L('萤火星轨定格成画！获得黄铜浑仪环与星尘软糖！', 'Firefly constellation locked in! Found Brass Astrolabe & Star Candy!'),
    x: -67.5, z: 95.5, kind: 'night_water', shells: 25, xp: 35,
    items: [['relic-astrolabe', 1], ['treat-star-candy', 1]],
  },
];

export interface SecretRuntimeState {
  step: number;
  lastEl: number;
  lastAt: number;
}

export function isSecretSolved(life: LifeData, id: string): boolean {
  return (life.records['island-' + id] ?? 0) > 0;
}

export function secretsProgress(life: LifeData): {solved: number; total: number} {
  let solved = 0;
  for (const def of ISLAND_SECRETS) if (isSecretSolved(life, def.id)) solved++;
  return {solved, total: ISLAND_SECRETS.length};
}

export function claimIslandSecret(
  life: LifeData,
  def: IslandSecretDef,
): {claimed: boolean; milestone?: {count: number; shells: number; title: string}} {
  if (isSecretSolved(life, def.id)) return {claimed: false};
  life.records['island-' + def.id] = 1;
  changeShells(life, def.shells, 'earn', 'ecology');
  addHomeXp(life, def.xp);
  if (def.items) {
    for (const [itemId, qty] of def.items) {
      addItem(life, itemId, qty);
      record(life, itemId, qty);
    }
  }
  if (def.bobberUnlock) unlockBobber(life, def.bobberUnlock);
  // Bonus farm weed clear for the scarecrow secret
  if (def.kind === 'wind_scarecrow') {
    for (const plot of Object.values(life.plots)) {
      if (plot?.weeds) plot.weeds = false;
    }
  }
  const {solved} = secretsProgress(life);
  let milestone: {count: number; shells: number; title: string} | undefined;
  const tiers: [number, number, number, string][] = [
    [3, 30, 40, tx(L('六相初探', 'Six-Element Seeker'))],
    [6, 60, 80, tx(L('凝露秘境行者', 'Ninglu Secret Walker'))],
    [10, 120, 150, tx(L('凝露六相大师', 'Master of Six Elements'))],
  ];
  for (const [count, shells, xp, title] of tiers) {
    const mKey = 'island-secret-tier-' + count;
    if (solved >= count && !life.records[mKey]) {
      life.records[mKey] = 1;
      changeShells(life, shells, 'earn', 'ecology');
      addHomeXp(life, xp);
      milestone = {count, shells, title};
    }
  }
  return {claimed: true, milestone};
}

/** Pure deterministic solver for elemental strikes hitting a secret landmark. */
export function evaluateSecretElementHit(
  def: IslandSecretDef,
  state: SecretRuntimeState,
  element: number,
  now: number,
  env: {raining?: boolean; night?: boolean} = {},
): {solved: boolean; progressText?: string} {
  const within = (ms: number) => state.lastAt > 0 && now - state.lastAt <= ms;
  switch (def.kind) {
    case 'wet_volt':
      if (element === 0) {
        state.step = 1; state.lastEl = 0; state.lastAt = now;
        return {solved: false, progressText: tx(L('💧 潮汐灯柱已润湿，12 秒内切雷属性导电！', '💧 Pylons wet! Strike with Lightning within 12s!'))};
      }
      if (element === 3 && (env.raining || (state.step >= 1 && within(12_000)))) {
        return {solved: true};
      }
      if (element === 3) {
        return {solved: false, progressText: tx(L('⚡ 地面太干了，先用水属性泼湿或等雨天再引雷！', '⚡ Too dry! Wet with Water or Rain first!'))};
      }
      return {solved: false};

    case 'wind_vanes':
      if (element !== 1) return {solved: false};
      if (!within(15_000)) state.step = 0;
      state.step++;
      state.lastEl = 1; state.lastAt = now;
      if (state.step >= 3) return {solved: true};
      return {solved: false, progressText: tx(L(`🍃 风标已共鸣 ${state.step}/3！继续用风吹转`, `🍃 Vanes spinning ${state.step}/3! Keep using Wind`))};

    case 'fire_mist':
      if (element === 2) return {solved: true};
      return {solved: false};

    case 'dark_phys':
      if (element !== 4 && element !== 5) return {solved: false};
      state.step++;
      state.lastEl = element; state.lastAt = now;
      if (state.step >= 2) return {solved: true};
      return {solved: false, progressText: tx(L('🪨 古石臼出现裂纹 (1/2)！再重击一次', '🪨 Mortar cracked (1/2)! Hit once more'))};

    case 'steam_stele':
      if (element === 0 || element === 2) {
        if (state.step === 1 && state.lastEl !== element && within(10_000)) return {solved: true};
        state.step = 1; state.lastEl = element; state.lastAt = now;
        return {
          solved: false,
          progressText: element === 0
            ? tx(L('💧 水纹亮起！10 秒内切火属性激发蒸汽共鸣', '💧 Water rune lit! Hit with Fire within 10s'))
            : tx(L('🔥 火纹亮起！10 秒内切水属性激发蒸汽共鸣', '🔥 Fire rune lit! Hit with Water within 10s')),
        };
      }
      return {solved: false};

    case 'wind_scarecrow':
      if (element === 1) return {solved: true};
      return {solved: false};

    case 'wind_then_open':
      if (element === 1 && state.step < 1) {
        state.step = 1; state.lastEl = 1; state.lastAt = now;
        return {solved: false, progressText: tx(L('🍃 落叶已吹散！用火或物理属性劈开枯木封条', '🍃 Leaves cleared! Break the seal with Fire or Physical'))};
      }
      if (state.step >= 1 && (element === 2 || element === 5)) return {solved: true};
      if (state.step < 1 && (element === 2 || element === 5)) {
        return {solved: false, progressText: tx(L('厚厚的落叶遮住了封条，先用风属性吹散吧！', 'Thick leaves cover the cache — blow them away with Wind first!'))};
      }
      return {solved: false};

    case 'night_water':
      if (element === 3) {
        state.step = 1; state.lastEl = 3; state.lastAt = now;
        return {solved: false, progressText: tx(L('⚡ 星阵已被点亮！切水属性凝时定格星轨', '⚡ Constellation lit! Strike with Water to lock it!'))};
      }
      if (element === 0 && (env.night || (state.step >= 1 && within(12_000)))) {
        return {solved: true};
      }
      if (element === 0) {
        return {solved: false, progressText: tx(L('🌙 等夜幕降临或先用雷属性点亮星阵，再用水属性定格！', '🌙 Wait for night or light with Lightning first, then strike with Water!'))};
      }
      return {solved: false};

    default:
      return {solved: false};
  }
}

export interface IslandSecretsHost {
  scene: T.Scene;
  life: LifeData;
  save: () => void;
  toast: (text: string, ms?: number) => void;
  onFloatText?: (pos: Vec, text: string, color: string) => void;
  weather: () => {rain: number; night: boolean};
}

interface LiveSecretNode {
  def: IslandSecretDef;
  pos: Vec;
  group: T.Group;
  marker?: ReturnType<typeof secretPendant>;
  animate?: (t:number,stage:number)=>void;
  bloom?: ReturnType<typeof frostCasket>;
  state: SecretRuntimeState;
  interactable: Interactable;
}

export class IslandSecretsRuntime {
  readonly root = new T.Group();
  readonly boxes: Box[] = [];
  private nodes: LiveSecretNode[] = [];
  private player?: PlayerHandle;

  constructor(private host: IslandSecretsHost) {
    this.root.name = 'island-secrets-root';
    this.host.scene.add(this.root);
    this.buildLandmarks();
  }

  private buildLandmarks() {
    const stoneMat = new T.MeshStandardMaterial({color: 0x7a807c, roughness: 0.78});
    const woodMat = new T.MeshStandardMaterial({color: 0x7c5838, roughness: 0.74});
    const goldMat = new T.MeshStandardMaterial({color: 0xd5943d, metalness:.43, emissive: 0xc87b19, emissiveIntensity: 0.12, roughness: 0.32});

    for (const def of ISLAND_SECRETS) {
      const ground=inland(def.x,def.z);
      const baseY=def.waterSurface?LAKE.level+.08:def.kind==='dark_phys'?Math.max(ground,LAKE.level+.14):ground;
      const y = baseY + (def.lift ?? 0);
      const pos: Vec = [def.x, y, def.z];
      const group = new T.Group();
      group.name = 'secret-' + def.id;
      group.position.set(def.x, baseY, def.z);
      this.root.add(group);

      let animate:LiveSecretNode['animate'];
      if (def.kind === 'flatten_arch') {
        group.add(vaultArch());
        this.boxes.push(
          {name: def.id + '-l', min: [def.x - 1.18, baseY, def.z - 0.6], max: [def.x - 0.72, baseY + 0.95, def.z + 0.6], camera: false},
          {name: def.id + '-r', min: [def.x + 0.72, baseY, def.z - 0.6], max: [def.x + 1.18, baseY + 0.95, def.z + 0.6], camera: false},
          {name: def.id + '-top', min: [def.x - 1.2, baseY + 0.60, def.z - 0.62], max: [def.x + 1.2, baseY + 0.98, def.z + 0.62], camera: false},
        );
      } else if (def.kind === 'high_perch') {
        // 3.4m cliff stone column with flat walkable top platform
        const h = def.lift ?? 3.4;
        group.add(spire());
        this.boxes.push({
          name: def.id + '-spire',
          min: [def.x - 1.22, baseY, def.z - 1.22],
          max: [def.x + 1.22, baseY + h + 0.04, def.z + 1.22],
          camera: true,
        });
      } else if (def.kind === 'wet_volt') {
        animate=tideLamps(group);
      } else if (def.kind==='wind_vanes'||def.kind==='wind_scarecrow') {
        animate=windTotem(group,def.kind==='wind_scarecrow');
      } else if (def.kind !== 'fire_mist') {
        secretBase(group,def.kind,stoneMat,woodMat,goldMat);
        if(def.kind==='dark_phys'&&ground<baseY){
          const depth=baseY-ground;
          const foot=new T.Mesh(new T.LatheGeometry([[.97,-depth-.48],[.86,-.17],[.82,-.09],
            [.74,-.025],[.51,-.025]].map(([r,h])=>new T.Vector2(r,h)),40),stoneMat);
          foot.name='mortar-foundation';foot.receiveShadow=true;group.add(foot);
        }
      }

      const solved=isSecretSolved(this.host.life,def.id);
      const bloom=def.kind==='fire_mist'?frostCasket(group,solved):undefined;
      const marker=bloom?undefined:secretPendant(group,def.kind,def.lift??0,solved);
      const state: SecretRuntimeState = {step: 0, lastEl: -1, lastAt: 0};
      const node: LiveSecretNode = {
        def, pos, group, marker, bloom, state, animate,
        interactable: {
          id: def.id,
          position: pos,
          radius: def.kind === 'high_perch' ? 2.1 : 2.5,
          promptAnchor: bloom ? () => [def.x,y+1.57,def.z] : undefined,
          prompt: () => {
            if(bloom){
              if(isSecretSolved(this.host.life,def.id))return null;
              const ready=this.player?.element===2;
              return {title:ready?tx(L('融冰开启莲匣','Melt the seal')):tx(def.name),
                sub:ready?tx(L('按 F 或点此，用火融开冰封。','Press F or tap to open with Fire.')):tx(def.hint)};
            }
            if (isSecretSolved(this.host.life, def.id)) {
              return {title: `✨ ${tx(def.name)} (${tx(L('已破解', 'Solved'))})`, sub: tx(def.solvedNote)};
            }
            if (def.kind === 'high_perch') {
              return {title: `🗝️ ${tx(L('开启', 'Open '))}${tx(def.name)}`, sub: tx(L('成功登顶！按 F 领取高台秘宝', 'Made it to the top! Press F to claim'))};
            }
            return {title: `✦ ${tx(def.name)}`, sub: tx(def.hint)};
          },
          act: () => this.onInteract(node),
        },
      };
      this.nodes.push(node);
    }
  }

  private complete(node: LiveSecretNode) {
    const res = claimIslandSecret(this.host.life, node.def);
    if (!res.claimed) return;
    if(node.marker){
      const {orbMat}=node.marker;
      orbMat.color.setHex(0x9ef0b8);
      orbMat.emissive.setHex(0x4ad682);
      orbMat.emissiveIntensity=.35;
    }
    playCue('shell');
    this.host.save();
    const {solved, total} = secretsProgress(this.host.life);
    this.host.onFloatText?.([node.pos[0], node.pos[1] + 1.4, node.pos[2]], `✨ ${tx(node.def.name)} +${node.def.shells}🐚`, '#ffe066');
    let msg = `✨ ${tx(node.def.solvedNote)} (+${node.def.shells}🐚 · ${solved}/${total})`;
    if (res.milestone) {
      msg += ` 🏆 ${tx(L(`达成秘境里程碑「${res.milestone.title}」额外 +${res.milestone.shells}🐚！`, `Milestone "${res.milestone.title}" +${res.milestone.shells}🐚!`))} `;
    }
    this.host.toast(msg, 4400);
  }

  private onInteract(node: LiveSecretNode) {
    if (isSecretSolved(this.host.life, node.def.id)) {
      this.host.toast(`✨ ${tx(node.def.name)}：${tx(node.def.solvedNote)}`, 2600);
      return;
    }
    if (node.def.kind === 'high_perch' || (node.bloom && this.player?.element===2)) {
      this.complete(node);
      return;
    }
    this.host.toast(`✦ ${tx(node.def.name)} · ${tx(node.def.hint)}`, 3200);
  }

  /** Called when slime swings an elemental attack or channels magic on Ninglu Island. */
  handleElementHit(origin: Vec, radius: number, element: number, now = Date.now()): boolean {
    const env = this.host.weather();
    let hitAny = false;
    for (const node of this.nodes) {
      if (isSecretSolved(this.host.life, node.def.id)) continue;
      if (node.def.kind === 'flatten_arch' || node.def.kind === 'high_perch') continue;
      const dist = Math.hypot(origin[0] - node.pos[0], origin[2] - node.pos[2]);
      if (dist > radius + 3.2 || Math.abs(origin[1] - node.pos[1]) > 3.2) continue;
      const res = evaluateSecretElementHit(node.def, node.state, element, now, {raining: env.rain > 0.25, night: env.night});
      if (res.solved) {
        this.complete(node);
        hitAny = true;
      } else if (res.progressText) {
        this.host.onFloatText?.([node.pos[0], node.pos[1] + 1.2, node.pos[2]], res.progressText, '#9ef0ff');
        this.host.toast(res.progressText, 2800);
        hitAny = true;
      }
    }
    return hitAny;
  }

  getInteractables(): Interactable[] {
    return this.nodes.map(n => n.interactable);
  }

  update(t: number, player: PlayerHandle) {
    this.player=player;
    const [px, py, pz] = player.position;
    for (const node of this.nodes) {
      const solved = isSecretSolved(this.host.life, node.def.id);
      if(node.animate){
        const active=Date.now()-node.state.lastAt<=(node.def.kind==='wet_volt'?12000:15000);
        node.animate(t,solved?3:active?node.state.step:0);
      }
      if(!node.marker){node.bloom?.(t,solved);continue;}
      const {orb,ring,h}=node.marker;
      orb.rotation.y = .55*Math.sin(t*.85+node.def.x);
      orb.position.y = h + Math.sin(t * 2.4 + node.def.x) * (node.def.kind==='flatten_arch'?.025:.042);
      ring.rotation.z = t * 0.9;
      if (!solved && node.def.kind === 'flatten_arch') {
        if (player.spread > 0.5 && Math.hypot(px - node.pos[0], pz - node.pos[2]) < 1.55 && Math.abs(py - node.pos[1]) < 1.2) {
          this.complete(node);
        }
      }
    }
  }

  dispose() {
    this.root.removeFromParent();
  }
}
