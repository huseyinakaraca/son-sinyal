import { describe, expect, it } from 'vitest';
import { readCheckpoint, writeCheckpoint } from '../src/game/save';
import { cargoCapacity, cargoSize, createSupplies, discardResource, grantResource } from '../src/game/supplies';
import { DEFAULT_SEED } from '../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('v0.17.0 cargo management', () => {
  it('discards requested amounts and frees capacity immediately', () => {
    const state = createSupplies(100, 100, [0, 3, 6, 1, 4, 2]);
    // 3 metal, 2 crystal, 1 electronics = 6 items
    expect(cargoSize(state)).toBe(6);
    expect(discardResource(state, 0, 2)).toBe(2);
    expect(state.cargo).toEqual([1, 2, 1]);
    expect(state.spent).toEqual([2, 0, 0]);
    expect(cargoSize(state)).toBe(4);
    expect(cargoCapacity(state)).toBe(18);
  });

  it('guards against negative, zero, non-finite, invalid kind, and over-limit amounts', () => {
    const state = createSupplies(100, 100, [0, 3, 1]);
    expect(discardResource(state, -1, 1)).toBe(0);
    expect(discardResource(state, 3, 1)).toBe(0);
    expect(discardResource(state, 0, -5)).toBe(0);
    expect(discardResource(state, 0, 0)).toBe(0);
    expect(discardResource(state, 0, Number.NaN)).toBe(0);
    expect(discardResource(state, 0, Number.POSITIVE_INFINITY)).toBe(0);
    expect(state.cargo).toEqual([2, 1, 0]);

    // Over-limit clamps cleanly to available stock without going negative.
    expect(discardResource(state, 0, 99)).toBe(2);
    expect(state.cargo[0]).toBe(0);
    expect(state.spent[0]).toBe(2);
    expect(cargoSize(state)).toBe(1);
  });

  it('persists discarded world-collected and earned resources across save/reload without respawning', () => {
    const storage = memoryStorage();
    const state = createSupplies(90, 95, [0, 3, 6, 1, 2]);
    grantResource(state, 0, 2);
    grantResource(state, 2, 1);
    expect(state.cargo).toEqual([5, 1, 2]);

    expect(discardResource(state, 0, 4)).toBe(4);
    expect(discardResource(state, 2, 1)).toBe(1);
    expect(state.cargo).toEqual([1, 1, 1]);

    writeCheckpoint(storage, DEFAULT_SEED, { x: 10, z: -20, yaw: 0.3 }, state, 1200, null);
    const reloaded = readCheckpoint(storage);
    expect(reloaded.supplies.cargo).toEqual([1, 1, 1]);
    expect(reloaded.supplies.spent).toEqual([4, 0, 1]);
    expect(reloaded.supplies.collected.has(0)).toBe(true);
    expect(reloaded.supplies.collected.has(3)).toBe(true);
    expect(reloaded.supplies.collected.has(6)).toBe(true);
    expect(cargoSize(reloaded.supplies)).toBe(3);
  });
});
