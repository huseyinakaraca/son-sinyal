import { RELAYS, type Rock } from '../world/obstacles';
import { structuresForSeed } from '../world/structures';
import type { SolidCylinder } from '../world/landmarks';
import { groundHeight } from '../world/terrain';
import {
  ACTIVE_ENEMY_RANGE,
  ENEMY_CONFIG,
  ENEMY_SPAWNS,
  MAX_PROJECTILES,
  SAFE_ZONE,
  TURRET_CONFIG,
  type EnemyKind,
} from './combatConfig';
import { wrapAngle, type Pose } from './drive';
import { ENERGY_CONFIG } from './energyConfig';
import { damageTakenMultiplier, turretCostMultiplier, turretDamageBonus } from './upgrades';
import { grantResource, type SupplyState } from './supplies';

export type EnemyAIState = 'patrol' | 'alert' | 'chase' | 'attack' | 'return';

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface Enemy {
  id: string;
  kind: EnemyKind;
  spawnIndex: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  patrolAngle: number;
  hp: number;
  maxHp: number;
  radius: number;
  alive: boolean;
  ai: EnemyAIState;
  alertTimer: number;
  fireCooldown: number;
  nextPod: 0 | 1;
  strafeDir: 1 | -1;
  hitFlash: number;
  telegraphTimer: number;
  phase: 1 | 2 | 3;
  shieldActive: boolean;
  shieldTimer: number;
  vulnerableTimer: number;
  barrageCount: number;
}

export interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
}

export interface TurretState {
  yaw: number;
  pitch: number;
  targetId: string | null;
  cooldown: number;
  nextBarrel: 0 | 1;
  recoil: [number, number];
  muzzleFlash: [number, number];
}

export type HitKind = 'normal' | 'shield' | 'crit' | 'world';

export type CombatEvent =
  | { type: 'shot'; fromPlayer: boolean; x: number; y: number; z: number; barrel?: 0 | 1 }
  | { type: 'hit'; isPlayer: boolean; x: number; y: number; z: number; hitKind?: HitKind; sourceX?: number; sourceZ?: number }
  | { type: 'phase'; enemyId: string; phase: 2 | 3; x: number; y: number; z: number }
  | { type: 'destroyed'; enemyId: string; kind: EnemyKind; x: number; y: number; z: number; loot: number[] };

export interface CombatState {
  enemies: Enemy[];
  projectiles: Projectile[];
  turret: TurretState;
  events: CombatEvent[];
  firedThisStep: boolean;
}

function approachAngle(current: number, target: number, maxDelta: number): number {
  const diff = wrapAngle(target - current);
  if (Math.abs(diff) <= maxDelta) return target;
  return wrapAngle(current + Math.sign(diff) * maxDelta);
}

function segmentIntersectsBox(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  minY: number,
  maxY: number,
): boolean {
  let tMin = 0;
  let tMax = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;

  const checkAxis = (start: number, delta: number, lo: number, hi: number): boolean => {
    if (Math.abs(delta) < 1e-7) return start >= lo && start <= hi;
    const inv = 1 / delta;
    let t1 = (lo - start) * inv;
    let t2 = (hi - start) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  return (
    checkAxis(ax, dx, cx - halfW, cx + halfW) &&
    checkAxis(ay, dy, minY, maxY) &&
    checkAxis(az, dz, cz - halfD, cz + halfD)
  );
}

function segmentIntersectsRock(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  rock: Rock,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const ox = ax - rock.x;
  const oz = az - rock.z;
  const r = rock.radius * 0.92;
  const a = dx * dx + dz * dz;
  let tMin = 0;
  let tMax = 1;

  if (a > 1e-7) {
    const b = ox * dx + oz * dz;
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - a * c;
    if (disc < 0) return false;
    const s = Math.sqrt(disc);
    tMin = Math.max(0, (-b - s) / a);
    tMax = Math.min(1, (-b + s) / a);
    if (tMin > tMax) return false;
  } else if (ox * ox + oz * oz > r * r) {
    return false;
  }

  const topY = rock.y + rock.size * 0.75;
  const bottomY = rock.y - rock.size * 1.2;
  const yStart = ay + (by - ay) * tMin;
  const yEnd = ay + (by - ay) * tMax;
  return Math.max(yStart, yEnd) >= bottomY && Math.min(yStart, yEnd) <= topY;
}

function segmentIntersectsCylinder(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cyl: SolidCylinder,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const ox = ax - cyl.x;
  const oz = az - cyl.z;
  const r = cyl.radius * 0.94;
  const a = dx * dx + dz * dz;
  let tMin = 0;
  let tMax = 1;

  if (a > 1e-7) {
    const b = ox * dx + oz * dz;
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - a * c;
    if (disc < 0) return false;
    const s = Math.sqrt(disc);
    tMin = Math.max(0, (-b - s) / a);
    tMax = Math.min(1, (-b + s) / a);
    if (tMin > tMax) return false;
  } else if (ox * ox + oz * oz > r * r) {
    return false;
  }

  const topY = cyl.y + cyl.height;
  const bottomY = cyl.y - 1.5;
  const yStart = ay + (by - ay) * tMin;
  const yEnd = ay + (by - ay) * tMax;
  return Math.max(yStart, yEnd) >= bottomY && Math.min(yStart, yEnd) <= topY;
}

export function hasLineOfSight(
  from: Point3,
  to: Point3,
  seed: number,
  rocks: readonly Rock[],
  cylinders: readonly SolidCylinder[] = [],
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dy, dz);
  if (length < 0.05) return true;

  for (const relay of RELAYS) {
    const baseY = groundHeight(relay.x, relay.z, seed);
    if (segmentIntersectsBox(
      from.x, from.y, from.z,
      to.x, to.y, to.z,
      relay.x, relay.z,
      relay.halfWidth, relay.halfDepth,
      baseY - 1, baseY + 16,
    )) {
      return false;
    }
  }

  for (const structure of structuresForSeed(seed)) {
    if (segmentIntersectsBox(
      from.x, from.y, from.z,
      to.x, to.y, to.z,
      structure.x, structure.z,
      structure.halfWidth, structure.halfDepth,
      structure.y - 1, structure.y + structure.height,
    )) {
      return false;
    }
  }

  for (const rock of rocks) {
    if (segmentIntersectsRock(from.x, from.y, from.z, to.x, to.y, to.z, rock)) {
      return false;
    }
  }

  for (const cyl of cylinders) {
    if (segmentIntersectsCylinder(from.x, from.y, from.z, to.x, to.y, to.z, cyl)) {
      return false;
    }
  }

  const steps = Math.max(2, Math.ceil(length / 2.5));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = from.x + dx * t;
    const y = from.y + dy * t;
    const z = from.z + dz * t;
    if (y < groundHeight(x, z, seed) + 0.35) return false;
  }
  return true;
}

export function createCombatState(seed: number, defeatedIds: ReadonlySet<string> = new Set()): CombatState {
  const enemies: Enemy[] = ENEMY_SPAWNS.map((spawn, spawnIndex) => {
    const spec = ENEMY_CONFIG[spawn.kind];
    const alive = !defeatedIds.has(spawn.id);
    const angle = spawnIndex * 1.15;
    const x = spawn.homeX + Math.cos(angle) * spawn.patrolRadius * 0.5;
    const z = spawn.homeZ + Math.sin(angle) * spawn.patrolRadius * 0.5;
    return {
      id: spawn.id,
      kind: spawn.kind,
      spawnIndex,
      x,
      y: groundHeight(x, z, seed) + spec.hoverHeight,
      z,
      vx: 0,
      vz: 0,
      yaw: angle + Math.PI * 0.5,
      homeX: spawn.homeX,
      homeZ: spawn.homeZ,
      patrolRadius: spawn.patrolRadius,
      patrolAngle: angle,
      hp: alive ? spec.maxHp : 0,
      maxHp: spec.maxHp,
      radius: spec.radius,
      alive,
      ai: 'patrol',
      alertTimer: 0,
      fireCooldown: spec.fireCooldown * 0.5,
      nextPod: 0,
      strafeDir: spawnIndex % 2 === 0 ? 1 : -1,
      hitFlash: 0,
      telegraphTimer: 0,
      phase: 1,
      shieldActive: false,
      shieldTimer: 3.8,
      vulnerableTimer: 0,
      barrageCount: 0,
    };
  });

  const projectiles: Projectile[] = Array.from({ length: MAX_PROJECTILES }, () => ({
    active: false,
    fromPlayer: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    damage: 0,
    life: 0,
  }));

  return {
    enemies,
    projectiles,
    turret: {
      yaw: 0,
      pitch: 0,
      targetId: null,
      cooldown: 0,
      nextBarrel: 0,
      recoil: [0, 0],
      muzzleFlash: [0, 0],
    },
    events: [],
    firedThisStep: false,
  };
}

export function resetCombatThreat(combat: CombatState): void {
  for (const projectile of combat.projectiles) projectile.active = false;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    if (enemy.ai !== 'patrol') enemy.ai = 'return';
    enemy.vx = 0;
    enemy.vz = 0;
    enemy.alertTimer = 0;
  }
  combat.turret.targetId = null;
  combat.turret.cooldown = 0;
  combat.turret.recoil[0] = 0;
  combat.turret.recoil[1] = 0;
  combat.turret.muzzleFlash[0] = 0;
  combat.turret.muzzleFlash[1] = 0;
  combat.firedThisStep = false;
}

function spawnProjectile(
  combat: CombatState,
  fromPlayer: boolean,
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  damage: number,
  life: number,
): boolean {
  for (const p of combat.projectiles) {
    if (p.active) continue;
    p.active = true;
    p.fromPlayer = fromPlayer;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.damage = damage;
    p.life = life;
    return true;
  }
  return false;
}

function keepEnemyClear(enemy: Enemy, enemies: readonly Enemy[], rocks: readonly Rock[], seed: number): void {
  // Never enter the safe zone around spawn.
  const sx = enemy.x - SAFE_ZONE.x;
  const sz = enemy.z - SAFE_ZONE.z;
  const sDist = Math.hypot(sx, sz);
  const safeMin = SAFE_ZONE.radius + enemy.radius;
  if (sDist < safeMin) {
    const nx = sDist > 1e-4 ? sx / sDist : 0;
    const nz = sDist > 1e-4 ? sz / sDist : -1;
    enemy.x = SAFE_ZONE.x + nx * safeMin;
    enemy.z = SAFE_ZONE.z + nz * safeMin;
  }

  // Avoid relay structures.
  for (const relay of RELAYS) {
    const dx = enemy.x - relay.x;
    const dz = enemy.z - relay.z;
    const padX = relay.halfWidth + enemy.radius + 1.2;
    const padZ = relay.halfDepth + enemy.radius + 1.2;
    if (Math.abs(dx) < padX && Math.abs(dz) < padZ) {
      const pushX = padX - Math.abs(dx);
      const pushZ = padZ - Math.abs(dz);
      if (pushX < pushZ) enemy.x += (dx >= 0 ? 1 : -1) * pushX;
      else enemy.z += (dz >= 0 ? 1 : -1) * pushZ;
    }
  }

  // Avoid world exploration structures.
  for (const structure of structuresForSeed(seed)) {
    const dx = enemy.x - structure.x;
    const dz = enemy.z - structure.z;
    const padX = structure.halfWidth + enemy.radius + 1.2;
    const padZ = structure.halfDepth + enemy.radius + 1.2;
    if (Math.abs(dx) < padX && Math.abs(dz) < padZ) {
      const pushX = padX - Math.abs(dx);
      const pushZ = padZ - Math.abs(dz);
      if (pushX < pushZ) enemy.x += (dx >= 0 ? 1 : -1) * pushX;
      else enemy.z += (dz >= 0 ? 1 : -1) * pushZ;
    }
  }

  // Avoid rocks.
  for (const rock of rocks) {
    const dx = enemy.x - rock.x;
    const dz = enemy.z - rock.z;
    const minDist = rock.radius + enemy.radius + 0.5;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist && enemy.y < rock.y + rock.size * 0.8 + 0.8) {
      const dist = Math.sqrt(distSq);
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      enemy.x = rock.x + nx * minDist;
      enemy.z = rock.z + nz * minDist;
    }
  }

  // Avoid stacking onto other alive enemies.
  for (const other of enemies) {
    if (other === enemy || !other.alive) continue;
    const dx = enemy.x - other.x;
    const dz = enemy.z - other.z;
    const minDist = enemy.radius + other.radius + 0.8;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      const push = (minDist - dist) * 0.5;
      enemy.x += nx * push;
      enemy.z += nz * push;
    }
  }

  // Keep enemy smoothly above terrain.
  const spec = ENEMY_CONFIG[enemy.kind];
  const minGround = groundHeight(enemy.x, enemy.z, seed) + spec.hoverHeight * 0.72;
  if (enemy.y < minGround) enemy.y = minGround;
}

function awardEnemyLoot(enemy: Enemy, supplies: SupplyState): number[] {
  const spec = ENEMY_CONFIG[enemy.kind];
  const dropped: number[] = [];
  for (let i = 0; i < spec.lootCount; i++) {
    const kind = spec.loot[(enemy.spawnIndex + i) % spec.loot.length];
    if (grantResource(supplies, kind, 1) > 0) dropped.push(kind);
  }
  return dropped;
}

function segmentDistSqToPoint(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  px: number, py: number, pz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const t = lenSq > 1e-8
    ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq))
    : 0;
  const dx = ax + abx * t - px;
  const dy = ay + aby * t - py;
  const dz = az + abz * t - pz;
  return dx * dx + dy * dy + dz * dz;
}

function segmentDistSqXZ(
  ax: number, az: number,
  bx: number, bz: number,
  px: number, pz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  const t = lenSq > 1e-8
    ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq))
    : 0;
  const dx = ax + abx * t - px;
  const dz = az + abz * t - pz;
  return dx * dx + dz * dz;
}

function isHostileState(ai: EnemyAIState): boolean {
  return ai === 'alert' || ai === 'chase' || ai === 'attack';
}

export function stepCombat(
  combat: CombatState,
  rover: Pose,
  supplies: SupplyState,
  fireHeld: boolean,
  rocks: readonly Rock[],
  seed: number,
  dt: number,
  autoDefense = true,
  cylinders: readonly SolidCylinder[] = [],
): boolean {
  combat.events.length = 0;
  combat.firedThisStep = false;

  const roverGroundY = groundHeight(rover.x, rover.z, seed);
  const roverCenter: Point3 = { x: rover.x, y: roverGroundY + 1.35, z: rover.z };
  const playerInSafeZone = Math.hypot(rover.x - SAFE_ZONE.x, rover.z - SAFE_ZONE.z) < SAFE_ZONE.radius;

  const sinRover = Math.sin(rover.yaw);
  const cosRover = Math.cos(rover.yaw);
  const turretOrigin: Point3 = {
    x: rover.x + sinRover * TURRET_CONFIG.mountZ,
    y: roverGroundY + TURRET_CONFIG.mountY,
    z: rover.z + cosRover * TURRET_CONFIG.mountZ,
  };

  // Decay turret timers and feedback.
  const turret = combat.turret;
  turret.cooldown = Math.max(0, turret.cooldown - dt);
  for (let i = 0; i < 2; i++) {
    turret.recoil[i] = Math.max(0, turret.recoil[i] - dt * 6.5);
    turret.muzzleFlash[i] = Math.max(0, turret.muzzleFlash[i] - dt * 11);
  }

  // Acquire nearest visible enemy inside turret range, prioritizing hostile drones.
  let bestTarget: Enemy | undefined;
  let bestHostile = false;
  let bestDistSq = TURRET_CONFIG.range * TURRET_CONFIG.range;
  const maxRangeSq = TURRET_CONFIG.range * TURRET_CONFIG.range;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    const dx = enemy.x - turretOrigin.x;
    const dy = enemy.y - turretOrigin.y;
    const dz = enemy.z - turretOrigin.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq > maxRangeSq) continue;
    const hostile = isHostileState(enemy.ai);
    if (bestHostile && !hostile) continue;
    if (hostile === bestHostile && distSq >= bestDistSq) continue;
    if (!hasLineOfSight(turretOrigin, { x: enemy.x, y: enemy.y, z: enemy.z }, seed, rocks, cylinders)) continue;
    bestHostile = hostile;
    bestDistSq = distSq;
    bestTarget = enemy;
  }

  let desiredYaw = 0;
  let desiredPitch = 0;
  let shotPitch = 0;
  turret.targetId = bestTarget ? bestTarget.id : null;
  if (bestTarget) {
    const baseDist = Math.sqrt(bestDistSq);
    const leadTime = Math.min(0.65, baseDist / TURRET_CONFIG.projectileSpeed);
    const aimX = bestTarget.x + bestTarget.vx * leadTime - turretOrigin.x;
    const aimY = bestTarget.y - turretOrigin.y;
    const aimZ = bestTarget.z + bestTarget.vz * leadTime - turretOrigin.z;
    const horiz = Math.hypot(aimX, aimZ);
    const worldYaw = Math.atan2(-aimX, -aimZ);
    const rawPitch = Math.atan2(aimY, Math.max(0.01, horiz));
    desiredYaw = wrapAngle(worldYaw - rover.yaw);
    desiredPitch = Math.max(TURRET_CONFIG.minPitch, Math.min(TURRET_CONFIG.maxPitch, rawPitch));
    shotPitch = Math.max(TURRET_CONFIG.shotMinPitch, Math.min(TURRET_CONFIG.maxPitch, rawPitch));
  }

  turret.yaw = approachAngle(turret.yaw, desiredYaw, TURRET_CONFIG.turnRate * dt);
  const pitchDiff = desiredPitch - turret.pitch;
  const maxPitchStep = TURRET_CONFIG.pitchRate * dt;
  turret.pitch += Math.max(-maxPitchStep, Math.min(maxPitchStep, pitchDiff));

  const targetHostile = bestTarget !== undefined && isHostileState(bestTarget.ai);
  const aligned = bestTarget !== undefined && Math.abs(wrapAngle(desiredYaw - turret.yaw)) < 0.24;
  const autoAllowed = autoDefense && supplies.energy >= ENERGY_CONFIG.autoDefenseReserve;
  const wantsFire = fireHeld || (autoAllowed && targetHostile && aligned);

  // Fire alternating twin barrels if triggered (manually or via auto-defense) and powered.
  const shotCost = TURRET_CONFIG.energyCost * turretCostMultiplier(supplies.upgrades);
  const shotDamage = TURRET_CONFIG.damage + turretDamageBonus(supplies.upgrades);
  // Active manual fire rewards focus: faster cadence & +25% dmg; auto-defense assists safely at 85% dmg / slower cadence.
  const isManualShot = fireHeld;
  const effectiveDamage = isManualShot ? shotDamage * 1.25 : shotDamage * 0.85;
  const effectiveCooldown = isManualShot ? TURRET_CONFIG.fireCooldown : TURRET_CONFIG.fireCooldown * 1.28;
  if (wantsFire && turret.cooldown <= 0 && supplies.energy >= shotCost && supplies.durability > 0) {
    const barrel = turret.nextBarrel;
    const worldYaw = rover.yaw + turret.yaw;
    const firePitch = aligned ? shotPitch : turret.pitch;
    const cosPitch = Math.cos(firePitch);
    const sinPitch = Math.sin(firePitch);
    const dirX = -Math.sin(worldYaw) * cosPitch;
    const dirY = sinPitch;
    const dirZ = -Math.cos(worldYaw) * cosPitch;
    const rightX = Math.cos(worldYaw);
    const rightZ = -Math.sin(worldYaw);
    const lateral = (barrel === 0 ? -1 : 1) * TURRET_CONFIG.barrelX;
    const muzzleX = turretOrigin.x + rightX * lateral + dirX * TURRET_CONFIG.muzzleZ;
    const muzzleY = turretOrigin.y + Math.sin(turret.pitch) * TURRET_CONFIG.muzzleZ;
    const muzzleZ = turretOrigin.z + rightZ * lateral + dirZ * TURRET_CONFIG.muzzleZ;

    if (spawnProjectile(
      combat,
      true,
      muzzleX,
      muzzleY,
      muzzleZ,
      dirX * TURRET_CONFIG.projectileSpeed,
      dirY * TURRET_CONFIG.projectileSpeed,
      dirZ * TURRET_CONFIG.projectileSpeed,
      effectiveDamage,
      TURRET_CONFIG.projectileLife,
    )) {
      supplies.energy = Math.max(0, supplies.energy - shotCost);
      turret.cooldown = effectiveCooldown;
      turret.recoil[barrel] = 1;
      turret.muzzleFlash[barrel] = 1;
      turret.nextBarrel = barrel === 0 ? 1 : 0;
      combat.firedThisStep = true;
      combat.events.push({ type: 'shot', fromPlayer: true, x: muzzleX, y: muzzleY, z: muzzleZ, barrel });
    }
  }

  // Update nearby alive enemies.
  const activeDistSq = ACTIVE_ENEMY_RANGE * ACTIVE_ENEMY_RANGE;
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5);
    enemy.telegraphTimer = Math.max(0, enemy.telegraphTimer - dt);
    if (enemy.kind === 'boss') {
      const hpRatio = enemy.hp / enemy.maxHp;
      const nextPhase: 1 | 2 | 3 = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;
      if (nextPhase > enemy.phase) {
        enemy.phase = nextPhase;
        enemy.shieldActive = true;
        enemy.vulnerableTimer = 0;
        enemy.shieldTimer = nextPhase === 3 ? 3.0 : 3.8;
        enemy.telegraphTimer = 0.7;
        combat.events.push({ type: 'phase', enemyId: enemy.id, phase: nextPhase as 2 | 3, x: enemy.x, y: enemy.y, z: enemy.z });
      }
      if (enemy.phase >= 2) {
        if (enemy.vulnerableTimer > 0) {
          enemy.vulnerableTimer = Math.max(0, enemy.vulnerableTimer - dt);
          enemy.shieldActive = false;
          if (enemy.vulnerableTimer <= 0) {
            enemy.shieldActive = true;
            enemy.shieldTimer = enemy.phase === 3 ? 3.0 : 3.8;
          }
        } else if (enemy.shieldActive) {
          enemy.shieldTimer -= dt;
          if (enemy.shieldTimer <= 0) {
            enemy.shieldActive = false;
            enemy.vulnerableTimer = enemy.phase === 3 ? 4.0 : 3.5;
            enemy.telegraphTimer = 0.9;
            enemy.fireCooldown = Math.min(enemy.fireCooldown, 0.55);
          }
        }
      } else {
        enemy.shieldActive = false;
        enemy.vulnerableTimer = 0;
      }
    }
    const dRoverX = rover.x - enemy.x;
    const dRoverZ = rover.z - enemy.z;
    const distToRoverSq = dRoverX * dRoverX + dRoverZ * dRoverZ;
    if (distToRoverSq > activeDistSq && enemy.ai === 'patrol') continue;

    const spec = ENEMY_CONFIG[enemy.kind];
    const distToRover = Math.sqrt(distToRoverSq);
    const distToHome = Math.hypot(enemy.homeX - enemy.x, enemy.homeZ - enemy.z);
    enemy.fireCooldown = Math.max(0, enemy.fireCooldown - dt);

    const canSeePlayer = !playerInSafeZone && distToRover <= spec.loseRange &&
      hasLineOfSight({ x: enemy.x, y: enemy.y, z: enemy.z }, roverCenter, seed, rocks, cylinders);

    // State machine transitions.
    if (enemy.ai === 'patrol') {
      if (!playerInSafeZone && distToRover <= spec.detectRange && canSeePlayer) {
        enemy.ai = 'alert';
        enemy.alertTimer = spec.alertDuration;
      }
    } else if (enemy.ai === 'alert') {
      enemy.alertTimer -= dt;
      if (playerInSafeZone || distToRover > spec.loseRange) {
        enemy.ai = 'return';
      } else if (enemy.alertTimer <= 0) {
        if (distToRover <= spec.attackRange && canSeePlayer) {
          enemy.ai = 'attack';
          enemy.fireCooldown = Math.max(enemy.fireCooldown, spec.attackWarmup);
        } else {
          enemy.ai = 'chase';
        }
      }
    } else if (enemy.ai === 'chase') {
      if (playerInSafeZone || distToRover > spec.loseRange || distToHome > spec.leash) {
        enemy.ai = 'return';
      } else if (distToRover <= spec.attackRange && canSeePlayer) {
        enemy.ai = 'attack';
        enemy.fireCooldown = Math.max(enemy.fireCooldown, spec.attackWarmup);
      }
    } else if (enemy.ai === 'attack') {
      if (playerInSafeZone || distToRover > spec.loseRange || distToHome > spec.leash) {
        enemy.ai = 'return';
      } else if (distToRover > spec.attackRange * 1.15 || !canSeePlayer) {
        enemy.ai = 'chase';
      }
    } else if (enemy.ai === 'return') {
      if (!playerInSafeZone && distToRover <= spec.detectRange * 0.8 && distToHome < spec.leash * 0.7 && canSeePlayer) {
        enemy.ai = 'alert';
        enemy.alertTimer = spec.alertDuration;
      } else if (distToHome <= enemy.patrolRadius + 1.5) {
        enemy.ai = 'patrol';
      }
    }

    // Steering and movement per AI state.
    let targetVx = 0;
    let targetVz = 0;
    let desiredFacing = enemy.yaw;

    if (enemy.ai === 'patrol') {
      const orbitRate = spec.patrolSpeed / Math.max(4, enemy.patrolRadius);
      enemy.patrolAngle += orbitRate * dt;
      const goalX = enemy.homeX + Math.cos(enemy.patrolAngle) * enemy.patrolRadius;
      const goalZ = enemy.homeZ + Math.sin(enemy.patrolAngle) * enemy.patrolRadius;
      const gx = goalX - enemy.x;
      const gz = goalZ - enemy.z;
      const gd = Math.hypot(gx, gz);
      if (gd > 0.1) {
        targetVx = (gx / gd) * spec.patrolSpeed;
        targetVz = (gz / gd) * spec.patrolSpeed;
        desiredFacing = Math.atan2(-gx, -gz);
      }
    } else if (enemy.ai === 'alert') {
      desiredFacing = Math.atan2(-dRoverX, -dRoverZ);
    } else if (enemy.ai === 'chase') {
      const inv = distToRover > 0.01 ? 1 / distToRover : 0;
      targetVx = dRoverX * inv * spec.speed;
      targetVz = dRoverZ * inv * spec.speed;
      desiredFacing = Math.atan2(-dRoverX, -dRoverZ);
    } else if (enemy.ai === 'attack') {
      const inv = distToRover > 0.01 ? 1 / distToRover : 0;
      const nx = dRoverX * inv;
      const nz = dRoverZ * inv;
      const radialBias = distToRover < spec.preferredRange * 0.8 ? -0.65
        : distToRover > spec.preferredRange * 1.25 ? 0.55 : 0;
      const strafeSpeed = enemy.kind === 'scout' ? 0.72 : 0.35;
      targetVx = (nx * radialBias - nz * enemy.strafeDir * strafeSpeed) * spec.speed;
      targetVz = (nz * radialBias + nx * enemy.strafeDir * strafeSpeed) * spec.speed;
      desiredFacing = Math.atan2(-dRoverX, -dRoverZ);

      if (enemy.fireCooldown <= 0.45 && enemy.fireCooldown > 0 && canSeePlayer && (enemy.kind === 'guardian' || enemy.kind === 'boss')) {
        enemy.telegraphTimer = Math.max(enemy.telegraphTimer, 0.25);
      }
      if (enemy.fireCooldown <= 0 && canSeePlayer && supplies.durability > 0) {
        const rightX = Math.cos(enemy.yaw);
        const rightZ = -Math.sin(enemy.yaw);
        const isHeavy = enemy.kind === 'guardian' || enemy.kind === 'boss';
        const podScale = enemy.kind === 'boss' ? 1.42 : 1;
        const sideOffset = isHeavy ? (enemy.nextPod === 0 ? -1.1 : 1.1) * podScale : 0;
        const forwardOffset = isHeavy ? 1.85 * podScale : 0.6;
        const muzzleX = enemy.x - Math.sin(enemy.yaw) * forwardOffset + rightX * sideOffset;
        const muzzleY = enemy.y - (isHeavy ? 0.24 * podScale : 0.12);
        const muzzleZ = enemy.z - Math.cos(enemy.yaw) * forwardOffset + rightZ * sideOffset;
        const aimX = roverCenter.x - muzzleX;
        const aimY = roverCenter.y - muzzleY;
        const aimZ = roverCenter.z - muzzleZ;
        const aimLen = Math.hypot(aimX, aimY, aimZ);
        if (aimLen > 0.1) {
          const speed = spec.projectileSpeed;
          const dirX = aimX / aimLen;
          const dirY = aimY / aimLen;
          const dirZ = aimZ / aimLen;
          const angles = enemy.kind === 'boss'
            ? (enemy.phase === 3
              ? [-0.36, -0.21, -0.07, 0.07, 0.21, 0.36]
              : enemy.phase === 2
                ? [-0.26, -0.13, 0, 0.13, 0.26]
                : ((enemy.barrageCount + 1) % 3 === 0 ? [-0.15, 0, 0.15] : [((enemy.spawnIndex + enemy.nextPod) % 2 === 0 ? 1 : -1) * 0.035]))
            : [((enemy.spawnIndex + enemy.nextPod) % 2 === 0 ? 1 : -1) * 0.035];
          enemy.barrageCount++;
          for (const spread of angles) {
            const cosS = Math.cos(spread);
            const sinS = Math.sin(spread);
            spawnProjectile(
              combat,
              false,
              muzzleX,
              muzzleY,
              muzzleZ,
              (dirX * cosS - dirZ * sinS) * speed,
              dirY * speed,
              (dirX * sinS + dirZ * cosS) * speed,
              spec.damage,
              spec.projectileLife,
            );
          }
          enemy.fireCooldown = enemy.kind === 'boss'
            ? spec.fireCooldown * (enemy.phase === 3 ? 0.68 : enemy.phase === 2 ? 0.8 : 1)
            : spec.fireCooldown;
          enemy.nextPod = enemy.nextPod === 0 ? 1 : 0;
          combat.events.push({ type: 'shot', fromPlayer: false, x: muzzleX, y: muzzleY, z: muzzleZ });
        }
      }
    } else if (enemy.ai === 'return') {
      const hx = enemy.homeX - enemy.x;
      const hz = enemy.homeZ - enemy.z;
      const hd = Math.hypot(hx, hz);
      if (hd > 0.1) {
        targetVx = (hx / hd) * spec.speed;
        targetVz = (hz / hd) * spec.speed;
        desiredFacing = Math.atan2(-hx, -hz);
      }
    }

    const blend = 1 - Math.exp(-5.5 * dt);
    enemy.vx += (targetVx - enemy.vx) * blend;
    enemy.vz += (targetVz - enemy.vz) * blend;
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    enemy.yaw = approachAngle(enemy.yaw, desiredFacing, spec.turnRate * dt);
    keepEnemyClear(enemy, combat.enemies, rocks, seed);

    const desiredY = groundHeight(enemy.x, enemy.z, seed) + spec.hoverHeight;
    enemy.y += (desiredY - enemy.y) * (1 - Math.exp(-4.5 * dt));
  }

  // Advance pooled projectiles and resolve collisions.
  for (const p of combat.projectiles) {
    if (!p.active) continue;
    const prevX = p.x;
    const prevY = p.y;
    const prevZ = p.z;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.life -= dt;

    if (p.life <= 0) {
      p.active = false;
      continue;
    }

    if (!hasLineOfSight({ x: prevX, y: prevY, z: prevZ }, { x: p.x, y: p.y, z: p.z }, seed, rocks, cylinders)) {
      p.active = false;
      combat.events.push({ type: 'hit', isPlayer: false, hitKind: 'world', x: p.x, y: p.y, z: p.z });
      continue;
    }

    if (p.fromPlayer) {
      for (const enemy of combat.enemies) {
        if (!enemy.alive) continue;
        const hitR = enemy.radius + 0.55;
        if (segmentDistSqToPoint(prevX, prevY, prevZ, p.x, p.y, p.z, enemy.x, enemy.y, enemy.z) <= hitR * hitR) {
          p.active = false;
          const dmgMult = enemy.shieldActive
            ? 0.15
            : enemy.vulnerableTimer > 0
              ? (enemy.phase === 3 ? 2.0 : 1.75)
              : 1;
          const appliedDamage = p.damage * dmgMult;
          enemy.hp = Math.max(0, enemy.hp - appliedDamage);
          enemy.hitFlash = 1;
          if (enemy.ai === 'patrol' || enemy.ai === 'return') {
            enemy.ai = 'alert';
            enemy.alertTimer = 0.25;
          }
          const hitKind: HitKind = enemy.shieldActive
            ? 'shield'
            : enemy.vulnerableTimer > 0
              ? 'crit'
              : 'normal';
          combat.events.push({ type: 'hit', isPlayer: false, x: p.x, y: p.y, z: p.z, hitKind });
          if (enemy.hp <= 0) {
            enemy.alive = false;
            enemy.vx = 0;
            enemy.vz = 0;
            supplies.defeated.add(enemy.id);
            const loot = awardEnemyLoot(enemy, supplies);
            combat.events.push({
              type: 'destroyed',
              enemyId: enemy.id,
              kind: enemy.kind,
              x: enemy.x,
              y: enemy.y,
              z: enemy.z,
              loot,
            });
          }
          break;
        }
      }
    } else {
      const minY = Math.min(prevY, p.y);
      const maxY = Math.max(prevY, p.y);
      const inY = maxY >= roverGroundY - 0.1 && minY <= roverGroundY + 2.9;
      if (inY && segmentDistSqXZ(prevX, prevZ, p.x, p.z, rover.x, rover.z) <= 1.65 * 1.65) {
        p.active = false;
        const dmg = p.damage * damageTakenMultiplier(supplies.modules);
        supplies.durability = Math.max(0, supplies.durability - dmg);
        combat.events.push({ type: 'hit', isPlayer: true, x: p.x, y: p.y, z: p.z, sourceX: prevX - p.vx * 0.25, sourceZ: prevZ - p.vz * 0.25 });
      }
    }
  }

  return combat.firedThisStep;
}
