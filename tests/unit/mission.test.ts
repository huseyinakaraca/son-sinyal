import { describe, expect, it } from 'vitest';
import { bearingTo, discoverRelay, distanceTo, nearestRelay, repairRelay, REPAIR_RANGE } from '../../src/game/mission';
import { CARGO_CAPACITY, cargoSize, collectNearby, createSupplies, makeRoom, ResourceField } from '../../src/game/supplies';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { RELAYS } from '../../src/world/obstacles';
import { DEFAULT_SEED } from '../../src/world/terrain';

const site = RELAYS[0];
const pose = { x: site.x, z: site.z + REPAIR_RANGE, yaw: 0 };
function checkpoint() {
  let data = '';
  return { getItem: () => data, setItem: (_key: string, value: string) => { data = value; } };
}

describe('relay exploration', () => {
  it('reports world bearings and picks the closest offline relay', () => {
    expect(distanceTo(pose, site)).toBe(REPAIR_RANGE);
    expect(bearingTo(pose, site)).toBe(0);
    expect(bearingTo({ ...pose, x: site.x - 12, z: site.z }, site)).toBe(90);
    expect(bearingTo({ ...pose, x: site.x + 12, z: site.z }, site)).toBe(270);
    const state = createSupplies();
    for (const tower of RELAYS) expect(nearestRelay({ ...tower, yaw: 0 }, state)).toBe(tower);
  });

  it('persists the first discovery before payment and rejects missing parts or excessive distance', () => {
    const state = createSupplies(90, 78, [0, 1]);
    const far = { ...pose, z: 0 };
    expect(discoverRelay(far, state)).toBe(false);
    expect(discoverRelay(pose, state)).toBe(true);
    expect(discoverRelay(pose, state)).toBe(false);
    expect(repairRelay(pose, state)).toBe(false);
    expect(state.cargo).toEqual([1, 1, 0]);
    const store = checkpoint();
    writeCheckpoint(store, DEFAULT_SEED, pose, state);
    expect(readCheckpoint(store).supplies).toEqual(state);
    expect(repairRelay(far, createSupplies(100, 100, [0, 2]))).toBe(false);
  });

  it('uses the starting resources, frees slots and restores the repaired tower exactly once', () => {
    const field = new ResourceField(DEFAULT_SEED);
    field.update(0, 0);
    const state = createSupplies();
    for (const z of [-12, -21, -30]) collectNearby(state, field.sites, { x: 0, z, yaw: 0 });
    expect(state.cargo).toEqual([1, 1, 1]);
    expect(repairRelay(pose, state)).toBe(true);
    expect(repairRelay(pose, state)).toBe(false);
    expect(state.cargo).toEqual([0, 1, 0]);
    const store = checkpoint();
    writeCheckpoint(store, DEFAULT_SEED, pose, state);
    const loaded = readCheckpoint(store).supplies;
    expect(loaded).toEqual(state);
    expect(nearestRelay(pose, loaded)).not.toBe(site);
    expect(collectNearby(loaded, field.sites, { x: 0, z: -12, yaw: 0 })).toBeUndefined();
  });

  it('migrates a full v2 hold and allows swapping surplus crystals for repair materials', () => {
    const store = checkpoint();
    const collected = Array.from({ length: CARGO_CAPACITY }, (_, i) => i * 3 + 1);
    store.setItem('', JSON.stringify({ version: 2, ...pose, seed: 123, collected, energy: 41, durability: 50 }));
    const state = readCheckpoint(store).supplies;
    expect(state.energy).toBe(41);
    expect(state.durability).toBe(50);
    for (const kind of [0, 2]) {
      expect(makeRoom(state, [], pose)).toBe(1);
      collectNearby(state, [{ id: kind, kind, x: pose.x, z: pose.z }], pose);
    }
    expect(repairRelay(pose, state)).toBe(true);
    for (const id of [3, 5]) collectNearby(state, [{ id, kind: id % 3, x: pose.x, z: pose.z }], pose);
    writeCheckpoint(store, 123, pose, state);
    const restored = readCheckpoint(store).supplies;
    expect(restored.collected.size).toBe(CARGO_CAPACITY + 2);
    expect(cargoSize(restored)).toBe(CARGO_CAPACITY);
    expect(restored).toEqual(state);
  });

  it('ignores unknown, duplicate or unfunded repairs and finishes all three towers', () => {
    const state = createSupplies(100, 100, [0, 2, 3, 5, 6, 8], ['bad', site.id, site.id]);
    expect(state.repaired.size).toBe(1);
    for (const tower of RELAYS.slice(1)) expect(repairRelay({ ...tower, yaw: 0 }, state)).toBe(true);
    expect(nearestRelay(pose, state)).toBeUndefined();
    expect(state.cargo).toEqual([0, 0, 0]);
    expect(createSupplies(100, 100, [0], [site.id]).repaired.size).toBe(0);
  });
});
