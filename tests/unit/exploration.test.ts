import { describe, expect, it } from 'vitest';
import { hasLineOfSight } from '../../src/game/combat';
import { DRIVE_STEP, createRoverState, stepDrive } from '../../src/game/drive';
import {
  EXPLORATION_REWARD,
  completeExplorationMission,
  discoverNearbyStructure,
  explorationProgress,
  interactWithStructure,
  isExplorationUnlocked,
} from '../../src/game/mission';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { CARGO_CAPACITY, ResourceField, cargoSize, createSupplies } from '../../src/game/supplies';
import { NearbyObstacles, RELAYS, rocksInChunk } from '../../src/world/obstacles';
import { LORE_LOGS, structuresForSeed } from '../../src/world/structures';
import { CHUNK_SIZE, DEFAULT_SEED, chunkCoordinate, trailCenter } from '../../src/world/terrain';

function memoryStorage() {
  let raw = '';
  return {
    getItem: () => raw,
    setItem: (_k: string, v: string) => { raw = v; },
  };
}

describe('seeded structures placement & clearances', () => {
  it('reproduces all 4 structures deterministically and varies by seed', () => {
    const a = structuresForSeed(DEFAULT_SEED);
    const b = structuresForSeed(DEFAULT_SEED);
    const c = structuresForSeed(DEFAULT_SEED + 7);
    expect(a).toEqual(b);
    expect(a).toHaveLength(8);
    expect(new Set(a.map(s => s.kind))).toEqual(new Set(['station', 'research', 'wreck', 'mine', 'crystalLab', 'lavaCore', 'northStation', 'signalCenter']));
    expect(a[0].x).not.toBe(c[0].x);
  });

  it('places an accessible station near launch and clears trail, relays, rocks and starter resources', () => {
    const sites = structuresForSeed(DEFAULT_SEED);
    const station = sites.find(s => s.kind === 'station')!;
    expect(Math.hypot(station.x, station.z)).toBeLessThan(65);

    const resources = new ResourceField(DEFAULT_SEED);
    resources.update(0, 0);

    for (const site of sites) {
      expect(Math.abs(site.x - trailCenter(site.z))).toBeGreaterThan(site.halfWidth + 8);
      for (const relay of RELAYS) {
        expect(Math.hypot(site.x - relay.x, site.z - relay.z)).toBeGreaterThan(site.clearanceRadius + 5);
      }
      const cx = chunkCoordinate(site.x);
      const cz = chunkCoordinate(site.z);
      for (const rock of rocksInChunk(cx, cz, DEFAULT_SEED)) {
        expect(Math.hypot(rock.x - site.x, rock.z - site.z)).toBeGreaterThanOrEqual(site.clearanceRadius);
      }
      // Verify starter resources do not overlap any structure.
      for (const res of resources.sites) {
        expect(Math.hypot(res.x - site.x, res.z - site.z)).toBeGreaterThanOrEqual(site.clearanceRadius);
      }
      expect(CHUNK_SIZE).toBeGreaterThan(0);
    }
  });
});

describe('structure collisions and combat line of sight', () => {
  it('blocks rover driving and combat LOS through structure footprints', () => {
    const site = structuresForSeed(DEFAULT_SEED)[0];
    const obstacles = new NearbyObstacles(DEFAULT_SEED);
    obstacles.update(site.x, site.z);
    const rover = createRoverState({ x: site.x, z: site.z + site.halfDepth + 3, yaw: 0 });
    rover.speed = 12;
    for (let i = 0; i < 60; i++) stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP, obstacles.footprints);
    expect(rover.z).toBeGreaterThan(site.z + site.halfDepth);

    const from = { x: site.x - site.halfWidth - 8, y: site.y + 2.2, z: site.z };
    const to = { x: site.x + site.halfWidth + 8, y: site.y + 2.2, z: site.z };
    expect(hasLineOfSight(from, to, DEFAULT_SEED, [])).toBe(false);
  });
});

describe('exploration interactions, mission chain and save compatibility', () => {
  it('cycles lore logs, awards one-time salvage/mine resources within capacity and completes mission chain', () => {
    const sites = structuresForSeed(DEFAULT_SEED);
    const research = sites.find(s => s.kind === 'research')!;
    const wreck = sites.find(s => s.kind === 'wreck')!;
    const mine = sites.find(s => s.kind === 'mine')!;
    const station = sites.find(s => s.kind === 'station')!;

    const state = createSupplies();
    state.repaired.add(RELAYS[0].id);
    state.repaired.add(RELAYS[1].id);
    state.repaired.add(RELAYS[2].id);
    state.defenseRewarded = true;

    expect(isExplorationUnlocked(state)).toBe(true);
    expect(explorationProgress(state).step).toBe(1);

    // Discovery
    expect(discoverNearbyStructure({ x: research.x, z: research.z + 10, yaw: 0 }, state, DEFAULT_SEED)?.id).toBe(research.id);
    expect(state.discoveredSites.has(research.id)).toBe(true);

    // Terminal lore cycling
    const r1 = interactWithStructure({ x: research.x, z: research.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(r1.message).toBe(LORE_LOGS[0]);
    expect(state.terminalRead).toBe(true);
    const r2 = interactWithStructure({ x: research.x, z: research.z + 6, yaw: 0 }, state, DEFAULT_SEED, r1.nextLogIndex!)!;
    expect(r2.message).toBe(LORE_LOGS[1]);
    expect(explorationProgress(state).step).toBe(2);

    // Wreck salvage (one-time)
    const w1 = interactWithStructure({ x: wreck.x, z: wreck.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(w1.kind).toBe('wreck');
    expect(state.wreckSalvaged).toBe(true);
    expect(cargoSize(state)).toBe(3);
    interactWithStructure({ x: wreck.x, z: wreck.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0);
    expect(cargoSize(state)).toBe(3);
    expect(explorationProgress(state).step).toBe(3);

    // Mine extraction (one-time)
    const m1 = interactWithStructure({ x: mine.x, z: mine.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(m1.kind).toBe('mine');
    expect(state.mineHarvested).toBe(true);
    expect(cargoSize(state)).toBe(7);
    interactWithStructure({ x: mine.x, z: mine.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0);
    expect(cargoSize(state)).toBe(7);
    expect(explorationProgress(state).step).toBe(4);

    // Complete mission at service station
    const reward = completeExplorationMission({ x: station.x, z: station.z + 5, yaw: 0 }, state, DEFAULT_SEED);
    expect(reward).toEqual([...EXPLORATION_REWARD]);
    expect(state.explorationRewarded).toBe(true);
    expect(explorationProgress(state).complete).toBe(true);
    expect(cargoSize(state)).toBe(7 + 8);
    expect(cargoSize(state)).toBeLessThanOrEqual(CARGO_CAPACITY);

    // Persist and verify reload prevents duplicate reward
    const store = memoryStorage();
    writeCheckpoint(store, DEFAULT_SEED, { x: station.x, z: station.z + 5, yaw: 0 }, state, 2000);
    const reloaded = readCheckpoint(store);
    expect(reloaded.supplies.discoveredSites.has(research.id)).toBe(true);
    expect(reloaded.supplies.terminalRead).toBe(true);
    expect(reloaded.supplies.wreckSalvaged).toBe(true);
    expect(reloaded.supplies.mineHarvested).toBe(true);
    expect(reloaded.supplies.explorationRewarded).toBe(true);
    expect(completeExplorationMission({ x: station.x, z: station.z + 5, yaw: 0 }, reloaded.supplies, DEFAULT_SEED)).toBeUndefined();
  });

  it('unlocks exploration mission seamlessly from a legacy v0.4.1 save with defenseRewarded', () => {
    const store = memoryStorage();
    store.setItem('', JSON.stringify({
      version: 4,
      seed: DEFAULT_SEED,
      x: 0,
      z: 0,
      yaw: 0,
      energy: 90,
      durability: 100,
      collected: [0, 2, 3, 5, 6, 8],
      discovered: true,
      repaired: RELAYS.map(r => r.id),
      spent: [0, 0, 0],
      upgraded: false,
      tick: 1500,
      earned: [3, 2, 2],
      defeated: ['scout-1', 'scout-2', 'scout-3', 'guardian-1'],
      defenseRewarded: true,
    }));

    const loaded = readCheckpoint(store);
    expect(isExplorationUnlocked(loaded.supplies)).toBe(true);
    expect(loaded.supplies.explorationRewarded).toBe(false);
    expect(explorationProgress(loaded.supplies).step).toBe(1);
    expect(loaded.supplies.discoveredSites.size).toBe(0);
  });

  it('never overflows cargo capacity when salvaging or mining with a full hold', () => {
    const sites = structuresForSeed(DEFAULT_SEED);
    const wreck = sites.find(s => s.kind === 'wreck')!;
    const full = createSupplies(100, 100, Array.from({ length: CARGO_CAPACITY }, (_, i) => i));
    interactWithStructure({ x: wreck.x, z: wreck.z + 6, yaw: 0 }, full, DEFAULT_SEED, 0);
    expect(cargoSize(full)).toBe(CARGO_CAPACITY);
    expect(full.wreckSalvaged).toBe(true);
  });
});
