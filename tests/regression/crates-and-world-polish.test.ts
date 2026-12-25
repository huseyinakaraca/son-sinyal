import { describe, expect, it } from 'vitest';
import { estimateChargeRate, estimateChargeSeconds } from '../../src/game/energy';
import { openNearbyCrate } from '../../src/game/mission';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { cargoCapacity, createSupplies } from '../../src/game/supplies';
import { buildResourceModels } from '../../src/render/resources';
import { readingDurationMs } from '../../src/ui/terminalUi';
import { cratesForSeed, nearestUnopenedCrate } from '../../src/world/crates';
import { DEFAULT_SEED } from '../../src/world/terrain';

describe('v0.10.0 polish and gameplay systems', () => {
  it('generates distinct procedural geometries for metal, crystal and electronics', () => {
    const models = buildResourceModels();
    expect(models).toHaveLength(3);
    const counts = models.map(m => m.geometry.getAttribute('position').count);
    expect(counts[0]).toBeGreaterThan(100);
    expect(counts[1]).toBeGreaterThan(100);
    expect(counts[2]).toBeGreaterThan(100);
    // Distinct silhouettes should not share identical vertex counts.
    expect(new Set(counts).size).toBe(3);
  });

  it('places deterministic supply crates, enforces cargo capacity, and persists openedCrates', () => {
    const cratesA = cratesForSeed(DEFAULT_SEED);
    const cratesB = cratesForSeed(DEFAULT_SEED);
    expect(cratesA.length).toBeGreaterThanOrEqual(12);
    expect(cratesA[0]).toEqual(cratesB[0]);

    const first = cratesA[0];
    const state = createSupplies();
    const res = openNearbyCrate({ x: first.x, z: first.z, yaw: 0 }, state, DEFAULT_SEED);
    expect(res).toBeDefined();
    expect(res!.full).toBe(false);
    expect(state.openedCrates.has(first.id)).toBe(true);

    // Same crate cannot be looted twice.
    const next = nearestUnopenedCrate(first.x, first.z, DEFAULT_SEED, state.openedCrates);
    expect(next?.crate.id).not.toBe(first.id);

    // Save/load persists openedCrates and remains backward compatible when omitted.
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    writeCheckpoint(storage, DEFAULT_SEED, { x: 0, z: 0, yaw: 0 }, state, 1000);
    expect(readCheckpoint(storage).supplies.openedCrates.has(first.id)).toBe(true);

    const raw = JSON.parse(store.get('son-sinyal:checkpoint')!);
    delete raw.openedCrates;
    store.set('son-sinyal:checkpoint', JSON.stringify(raw));
    expect(readCheckpoint(storage).supplies.openedCrates.size).toBe(0);

    // Full cargo prevents wasting/losing a crate.
    const fullState = createSupplies();
    fullState.cargo = [cargoCapacity(fullState), 0, 0];
    const target = cratesA[1];
    const blocked = openNearbyCrate({ x: target.x, z: target.z, yaw: 0 }, fullState, DEFAULT_SEED);
    expect(blocked?.full).toBe(true);
    expect(fullState.openedCrates.has(target.id)).toBe(false);
  });

  it('estimates charge rate, fill ETA, and terminal reading duration accurately', () => {
    expect(estimateChargeRate('station')).toBe(12);
    expect(estimateChargeSeconds(40, 100, 'station')).toBe(5);
    expect(estimateChargeSeconds(60, 100, 'relay')).toBe(0);
    expect(estimateChargeSeconds(38, 100, 'relay')).toBe(10);
    expect(estimateChargeRate('none')).toBe(0);
    expect(estimateChargeSeconds(20, 100, 'none')).toBe(0);

    expect(readingDurationMs('Kısa mesaj')).toBeGreaterThanOrEqual(8500);
    expect(readingDurationMs('A'.repeat(200))).toBeGreaterThan(readingDurationMs('Kısa mesaj'));
    expect(readingDurationMs('A'.repeat(1000))).toBeLessThanOrEqual(22000);
  });
});
