import { describe, expect, it } from 'vitest';
import { RADIO_BROADCASTS, getRadioText } from '../../src/game/radio';
import { readSettings, resolveQualityProfile, writeSettings } from '../../src/game/settings';
import { DEFAULT_AUDIO_SETTINGS } from '../../src/audio/audioConfig';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('v0.17.1 mobile graphics quality and touch copy', () => {
  it('provides three strictly distinct quality profiles for mobile and desktop', () => {
    const mLow = resolveQualityProfile('low', 3, true);
    const mMed = resolveQualityProfile('medium', 3, true);
    const mHigh = resolveQualityProfile('high', 3, true);
    expect(mLow.pixelRatio).toBeLessThan(mMed.pixelRatio);
    expect(mMed.pixelRatio).toBeLessThan(mHigh.pixelRatio);
    expect(mHigh.pixelRatio).toBeGreaterThanOrEqual(2);
    expect(mLow.shadows).toBe(false);
    expect(mMed.shadows).toBe(true);
    expect(mHigh.shadows).toBe(true);
    expect(mLow.shadowMapSize).toBeLessThan(mMed.shadowMapSize);
    expect(mMed.shadowMapSize).toBeLessThan(mHigh.shadowMapSize);
    expect(mLow.fogFar).toBeLessThan(mMed.fogFar);
    expect(mMed.fogFar).toBeLessThan(mHigh.fogFar);

    const dLow = resolveQualityProfile('low', 2, false);
    const dMed = resolveQualityProfile('medium', 2, false);
    const dHigh = resolveQualityProfile('high', 2, false);
    expect(dLow.pixelRatio).toBeLessThan(dMed.pixelRatio);
    expect(dMed.pixelRatio).toBeLessThan(dHigh.pixelRatio);
    expect(dMed.shadowMapSize).toBeLessThan(dHigh.shadowMapSize);
  });

  it('defaults mobile to medium and desktop to high while persisting medium choice', () => {
    const storage = memoryStorage();
    expect(readSettings(storage, false).quality).toBe('high');
    expect(readSettings(storage, true).quality).toBe('medium');

    writeSettings(storage, {
      quality: 'medium',
      autoDefense: true,
      cameraShake: true,
      uiScale: 'normal',
      radioMode: 'normal',
      touchSize: 'normal',
      touchHeight: 'medium',
      audio: DEFAULT_AUDIO_SETTINGS,
    });
    expect(readSettings(storage, false).quality).toBe('medium');
    expect(readSettings(storage, true).quality).toBe('medium');
  });

  it('uses touch-friendly radio copy without keyboard references on mobile', () => {
    for (const broadcast of RADIO_BROADCASTS) {
      const mobileText = getRadioText(broadcast, true);
      expect(mobileText).not.toMatch(/\bSpace\b/);
      expect(mobileText).not.toContain('E tuş');
    }
    const enemy = RADIO_BROADCASTS.find(b => b.id === 'first-enemy')!;
    expect(getRadioText(enemy, false)).toContain('Space');
    expect(getRadioText(enemy, true)).toContain('Ateş düğmesi');
    const relay = RADIO_BROADCASTS.find(b => b.id === 'first-relay-near')!;
    expect(getRadioText(relay, false)).toContain('E tuş');
    expect(getRadioText(relay, true)).toContain('Onar düğmesi');
  });
});
