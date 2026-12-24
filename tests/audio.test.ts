import { describe, expect, it } from 'vitest';
import { AudioManager } from '../src/audio';
import { AUDIO_MANIFEST, clampVolume } from '../src/game/audioConfig';

describe('modular audio manager', () => {
  it('clamps volumes, respects mute/suspend and stays safely silent without assets', () => {
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(2)).toBe(1);
    expect(clampVolume(NaN)).toBe(0);

    const audio = new AudioManager({ master: 0.5, sfx: 0.8, ambience: 0.4, muted: false });
    expect(audio.missingAssets).toHaveLength(AUDIO_MANIFEST.length);
    expect(audio.effectiveGain('turret')).toBeCloseTo(0.4, 4);
    expect(audio.effectiveGain('weather')).toBeCloseTo(0.2, 4);
    expect(audio.play('turret')).toBe(false);

    audio.updateSettings({ muted: true });
    expect(audio.effectiveGain('turret')).toBe(0);

    audio.updateSettings({ muted: false });
    audio.setSuspended(true);
    expect(audio.effectiveGain('turret')).toBe(0);
    audio.setSuspended(false);
    expect(audio.effectiveGain('turret')).toBeCloseTo(0.4, 4);
  });
});
