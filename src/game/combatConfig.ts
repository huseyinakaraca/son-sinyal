import { RELAYS } from '../world/obstacles';
import { trailCenter } from '../world/terrain';
import { ENERGY_CONFIG } from './energyConfig';

export type EnemyKind = 'scout' | 'guardian' | 'boss';

export const SAFE_ZONE = { x: 0, z: 0, radius: 36 } as const;
export const ACTIVE_ENEMY_RANGE = 135;
export const DRAW_ENEMY_RANGE = 140;
export const MAX_PROJECTILES = 48;

export const TURRET_CONFIG = {
  range: 46,
  fireCooldown: 0.28,
  energyCost: ENERGY_CONFIG.turretShotCost,
  damage: 18,
  projectileSpeed: 58,
  projectileLife: 0.9,
  turnRate: 7.5,
  pitchRate: 6.5,
  mountY: 2.92,
  mountZ: -0.43,
  barrelX: 0.095,
  muzzleZ: 0.52,
  minPitch: -0.1,
  maxPitch: 0.6,
  shotMinPitch: -0.36,
} as const;

export interface EnemySpec {
  maxHp: number;
  speed: number;
  patrolSpeed: number;
  detectRange: number;
  loseRange: number;
  attackRange: number;
  preferredRange: number;
  fireCooldown: number;
  alertDuration: number;
  attackWarmup: number;
  damage: number;
  projectileSpeed: number;
  projectileLife: number;
  hoverHeight: number;
  radius: number;
  turnRate: number;
  leash: number;
  loot: readonly number[];
  lootCount: number;
}

export const ENEMY_CONFIG: Record<EnemyKind, EnemySpec> = {
  scout: {
    maxHp: 55,
    speed: 9.2,
    patrolSpeed: 4.5,
    detectRange: 38,
    loseRange: 62,
    attackRange: 26,
    preferredRange: 18,
    fireCooldown: 1.85,
    alertDuration: 0.85,
    attackWarmup: 0.75,
    damage: 6,
    projectileSpeed: 34,
    projectileLife: 1.1,
    hoverHeight: 2.1,
    radius: 0.85,
    turnRate: 5.5,
    leash: 95,
    loot: [0, 2],
    lootCount: 1,
  },
  guardian: {
    maxHp: 165,
    speed: 5.2,
    patrolSpeed: 2.8,
    detectRange: 44,
    loseRange: 68,
    attackRange: 34,
    preferredRange: 24,
    fireCooldown: 2.25,
    alertDuration: 0.85,
    attackWarmup: 0.75,
    damage: 13,
    projectileSpeed: 38,
    projectileLife: 1.2,
    hoverHeight: 2.5,
    radius: 1.65,
    turnRate: 2.8,
    leash: 95,
    loot: [0, 1, 2],
    lootCount: 2,
  },
  boss: {
    maxHp: 380,
    speed: 6.0,
    patrolSpeed: 3.0,
    detectRange: 58,
    loseRange: 88,
    attackRange: 40,
    preferredRange: 25,
    fireCooldown: 1.55,
    alertDuration: 0.9,
    attackWarmup: 0.85,
    damage: 16,
    projectileSpeed: 42,
    projectileLife: 1.35,
    hoverHeight: 3.4,
    radius: 2.35,
    turnRate: 3.2,
    leash: 110,
    loot: [0, 1, 2],
    lootCount: 3,
  },
};

export const DEFENSE_MISSION = {
  scouts: 3,
  guardians: 1,
  reward: [3, 2, 2] as const,
} as const;

export interface EnemySpawn {
  id: string;
  kind: EnemyKind;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
}

export const ENEMY_SPAWNS: readonly EnemySpawn[] = [
  { id: 'scout-1', kind: 'scout', homeX: trailCenter(-78) + 14, homeZ: -78, patrolRadius: 12 },
  { id: 'scout-2', kind: 'scout', homeX: RELAYS[0].x - 26, homeZ: RELAYS[0].z - 14, patrolRadius: 14 },
  { id: 'scout-3', kind: 'scout', homeX: trailCenter(-190) + 12, homeZ: -190, patrolRadius: 15 },
  { id: 'scout-4', kind: 'scout', homeX: trailCenter(115) - 14, homeZ: 115, patrolRadius: 14 },
  { id: 'guardian-1', kind: 'guardian', homeX: RELAYS[1].x + 18, homeZ: RELAYS[1].z + 18, patrolRadius: 12 },
  { id: 'guardian-2', kind: 'guardian', homeX: RELAYS[2].x - 18, homeZ: RELAYS[2].z - 16, patrolRadius: 12 },
  { id: 'scout-kristal', kind: 'scout', homeX: 292, homeZ: 18, patrolRadius: 14 },
  { id: 'guardian-kristal', kind: 'guardian', homeX: 342, homeZ: -38, patrolRadius: 13 },
  { id: 'scout-kara', kind: 'scout', homeX: 16, homeZ: 272, patrolRadius: 14 },
  { id: 'guardian-kara', kind: 'guardian', homeX: 60, homeZ: 325, patrolRadius: 13 },
  { id: 'scout-kuzey', kind: 'scout', homeX: -12, homeZ: -335, patrolRadius: 15 },
  { id: 'guardian-kuzey', kind: 'guardian', homeX: -56, homeZ: -385, patrolRadius: 13 },
  { id: 'boss-1', kind: 'boss', homeX: 255, homeZ: -328, patrolRadius: 16 },
];
