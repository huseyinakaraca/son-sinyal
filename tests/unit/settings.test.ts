import { describe, expect, it } from 'vitest';
import { readSettings, writeSettings } from '../../src/game/settings';
import { DEFAULT_AUDIO_SETTINGS } from '../../src/audio/audioConfig';
import { clearCheckpoint, hasCheckpoint, readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { createSupplies } from '../../src/game/supplies';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

describe('menu settings', () => {
  it('defaults to high quality, auto-defense enabled and persists valid choices including audio', () => {
    const storage = memory();
    expect(readSettings(storage)).toEqual({ quality: 'high', autoDefense: true, cameraShake: true, uiScale: 'normal', radioMode: 'normal', touchSize: 'normal', touchHeight: 'medium', audio: DEFAULT_AUDIO_SETTINGS });
    const customAudio = { master: 0.4, sfx: 0.5, ambience: 0.2, muted: true };
    writeSettings(storage, { quality: 'low', autoDefense: false, cameraShake: false, uiScale: 'large', radioMode: 'long', touchSize: 'large', touchHeight: 'high', audio: customAudio });
    expect(readSettings(storage)).toEqual({ quality: 'low', autoDefense: false, cameraShake: false, uiScale: 'large', radioMode: 'long', touchSize: 'large', touchHeight: 'high', audio: customAudio });
    storage.setItem('son-sinyal:settings', '{"quality":"low"}');
    expect(readSettings(storage)).toEqual({ quality: 'low', autoDefense: true, cameraShake: true, uiScale: 'normal', radioMode: 'normal', touchSize: 'normal', touchHeight: 'medium', audio: DEFAULT_AUDIO_SETTINGS });
  });

  it('ignores corrupt values and blocked storage', () => {
    for (const raw of ['bad json', 'null', '{"quality":"ultra"}']) {
      expect(readSettings({ getItem: () => raw, setItem: () => {} })).toEqual({
        quality: 'high', autoDefense: true, cameraShake: true, uiScale: 'normal', radioMode: 'normal', touchSize: 'normal', touchHeight: 'medium', audio: DEFAULT_AUDIO_SETTINGS,
      });
    }
    const blocked = { getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('off'); } };
    expect(readSettings(blocked)).toEqual({ quality: 'high', autoDefense: true, cameraShake: true, uiScale: 'normal', radioMode: 'normal', touchSize: 'normal', touchHeight: 'medium', audio: DEFAULT_AUDIO_SETTINGS });
    expect(() => writeSettings(blocked, { quality: 'low', autoDefense: false, cameraShake: false, uiScale: 'normal', radioMode: 'normal', touchSize: 'normal', touchHeight: 'medium', audio: DEFAULT_AUDIO_SETTINGS })).not.toThrow();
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
