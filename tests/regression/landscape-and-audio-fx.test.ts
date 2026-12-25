import { describe, expect, it } from 'vitest';
import { AudioManager } from '../../src/audio/audioManager';
import { AUDIO_BUS, CATEGORY_COOLDOWN_MS, clampVolume } from '../../src/audio/audioConfig';
import { DroneModel } from '../../src/render/drones';
import { biomeDustHex } from '../../src/render/dust';
import { biomeAmbientStyle } from '../../src/render/weatherFx';
import { isPortraitMobile, requestLandscapeLock } from '../../src/game/orientation';
import type { BiomeId } from '../../src/world/biomes';

const ALL_BIOMES: readonly BiomeId[] = ['kizil', 'kristal', 'kara', 'kuzey'];

describe('v0.15.0 visual and audio polish', () => {
  it('registers new layered audio categories on sfx bus with cooldown throttling', () => {
    const newCats = ['boss_phase', 'upgrade', 'achievement', 'collision_heavy', 'telegraph'] as const;
    for (const cat of newCats) {
      expect(AUDIO_BUS[cat]).toBe('sfx');
    }

    const audio = new AudioManager({ master: 0.8, sfx: 0.5, ambience: 0.4, muted: false });
    expect(audio.effectiveGain('boss_phase')).toBeCloseTo(0.4, 5);
    expect(clampVolume(1.5)).toBe(1);
    expect(clampVolume(-0.2)).toBe(0);

    const cd = CATEGORY_COOLDOWN_MS.collision_heavy ?? 0;
    expect(cd).toBeGreaterThan(0);
    expect(audio.isOnCooldown('collision_heavy', 1000)).toBe(false);
    audio.markTriggered('collision_heavy', 1000);
    expect(audio.isOnCooldown('collision_heavy', 1000 + Math.floor(cd / 2))).toBe(true);
    expect(audio.isOnCooldown('collision_heavy', 1000 + cd + 1)).toBe(false);
  });

  it('defines distinct dust colors and calm ambient particle styles for all four biomes', () => {
    const dustColors = new Set(ALL_BIOMES.map(b => biomeDustHex(b)));
    const ambientColors = new Set(ALL_BIOMES.map(b => biomeAmbientStyle(b).colorHex));
    expect(dustColors.size).toBe(4);
    expect(ambientColors.size).toBe(4);

    for (const b of ALL_BIOMES) {
      const style = biomeAmbientStyle(b);
      expect(style.countScale).toBeGreaterThan(0);
      expect(style.countScale).toBeLessThanOrEqual(0.2);
      expect(style.opacity).toBeGreaterThan(0);
      expect(style.opacity).toBeLessThanOrEqual(0.35);
      expect(style.pointSize).toBeGreaterThan(1);
    }
  });

  it('positions drone health bars vertically proportional to scout, guardian and boss silhouettes', () => {
    const scout = new DroneModel('scout');
    const guardian = new DroneModel('guardian');
    const boss = new DroneModel('boss');
    const barY = (model: DroneModel) => model.group.children[3].position.y;
    expect(barY(boss)).toBeGreaterThan(barY(guardian));
    expect(barY(guardian)).toBeGreaterThan(barY(scout));
  });

  it('blocks portrait mobile viewports while allowing desktop and landscape mobile', async () => {
    expect(isPortraitMobile(390, 844, true)).toBe(true);
    expect(isPortraitMobile(360, 640, false)).toBe(true);
    expect(isPortraitMobile(820, 1180, true)).toBe(true);
    expect(isPortraitMobile(667, 375, true)).toBe(false);
    expect(isPortraitMobile(740, 360, true)).toBe(false);
    expect(isPortraitMobile(844, 390, true)).toBe(false);
    expect(isPortraitMobile(1920, 1080, false)).toBe(false);
    expect(isPortraitMobile(1366, 768, false)).toBe(false);
    // Desktop narrow window without coarse pointer should not lock out desktop > 720px.
    expect(isPortraitMobile(800, 1000, false)).toBe(false);
    await expect(requestLandscapeLock()).resolves.toBeUndefined();
  });
});
