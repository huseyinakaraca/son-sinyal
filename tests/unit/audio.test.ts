import { describe, expect, it } from 'vitest';
import { AudioManager } from '../../src/audio/audioManager';
import { AUDIO_BUS, clampVolume } from '../../src/audio/audioConfig';

describe('procedural audio manager', () => {
  it('clamps volumes, respects mute/suspend and handles headless test env safely', () => {
    expect(clampVolume(-1)).toBe(0);
    expect(clampVolume(2)).toBe(1);
    expect(clampVolume(NaN)).toBe(0);
    expect(AUDIO_BUS.engine).toBe('ambience');
    expect(AUDIO_BUS.explosion).toBe('sfx');

    const audio = new AudioManager({ master: 0.5, sfx: 0.8, ambience: 0.4, muted: false });
    expect(audio.effectiveGain('turret')).toBeCloseTo(0.4, 4);
    expect(audio.effectiveGain('weather')).toBeCloseTo(0.2, 4);
    expect(audio.play('turret')).toBe(false); // No AudioContext in Node test runner.
    expect(() => audio.updateContinuous(0.5, 'kizil', 0.4, 'sandstorm')).not.toThrow();

    audio.updateSettings({ muted: true });
    expect(audio.effectiveGain('turret')).toBe(0);

    audio.updateSettings({ muted: false });
    audio.setSuspended(true);
    expect(audio.effectiveGain('turret')).toBe(0);
    audio.setSuspended(false);
    expect(audio.effectiveGain('turret')).toBeCloseTo(0.4, 4);
    expect(() => audio.dispose()).not.toThrow();
  });
});
