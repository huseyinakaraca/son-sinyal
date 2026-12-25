import { describe, expect, it } from 'vitest';
import { createWeatherState, isSheltered, stepWeather, weatherEffects } from '../../src/game/weather';
import { WEATHER_TIMING } from '../../src/game/weatherConfig';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

describe('dynamic biome weather', () => {
  it('transitions smoothly clear -> warning -> active -> subsiding -> clear', () => {
    const pose = { x: 200, z: 0, yaw: 0 };
    const weather = createWeatherState(DEFAULT_SEED, pose.x, pose.z);
    expect(weather.phase).toBe('clear');
    expect(weather.kind).toBe('sandstorm');

    stepWeather(weather, pose, DEFAULT_SEED, WEATHER_TIMING.clearDuration + 0.1);
    expect(weather.phase).toBe('warning');
    expect(weather.intensity).toBeGreaterThanOrEqual(0);

    stepWeather(weather, pose, DEFAULT_SEED, WEATHER_TIMING.warningDuration + 0.1);
    expect(weather.phase).toBe('active');
    stepWeather(weather, pose, DEFAULT_SEED, 2);
    expect(weather.intensity).toBeCloseTo(1, 2);

    const activeFx = weatherEffects(weather);
    expect(activeFx.fogScale).toBeLessThan(0.6);
    expect(activeFx.energyMult).toBeGreaterThan(1.1);
    expect(activeFx.hullDps).toBeGreaterThan(0);

    stepWeather(weather, pose, DEFAULT_SEED, WEATHER_TIMING.activeDuration + 0.1);
    expect(weather.phase).toBe('subsiding');

    stepWeather(weather, pose, DEFAULT_SEED, WEATHER_TIMING.subsidingDuration + 0.1);
    expect(weather.phase).toBe('clear');
    expect(weather.intensity).toBe(0);
  });

  it('protects sheltered players inside safe zone or near any structure', () => {
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'station')!;
    expect(isSheltered({ x: 0, z: 0, yaw: 0 }, DEFAULT_SEED)).toBe(true);
    expect(isSheltered({ x: station.x, z: station.z + 5, yaw: 0 }, DEFAULT_SEED)).toBe(true);
    expect(isSheltered({ x: 200, z: 0, yaw: 0 }, DEFAULT_SEED)).toBe(false);

    const weather = createWeatherState(DEFAULT_SEED, 0, 0);
    weather.phase = 'active';
    weather.intensity = 1;
    weather.sheltered = true;
    const fx = weatherEffects(weather);
    expect(fx.hullDps).toBe(0);
    expect(fx.energyMult).toBeLessThan(1.1);
  });

  it('maps each biome to its signature weather type', () => {
    expect(createWeatherState(DEFAULT_SEED, 0, 0).kind).toBe('sandstorm');
    expect(createWeatherState(DEFAULT_SEED, 400, 0).kind).toBe('emp');
    expect(createWeatherState(DEFAULT_SEED, 0, 380).kind).toBe('ashstorm');
    expect(createWeatherState(DEFAULT_SEED, 0, -440).kind).toBe('blizzard');
  });
});
