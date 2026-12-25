import { describe, expect, it } from 'vitest';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { DEFAULT_SEED, WORLD_LIMIT } from '../../src/world/terrain';
import { createSupplies } from '../../src/game/supplies';
import { START_TICK } from '../../src/game/clock';

describe('local checkpoint', () => {
  it('restores pose and supplies, rebuilding cargo counts from collected resource IDs', () => {
    let raw = '';
    const storage = { getItem: () => raw, setItem: (_slot: string, value: string) => { raw = value; } };
    const rover = { x: 54, z: -82.7, yaw: 0.25, speed: 4 };
    const supplies = createSupplies(42.7, 18, [0, 2, 5]);
    writeCheckpoint(storage, 123, rover, supplies);
    expect(readCheckpoint(storage)).toEqual({ version: 4, tick: START_TICK, seed: 123, x: 54, z: -82.7, yaw: 0.25, supplies, waypoint: null });
    expect(readCheckpoint(storage).supplies.cargo).toEqual([1, 0, 2]);
  });

  it('migrates a v1 save without moving the rover or interpreting old supplies', () => {
    const getItem = () => JSON.stringify({ version: 1, seed: 123, x: -14, z: 7, yaw: 0.5, energy: 0, collected: [0] });
    expect(readCheckpoint({ getItem, setItem: () => {} })).toEqual({
      version: 4, tick: START_TICK, seed: 123, x: -14, z: 7, yaw: 0.5, supplies: createSupplies(), waypoint: null,
    });
  });

  it('falls back to spawn for unavailable, corrupt or unsupported data', () => {
    const start = readCheckpoint(undefined);
    expect(start).toEqual({ version: 4, tick: START_TICK, seed: DEFAULT_SEED, x: 0, z: 0, yaw: 0, supplies: createSupplies(), waypoint: null });
    const wrongVersion = JSON.stringify({ ...start, version: 5 });
    const invalidPosition = JSON.stringify({ ...start, x: WORLD_LIMIT + 1 });
    for (const raw of ['bad json', 'null', wrongVersion, invalidPosition]) {
      expect(readCheckpoint({ getItem: () => raw, setItem: () => {} })).toEqual(start);
    }
    const blocked = {
      getItem: () => { throw new Error('storage disabled'); },
      setItem: () => { throw new Error('storage disabled'); },
    };
    expect(readCheckpoint(blocked)).toEqual(start);
    expect(() => writeCheckpoint(blocked, start.seed, start, start.supplies)).not.toThrow();
  });
});
