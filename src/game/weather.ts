import { biomeAt } from '../world/biomes';
import { structuresForSeed } from '../world/structures';
import type { Pose } from './drive';
import { BIOME_WEATHER, WEATHER_SPECS, WEATHER_TIMING, type WeatherKind, type WeatherPhase } from './weatherConfig';

export interface WeatherState {
  phase: WeatherPhase;
  kind: WeatherKind;
  timer: number;
  intensity: number;
  sheltered: boolean;
}

export function createWeatherState(seed: number, x = 0, z = 0): WeatherState {
  return {
    phase: 'clear',
    kind: BIOME_WEATHER[biomeAt(x, z, seed)],
    timer: WEATHER_TIMING.clearDuration,
    intensity: 0,
    sheltered: true,
  };
}

export type ShelterStatus = 'structure' | 'safezone' | 'none';

export function shelterStatus(pose: Pose, seed: number): ShelterStatus {
  for (const s of structuresForSeed(seed)) {
    if (Math.hypot(s.x - pose.x, s.z - pose.z) <= s.clearanceRadius + WEATHER_TIMING.shelterPad * 0.25) {
      return 'structure';
    }
  }
  if (Math.hypot(pose.x, pose.z) <= WEATHER_TIMING.safeShelterRadius) return 'safezone';
  return 'none';
}

export function isSheltered(pose: Pose, seed: number): boolean {
  return shelterStatus(pose, seed) !== 'none';
}

export function stepWeather(state: WeatherState, pose: Pose, seed: number, dt: number): void {
  state.sheltered = isSheltered(pose, seed);
  state.timer -= dt;

  if (state.phase === 'clear') {
    state.kind = BIOME_WEATHER[biomeAt(pose.x, pose.z, seed)];
    state.intensity = 0;
    if (state.timer <= 0) {
      state.phase = 'warning';
      state.timer = WEATHER_TIMING.warningDuration;
    }
  } else if (state.phase === 'warning') {
    const progress = 1 - Math.max(0, state.timer / WEATHER_TIMING.warningDuration);
    state.intensity = progress * 0.28;
    if (state.timer <= 0) {
      state.phase = 'active';
      state.timer = WEATHER_TIMING.activeDuration;
    }
  } else if (state.phase === 'active') {
    state.intensity = Math.min(1, state.intensity + dt * 0.7);
    if (state.timer <= 0) {
      state.phase = 'subsiding';
      state.timer = WEATHER_TIMING.subsidingDuration;
    }
  } else {
    state.intensity = Math.max(0, state.timer / WEATHER_TIMING.subsidingDuration);
    if (state.timer <= 0) {
      state.phase = 'clear';
      state.timer = WEATHER_TIMING.clearDuration;
      state.intensity = 0;
    }
  }
}

export interface WeatherEffects {
  fogScale: number;
  energyMult: number;
  hullDps: number;
  radarScale: number;
  tractionScale: number;
}

export function weatherEffects(state: WeatherState, hazardScale = 1): WeatherEffects {
  if (state.intensity <= 0.01) {
    return { fogScale: 1, energyMult: 1, hullDps: 0, radarScale: 1, tractionScale: 1 };
  }
  const spec = WEATHER_SPECS[state.kind];
  const i = state.intensity;
  const shelterMult = state.sheltered ? 0 : hazardScale;
  const energyPenalty = (spec.energyMult - 1) * i * (state.sheltered ? 0.35 : hazardScale);
  return {
    fogScale: 1 - (1 - spec.fogScale) * i,
    energyMult: 1 + energyPenalty,
    hullDps: spec.hullDps * i * shelterMult,
    radarScale: 1 - (1 - spec.radarScale) * i,
    tractionScale: 1 - (1 - spec.tractionScale) * i,
  };
}
