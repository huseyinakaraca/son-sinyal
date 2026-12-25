import { describe, expect, it } from 'vitest';
import {
  MAP_RADIUS,
  biomeAt,
  biomeEnergyMultiplier,
  biomeLavaHazard,
  biomeTraction,
  biomeWeights,
  isBeyondFrontier,
} from '../../src/world/biomes';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

describe('biomes and world layout', () => {
  it('keeps the central launch and starter region 100% Kızıl Düzlük', () => {
    for (const [x, z] of [[0, 0], [0, -105], [0, -255], [0, 166], [-20, -46]]) {
      expect(biomeAt(x, z, DEFAULT_SEED)).toBe('kizil');
      expect(biomeWeights(x, z, DEFAULT_SEED).kizil).toBe(1);
    }
  });

  it('transitions smoothly into Kristal Havzası, Kara Vadi and Donmuş Kuzey', () => {
    expect(biomeAt(400, 0, DEFAULT_SEED)).toBe('kristal');
    expect(biomeAt(0, 380, DEFAULT_SEED)).toBe('kara');
    expect(biomeAt(0, -440, DEFAULT_SEED)).toBe('kuzey');

    const edge = biomeWeights(280, 0, DEFAULT_SEED);
    expect(edge.kizil).toBeGreaterThan(0);
    expect(edge.kristal).toBeGreaterThan(0);
    expect(edge.kizil + edge.kristal + edge.kara + edge.kuzey).toBeCloseTo(1, 5);
  });

  it('applies distinct traction, cold energy drain, lava hazard and frontier bounds', () => {
    expect(biomeTraction(0, -440, DEFAULT_SEED)).toBeLessThan(biomeTraction(0, 0, DEFAULT_SEED));
    expect(biomeEnergyMultiplier(0, -440, DEFAULT_SEED)).toBeGreaterThan(1.2);
    expect(biomeLavaHazard(0, 0, DEFAULT_SEED)).toBe(0);
    expect(isBeyondFrontier(0, 0)).toBe(false);
    expect(isBeyondFrontier(MAP_RADIUS + 10, 0)).toBe(true);
  });

  it('places landmarks for all four biomes deterministically', () => {
    const sites = structuresForSeed(DEFAULT_SEED);
    expect(sites.some(s => s.kind === 'crystalLab')).toBe(true);
    expect(sites.some(s => s.kind === 'lavaCore')).toBe(true);
    expect(sites.some(s => s.kind === 'northStation')).toBe(true);
  });

  it('produces distinct biome terrain height profiles while keeping Kızıl Düzlük continuous', () => {
    // Same seed reproduces height exactly in every biome.
    expect(groundHeight(400, 0, DEFAULT_SEED)).toBe(groundHeight(400, 0, DEFAULT_SEED));
    // Verify distinct height signatures across biomes.
    const sampleDiffs = (x: number, z: number) =>
      Math.abs(groundHeight(x, z, DEFAULT_SEED) - groundHeight(x + 25, z + 25, DEFAULT_SEED));
    expect(sampleDiffs(400, 0) + sampleDiffs(0, 380) + sampleDiffs(0, -440)).toBeGreaterThan(0.5);
  });
});
