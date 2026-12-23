import { describe, expect, it } from 'vitest';
import { readCheckpoint, writeCheckpoint } from '../src/game/save';
import { DEFAULT_SEED, WORLD_LIMIT } from '../src/world/terrain';

describe('local checkpoint', () => {
  it('restores only the version, seed and pose', () => {
    let raw = '';
    const storage = { getItem: () => raw, setItem: (_slot: string, value: string) => { raw = value; } };
    const rover = { x: 54, z: -82.7, yaw: 0.25, speed: 4 };
    writeCheckpoint(storage, 123, rover);
    expect(readCheckpoint(storage)).toEqual({ version: 1, seed: 123, x: 54, z: -82.7, yaw: 0.25 });
  });

  it('falls back to spawn for unavailable, corrupt or unsupported data', () => {
    const start = readCheckpoint(undefined);
    expect(start).toEqual({ version: 1, seed: DEFAULT_SEED, x: 0, z: 0, yaw: 0 });
    const wrongVersion = JSON.stringify({ ...start, version: 2 });
    const invalidPosition = JSON.stringify({ ...start, x: WORLD_LIMIT + 1 });
    for (const raw of ['bad json', 'null', wrongVersion, invalidPosition]) {
      expect(readCheckpoint({ getItem: () => raw, setItem: () => {} })).toEqual(start);
    }
    const blocked = {
      getItem: () => { throw new Error('storage disabled'); },
      setItem: () => { throw new Error('storage disabled'); },
    };
    expect(readCheckpoint(blocked)).toEqual(start);
    expect(() => writeCheckpoint(blocked, start.seed, start)).not.toThrow();
  });
});
