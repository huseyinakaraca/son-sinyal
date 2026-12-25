import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { AudioManager } from '../../src/audio/audioManager';
import { CATEGORY_COOLDOWN_MS, DEFAULT_AUDIO_SETTINGS } from '../../src/audio/audioConfig';
import { cameraLimit } from '../../src/game/camera';
import { hasLineOfSight } from '../../src/game/combat';
import { DRIVE_STEP, TOP_SPEED, createRoverState, recoverRoverPose, stepDrive } from '../../src/game/drive';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { readSettings, writeSettings } from '../../src/game/settings';
import { cargoSize, createSupplies, discardResource, grantResource, recoverRoverSupplies } from '../../src/game/supplies';
import { CombatFx } from '../../src/render/combatFx';
import { landmarkCollidersForSeed, landmarksForSeed, rotateLocal } from '../../src/world/landmarks';
import { MEDIUM_ROCK_SIZE, NearbyObstacles, SMALL_ROCK_SIZE, biomeOutcropsInChunk } from '../../src/world/obstacles';
import { CHUNK_SIZE, DEFAULT_SEED, chunkCoordinate, groundHeight } from '../../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('v0.18.0 final optimization and release candidate checks', () => {
  it('hides idle CombatFx InstancedMesh pools and re-hides them after particles expire', () => {
    const fx = new CombatFx();
    const pools = fx.group.children as InstancedMesh[];
    expect(pools).toHaveLength(4);
    for (const pool of pools) {
      expect(pool.visible).toBe(false);
      expect(pool.count).toBe(0);
    }

    // Idle update must keep all pools hidden.
    fx.update([], 0.016, DEFAULT_SEED, 0);
    for (const pool of pools) {
      expect(pool.visible).toBe(false);
      expect(pool.count).toBe(0);
    }

    // Emit a destroyed event so flash + debris pools activate.
    fx.emit([{ type: 'destroyed', enemyId: 'test-scout', kind: 'scout', x: 0, y: 2, z: 0, loot: [0] }]);
    fx.update([], 0.016, DEFAULT_SEED, 0);
    expect(pools.some(p => p.visible && p.count > 0)).toBe(true);

    // Advance well past max particle lifetime so every pool empties and hides again.
    for (let i = 0; i < 160; i++) {
      fx.update([], 0.05, DEFAULT_SEED, 0);
    }
    for (const pool of pools) {
      expect(pool.visible).toBe(false);
      expect(pool.count).toBe(0);
    }
  });

  it('recovers stranded rover supplies without resetting inventory, relays, or reward flags', () => {
    const state = createSupplies(0, 0, new Set([0, 2]), ['kizil'], true);
    grantResource(state, 0, 2);
    grantResource(state, 1, 1);
    grantResource(state, 2, 3);
    state.defenseRewarded = true;
    state.explorationRewarded = true;
    state.signalSent = true;
    const beforeCargo = [...state.cargo];
    const beforeEarned = [...state.earned];

    recoverRoverSupplies(state);

    expect(state.energy).toBeGreaterThan(0);
    expect(state.durability).toBeGreaterThan(0);
    expect(state.cargo).toEqual(beforeCargo);
    expect(state.earned).toEqual(beforeEarned);
    expect(state.repaired.has('kizil')).toBe(true);
    expect(state.defenseRewarded).toBe(true);
    expect(state.explorationRewarded).toBe(true);
    expect(state.signalSent).toBe(true);
  });

  it('mutes audio while suspended, enforces category cooldowns, and disposes safely', () => {
    const audio = new AudioManager(DEFAULT_AUDIO_SETTINGS);
    expect(audio.effectiveGain('turret')).toBeGreaterThan(0);
    expect(audio.effectiveGain('engine')).toBeGreaterThan(0);

    audio.setSuspended(true);
    expect(audio.effectiveGain('turret')).toBe(0);
    expect(audio.effectiveGain('engine')).toBe(0);

    audio.setSuspended(false);
    expect(audio.effectiveGain('turret')).toBeGreaterThan(0);

    const collisionCd = CATEGORY_COOLDOWN_MS.collision ?? 0;
    expect(collisionCd).toBeGreaterThan(0);
    audio.markTriggered('collision', 1000);
    expect(audio.isOnCooldown('collision', 1000 + collisionCd - 1)).toBe(true);
    expect(audio.isOnCooldown('collision', 1000 + collisionCd + 1)).toBe(false);

    expect(() => audio.dispose()).not.toThrow();
  });

  it('migrates legacy v2/v3 checkpoints and preserves v4 cargo discard and v0.17.2 touch settings', () => {
    const storage = memoryStorage();
    storage.setItem('son-sinyal:checkpoint', JSON.stringify({
      version: 3,
      seed: DEFAULT_SEED,
      x: 12,
      z: -18,
      yaw: 0.4,
      energy: 65,
      durability: 80,
      collected: [0, 2, 10],
      discovered: true,
      repaired: ['kuzey'],
    }));
    const migrated = readCheckpoint(storage);
    expect(migrated.version).toBe(4);
    expect(migrated.x).toBe(12);
    expect(migrated.z).toBe(-18);
    expect(migrated.supplies.discovered).toBe(true);
    expect(migrated.supplies.collected.size).toBe(3);
    expect(migrated.supplies.repaired.has('kuzey')).toBe(true);

    // Grant resources, discard part of stack, verify round-trip save integrity.
    grantResource(migrated.supplies, 2, 5);
    const sizeBefore = cargoSize(migrated.supplies);
    const removed = discardResource(migrated.supplies, 2, 3);
    expect(removed).toBe(3);
    expect(cargoSize(migrated.supplies)).toBe(sizeBefore - 3);
    writeCheckpoint(storage, migrated.seed, { x: migrated.x, z: migrated.z, yaw: migrated.yaw }, migrated.supplies, migrated.tick, null);
    const reloaded = readCheckpoint(storage);
    expect(reloaded.supplies.cargo[2]).toBe(migrated.supplies.cargo[2]);
    expect(reloaded.supplies.repaired.has('kuzey')).toBe(true);

    // Verify v0.17.2 touch settings remain intact.
    writeSettings(storage, {
      quality: 'high',
      autoDefense: false,
      cameraShake: true,
      uiScale: 'normal',
      radioMode: 'long',
      touchSize: 'large',
      touchHeight: 'high',
      audio: DEFAULT_AUDIO_SETTINGS,
    });
    const settings = readSettings(storage, true);
    expect(settings.touchSize).toBe('large');
    expect(settings.touchHeight).toBe('high');
    expect(settings.radioMode).toBe('long');
  });

  it('blocks sandstone arch pillars while keeping the central archway open for rover, camera, and LOS', () => {
    const arch = landmarksForSeed(DEFAULT_SEED).find(l => l.id === 'landmark-arch-1')!;
    const colliders = landmarkCollidersForSeed(DEFAULT_SEED).filter(c => c.landmarkId === arch.id);
    expect(colliders).toHaveLength(2);

    // Direction perpendicular to the arch span (through the archway).
    const fx = Math.sin(arch.yaw);
    const fz = Math.cos(arch.yaw);

    // 1. Driving straight through the center passes cleanly past the arch.
    const startCenterX = arch.x - fx * 9;
    const startCenterZ = arch.z - fz * 9;
    const centerRover = createRoverState({ x: startCenterX, z: startCenterZ, yaw: Math.atan2(-fx, -fz) });
    for (let i = 0; i < 160; i++) stepDrive(centerRover, { throttle: 1, steer: 0 }, DRIVE_STEP, colliders);
    const alongCenter = (centerRover.x - arch.x) * fx + (centerRover.z - arch.z) * fz;
    expect(alongCenter).toBeGreaterThan(5);

    // 2. Driving straight into each pillar is blocked.
    for (const pillar of colliders) {
      const startX = pillar.x - fx * 9;
      const startZ = pillar.z - fz * 9;
      const r = createRoverState({ x: startX, z: startZ, yaw: Math.atan2(-fx, -fz) });
      for (let i = 0; i < 160; i++) stepDrive(r, { throttle: 1, steer: 0 }, DRIVE_STEP, colliders);
      const alongPillar = (r.x - pillar.x) * fx + (r.z - pillar.z) * fz;
      expect(alongPillar).toBeLessThan(0);
      expect(Math.hypot(r.x - pillar.x, r.z - pillar.z)).toBeGreaterThan(pillar.radius + 1.0);
    }

    // 3. Line of sight and camera are clear through the opening and blocked by a solid pillar.
    const groundY = arch.y + 1.8;
    expect(hasLineOfSight(
      { x: arch.x - fx * 8, y: groundY, z: arch.z - fz * 8 },
      { x: arch.x + fx * 8, y: groundY, z: arch.z + fz * 8 },
      DEFAULT_SEED,
      [],
      colliders,
    )).toBe(true);
    const p0 = colliders[0];
    expect(hasLineOfSight(
      { x: p0.x - fx * 8, y: p0.y + 2.0, z: p0.z - fz * 8 },
      { x: p0.x + fx * 8, y: p0.y + 2.0, z: p0.z + fz * 8 },
      DEFAULT_SEED,
      [],
      colliders,
    )).toBe(false);

    const flatGround = () => -10;
    const camOpen = cameraLimit(
      { x: arch.x - fx * 8, y: groundY, z: arch.z - fz * 8 },
      { x: arch.x + fx * 8, y: groundY, z: arch.z + fz * 8 },
      flatGround,
      [],
      [],
      0.34,
      colliders,
    );
    const camBlocked = cameraLimit(
      { x: p0.x - fx * 8, y: p0.y + 2.0, z: p0.z - fz * 8 },
      { x: p0.x + fx * 8, y: p0.y + 2.0, z: p0.z + fz * 8 },
      flatGround,
      [],
      [],
      0.34,
      colliders,
    );
    expect(camOpen).toBe(1);
    expect(camBlocked).toBeLessThan(0.5);
  });

  it('blocks crystal groves, EM pylons, basalt megacolumns, and glacier walls', () => {
    const colliders = landmarkCollidersForSeed(DEFAULT_SEED);
    for (const kind of ['crystal', 'em', 'basalt', 'ice'] as const) {
      const lm = landmarksForSeed(DEFAULT_SEED).find(l => l.kind === kind)!;
      const lmCols = colliders.filter(c => c.landmarkId === lm.id);
      expect(lmCols.length).toBeGreaterThan(0);
      const target = lmCols[0];
      const rover = createRoverState({ x: target.x, z: target.z + 10, yaw: 0 });
      for (let i = 0; i < 160; i++) stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP, lmCols);
      expect(rover.z).toBeGreaterThan(target.z + target.radius + 1.0);
    }
  });

  it('keeps biome outcrops deterministic, rock tiers tuned, and solid cylinders in NearbyObstacles', () => {
    expect(SMALL_ROCK_SIZE).toBe(0.8);
    expect(MEDIUM_ROCK_SIZE).toBe(1.0);

    // Search a chunk inside Kristal Havzası for deterministic outcrops.
    const kristalCx = chunkCoordinate(360);
    const kristalCz = chunkCoordinate(0);
    const first = biomeOutcropsInChunk(kristalCx, kristalCz, DEFAULT_SEED);
    const second = biomeOutcropsInChunk(kristalCx, kristalCz, DEFAULT_SEED);
    expect(first).toEqual(second);

    const obstacles = new NearbyObstacles(DEFAULT_SEED);
    obstacles.update((kristalCx + 0.5) * CHUNK_SIZE, (kristalCz + 0.5) * CHUNK_SIZE);
    for (const outcrop of first) {
      expect(obstacles.solidCylinders).toContainEqual(outcrop);
      expect(obstacles.footprints).toContainEqual(outcrop);
    }
  });

  it('prevents high-speed tunneling and rescues legacy saves trapped inside landmark pillars', () => {
    const pillar = [{ x: 0, z: -10, radius: 1.0 }];
    const fast = { ...createRoverState({ x: 0, z: -7.5, yaw: 0 }), speed: TOP_SPEED };
    // Large frame step dt = 0.08 -> travel = 1.28 m (> 0.5 m substep threshold).
    stepDrive(fast, { throttle: 1, steer: 0 }, 0.08, pillar);
    expect(fast.z).toBeGreaterThan(-10 + pillar[0].radius);

    // Legacy save sitting inside a sandstone arch pillar rescues cleanly nearby (not (0, 0)).
    const arch = landmarksForSeed(DEFAULT_SEED).find(l => l.id === 'landmark-arch-1')!;
    const archCols = landmarkCollidersForSeed(DEFAULT_SEED).filter(c => c.landmarkId === arch.id);
    const [px, pz] = rotateLocal(arch.x, arch.z, -4.2 * arch.scale, 0, arch.yaw);
    const trappedArch = createRoverState({ x: px, z: pz, yaw: 0 });
    recoverRoverPose(trappedArch, archCols);
    expect(Math.hypot(trappedArch.x, trappedArch.z)).toBeGreaterThan(20);
    expect(Math.hypot(trappedArch.x - px, trappedArch.z - pz)).toBeLessThan(20);
    expect(Math.hypot(trappedArch.x - archCols[0].x, trappedArch.z - archCols[0].z)).toBeGreaterThan(archCols[0].radius + 1.2);

    // Legacy save sitting inside a basalt megacolumn rescues cleanly nearby (not (0, 0)).
    const basalt = landmarksForSeed(DEFAULT_SEED).find(l => l.id === 'landmark-basalt-1')!;
    const basaltCols = landmarkCollidersForSeed(DEFAULT_SEED).filter(c => c.landmarkId === basalt.id);
    const trappedBasalt = createRoverState({ x: basalt.x, z: basalt.z, yaw: 0 });
    recoverRoverPose(trappedBasalt, basaltCols);
    expect(Math.hypot(trappedBasalt.x, trappedBasalt.z)).toBeGreaterThan(50);
    expect(Math.hypot(trappedBasalt.x - basalt.x, trappedBasalt.z - basalt.z)).toBeLessThan(26);
    for (const c of basaltCols) {
      expect(Math.hypot(trappedBasalt.x - c.x, trappedBasalt.z - c.z)).toBeGreaterThan(c.radius + 1.0);
    }
    expect(groundHeight(trappedBasalt.x, trappedBasalt.z, DEFAULT_SEED)).toBeTypeOf('number');
  });
});
