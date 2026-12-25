import { describe, expect, it } from 'vitest';
import { cargoCapacity, cargoSize, collectNearby, createSupplies, maintain, makeRoom } from '../../src/game/supplies';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { RELAYS } from '../../src/world/obstacles';

const pose = { x: 0, z: 0, yaw: 0 };

describe('maintenance', () => {
  it('charges the listed costs and caps both gauges without wasting resources at full', () => {
    const state = createSupplies(65, 85, [0, 3, 1, 4]);
    expect(maintain(state, 0)).toBe('');
    expect(state.durability).toBe(100);
    expect(maintain(state, 1)).toBe('');
    expect(state.energy).toBe(95);
    expect(state.cargo).toEqual([0, 1, 0]);
    expect(maintain(state, 1)).toBe('');
    expect(state.energy).toBe(100);
    expect(maintain(state, 1)).toContain('dolu');
    expect(maintain(state, 0)).toContain('tam');
    expect(state.spent).toEqual([2, 2, 0]);
  });

  it('reports each shortfall without a partial purchase', () => {
    const state = createSupplies(30, 40, [0, 2]);
    expect(maintain(state, 2)).toBe('Eksik malzeme · 3 metal, 1 elektronik parça');
    expect(maintain(state, 0)).toContain('1 metal');
    expect(maintain(state, 1)).toContain('1 enerji kristali');
    expect(state).toEqual(createSupplies(30, 40, [0, 2]));
  });

  it('restores a v3 tower, maintenance spending and a full upgraded hold after reload', () => {
    let raw = JSON.stringify({ version: 3, seed: 2038, ...pose, energy: 34, durability: 50,
      repaired: [RELAYS[0].id], collected: Array.from({ length: 8 }, (_, i) => i * 3).concat([1, 2, 5, 8, 11, 14]) });
    const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
    const state = readCheckpoint(storage).supplies;
    expect(cargoCapacity(state)).toBe(18);
    expect(maintain(state, 0)).toBe('');
    expect(state.durability).toBe(75);
    expect(maintain(state, 1)).toBe('');
    expect(maintain(state, 2)).toBe('');
    expect(state.cargo).toEqual([1, 0, 2]);
    expect(maintain(state, 2)).toContain('zaten');
    for (let i = 0; i < 22; i++) collectNearby(state, [{ id: 100 + i * 3, kind: 1, ...pose }], pose);
    expect(cargoSize(state)).toBe(24);
    expect(makeRoom(state, [], pose)).toBeUndefined();
    writeCheckpoint(storage, 2038, pose, state);
    const restored = readCheckpoint(storage).supplies;
    expect(restored).toEqual(state);
    expect(cargoCapacity(restored)).toBe(24);
    expect(maintain(restored, 2)).toContain('zaten');
    expect(collectNearby(restored, [{ id: 1, kind: 1, ...pose }], pose)).toBeUndefined();
  });
});
