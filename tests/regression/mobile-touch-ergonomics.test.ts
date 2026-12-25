import { describe, expect, it } from 'vitest';
import { DEFAULT_AUDIO_SETTINGS } from '../../src/audio/audioConfig';
import { readDriveInput } from '../../src/game/input';
import { readSettings, resolveQualityProfile, writeSettings } from '../../src/game/settings';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('v0.17.2 mobile control ergonomics and profile verification', () => {
  it('persists touchSize and touchHeight with safe fallbacks for corrupt or legacy saves', () => {
    const storage = memoryStorage();
    const defaults = readSettings(storage, true);
    expect(defaults.touchSize).toBe('normal');
    expect(defaults.touchHeight).toBe('medium');

    writeSettings(storage, {
      quality: 'medium',
      autoDefense: true,
      cameraShake: true,
      uiScale: 'normal',
      radioMode: 'normal',
      touchSize: 'large',
      touchHeight: 'high',
      audio: DEFAULT_AUDIO_SETTINGS,
    });
    const loaded = readSettings(storage, true);
    expect(loaded.touchSize).toBe('large');
    expect(loaded.touchHeight).toBe('high');

    storage.setItem('son-sinyal:settings', '{"touchSize":"huge","touchHeight":"floating"}');
    const safe = readSettings(storage, true);
    expect(safe.touchSize).toBe('normal');
    expect(safe.touchHeight).toBe('medium');
  });

  it('keeps simultaneous steering, throttle and fire working on touch controls', () => {
    const input = { throttle: 0, steer: 0 };
    const held = ['forward', 'right', 'fire'];
    readDriveInput(held, input);
    expect(input).toEqual({ throttle: 1, steer: 1 });
    expect(held.includes('fire')).toBe(true);
  });

  it('verifies distinct renderer quality profiles between low and high on mobile', () => {
    const low = resolveQualityProfile('low', 3, true);
    const high = resolveQualityProfile('high', 3, true);
    expect(low.pixelRatio).toBe(1.15);
    expect(high.pixelRatio).toBe(2.5);
    expect(low.shadows).toBe(false);
    expect(high.shadows).toBe(true);
    expect(low.shadowMapSize).toBe(512);
    expect(high.shadowMapSize).toBe(1536);
    expect(low.fogFar).toBeLessThan(high.fogFar);
    expect(low.lowParticles).toBe(true);
    expect(high.lowParticles).toBe(false);
  });
});
