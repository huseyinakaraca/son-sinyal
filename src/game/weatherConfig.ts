import type { BiomeId } from '../world/biomes';

export type WeatherKind = 'sandstorm' | 'emp' | 'ashstorm' | 'blizzard';
export type WeatherPhase = 'clear' | 'warning' | 'active' | 'subsiding';

export interface WeatherSpec {
  name: string;
  warningText: string;
  activeText: string;
  colorHex: number;
  fogScale: number;
  energyMult: number;
  hullDps: number;
  radarScale: number;
  tractionScale: number;
}

export const WEATHER_TIMING = {
  clearDuration: 75,
  warningDuration: 12,
  activeDuration: 34,
  subsidingDuration: 12,
  shelterPad: 11,
  safeShelterRadius: 36,
  durabilityFloor: 10,
} as const;

export const BIOME_WEATHER: Record<BiomeId, WeatherKind> = {
  kizil: 'sandstorm',
  kristal: 'emp',
  kara: 'ashstorm',
  kuzey: 'blizzard',
};

export const WEATHER_SPECS: Record<WeatherKind, WeatherSpec> = {
  sandstorm: {
    name: 'Kum Fırtınası',
    warningText: 'Kum fırtınası yaklaşıyor',
    activeText: 'Kum fırtınası · Görüş düşük',
    colorHex: 0xd99b6c,
    fogScale: 0.42,
    energyMult: 1.18,
    hullDps: 0.65,
    radarScale: 0.72,
    tractionScale: 0.94,
  },
  emp: {
    name: 'Elektromanyetik Parazit',
    warningText: 'EM parazit dalgası yaklaşıyor',
    activeText: 'EM parazit · Radar zayıfladı',
    colorHex: 0x9b7aff,
    fogScale: 0.68,
    energyMult: 1.32,
    hullDps: 0.35,
    radarScale: 0.42,
    tractionScale: 1,
  },
  ashstorm: {
    name: 'Kül Fırtınası',
    warningText: 'Kül fırtınası yaklaşıyor',
    activeText: 'Kül fırtınası · Sığınak ara',
    colorHex: 0x5c4640,
    fogScale: 0.4,
    energyMult: 1.24,
    hullDps: 1.1,
    radarScale: 0.65,
    tractionScale: 0.92,
  },
  blizzard: {
    name: 'Tipi',
    warningText: 'Tipi yaklaşıyor',
    activeText: 'Tipi · Zemin kaygan',
    colorHex: 0xd7ecff,
    fogScale: 0.38,
    energyMult: 1.38,
    hullDps: 0.7,
    radarScale: 0.68,
    tractionScale: 0.72,
  },
};
