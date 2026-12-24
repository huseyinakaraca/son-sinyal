import { describe, expect, it } from 'vitest';
import { readSettings, writeSettings } from '../src/game/settings';
import { clearCheckpoint, hasCheckpoint, readCheckpoint, writeCheckpoint } from '../src/game/save';
import { createSupplies } from '../src/game/supplies';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

describe('menu settings', () => {
  it('defaults to high quality and persists a valid choice', () => {
    const storage = memory();
    expect(readSettings(storage)).toEqual({ quality: 'high' });
    writeSettings(storage, { quality: 'low' });
    expect(readSettings(storage)).toEqual({ quality: 'low' });
  });

  it('ignores corrupt values and blocked storage', () => {
    for (const raw of ['bad json', 'null', '{"quality":"ultra"}']) {
      expect(readSettings({ getItem: () => raw, setItem: () => {} })).toEqual({ quality: 'high' });
    }
    const blocked = { getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('off'); } };
    expect(readSettings(blocked)).toEqual({ quality: 'high' });
    expect(() => writeSettings(blocked, { quality: 'low' })).not.toThrow();
  });
});

describe('new game reset', () => {
  it('reports, clears and survives a missing checkpoint', () => {
    const storage = memory();
    expect(hasCheckpoint(storage)).toBe(false);
    writeCheckpoint(storage, 2038, { x: 3, z: 4, yaw: 0 }, createSupplies());
    expect(hasCheckpoint(storage)).toBe(true);
    clearCheckpoint(storage);
    expect(hasCheckpoint(storage)).toBe(false);
    expect(readCheckpoint(storage).x).toBe(0);
    expect(() => clearCheckpoint(undefined)).not.toThrow();
    expect(hasCheckpoint({ getItem: () => 'bad json' })).toBe(false);
  });
});
