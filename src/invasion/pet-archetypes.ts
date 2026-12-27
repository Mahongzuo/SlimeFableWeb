import {affinity, l} from './species';
import type {Boss} from './book';

export type PetRole = 'tide' | 'gale' | 'blaze' | 'volt' | 'eclipse' | 'bastion';

export interface PetArchetypeSpec {
  role: PetRole;
  element: number;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  /** Bonus poise pressure on pet skill hits. */
  poise: number;
  /** Shield damage multiplier (e.g. Volt shreds shields). */
  shieldMul: number;
  /** Pulls nearby scouts inward toward target (Gale). */
  pullRadius: number;
  /** AoE splash radius around target (Blaze / Tide). */
  splashRadius: number;
  /** Restores player HP on skill (Eclipse). */
  healPlayer: number;
  /** Grants player skill energy on skill (Eclipse / Tide). */
  energyGain: number;
  /** Grants player a 1-hit protective barrier (Bastion). */
  grantsBarrier: boolean;
}

const ARCHETYPES: Record<PetRole, PetArchetypeSpec> = {
  tide: {
    role: 'tide',
    element: 0,
    titleZh: '潮汐控场',
    titleEn: 'Tidal Control',
    descZh: '协战技稳定挂水并小范围溅射，助史莱姆轻松触发蒸发与感电',
    descEn: 'Applies Water aura in an area to set up Vaporize and Electro-Charge.',
    poise: 10,
    shieldMul: 1.2,
    pullRadius: 0,
    splashRadius: 2.6,
    healPlayer: 0,
    energyGain: 6,
    grantsBarrier: false,
  },
  gale: {
    role: 'gale',
    element: 1,
    titleZh: '疾风聚怪',
    titleEn: 'Gale Gather',
    descZh: '协战技卷起轻风把周围小怪拉近主目标，方便一网打尽',
    descEn: 'Pulls nearby scouts toward the target so area attacks hit the whole pack.',
    poise: 12,
    shieldMul: 1.1,
    pullRadius: 4.5,
    splashRadius: 2.4,
    healPlayer: 0,
    energyGain: 5,
    grantsBarrier: false,
  },
  blaze: {
    role: 'blaze',
    element: 2,
    titleZh: '烈焰爆破',
    titleEn: 'Blaze Burst',
    descZh: '协战技引爆范围火浪并挂火，与水/雷属性打出高额爆发',
    descEn: 'Blasts a Fire wave that primes enemies for Vaporize and Overload.',
    poise: 14,
    shieldMul: 1.35,
    pullRadius: 0,
    splashRadius: 3.0,
    healPlayer: 0,
    energyGain: 4,
    grantsBarrier: false,
  },
  volt: {
    role: 'volt',
    element: 3,
    titleZh: '雷光破盾',
    titleEn: 'Volt Breaker',
    descZh: '协战技造成双倍破盾与高额失衡，快速击溃护盾主怪',
    descEn: 'Shreds enemy shields and stacks heavy stagger pressure.',
    poise: 24,
    shieldMul: 2.2,
    pullRadius: 0,
    splashRadius: 2.2,
    healPlayer: 0,
    energyGain: 6,
    grantsBarrier: false,
  },
  eclipse: {
    role: 'eclipse',
    element: 4,
    titleZh: '灵愈支援',
    titleEn: 'Soul Support',
    descZh: '每次协战技为玩家回复生命与元素能量，续航超轻松',
    descEn: 'Restores player HP and skill energy whenever its co-op skill lands.',
    poise: 10,
    shieldMul: 1.2,
    pullRadius: 0,
    splashRadius: 2.0,
    healPlayer: 48,
    energyGain: 14,
    grantsBarrier: false,
  },
  bastion: {
    role: 'bastion',
    element: 5,
    titleZh: '岩甲护主',
    titleEn: 'Bastion Guard',
    descZh: '周期性为玩家套上可抵挡 1 次攻击的岩晶护盾，并附带重击削韧',
    descEn: 'Periodically grants a 1-hit protective barrier and heavy poise strikes.',
    poise: 22,
    shieldMul: 1.8,
    pullRadius: 0,
    splashRadius: 0,
    healPlayer: 0,
    energyGain: 4,
    grantsBarrier: true,
  },
};

const BY_ELEMENT: readonly PetRole[] = ['tide', 'gale', 'blaze', 'volt', 'eclipse', 'bastion'];

export function petArchetype(id: Boss): PetArchetypeSpec {
  const el = affinity(id);
  const role = BY_ELEMENT[el] ?? 'bastion';
  return ARCHETYPES[role];
}

export function petArchetypeLabel(id: Boss): string {
  const spec = petArchetype(id);
  return l(spec.titleZh, spec.titleEn);
}

export function petArchetypeDesc(id: Boss): string {
  const spec = petArchetype(id);
  return l(spec.descZh, spec.descEn);
}
