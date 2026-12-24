import { coordinateRandom } from './terrain';

// Keep import used if other modules depend on biome seed logic.
void coordinateRandom;

export type BiomeId = 'kizil' | 'kristal' | 'kara' | 'kuzey';

export interface BiomeInfo {
  id: BiomeId;
  name: string;
  fogHex: number;
  ambientHex: number;
  groundHex: number;
  mapColor: string;
  description: string;
}

export interface BiomeWeights {
  kizil: number;
  kristal: number;
  kara: number;
  kuzey: number;
}

export const MAP_RADIUS = 640;

export const BIOMES: Record<BiomeId, BiomeInfo> = {
  kizil: {
    id: 'kizil',
    name: 'Kızıl Düzlük',
    fogHex: 0xe2a282,
    ambientHex: 0xfff3ef,
    groundHex: 0xc38b70,
    mapColor: '#c97852',
    description: 'Açık kum tepeleri, başlangıç alanı ve iletişim kuleleri',
  },
  kristal: {
    id: 'kristal',
    name: 'Kristal Havzası',
    fogHex: 0x7a6da8,
    ambientHex: 0xe3dcff,
    groundHex: 0x615688,
    mapColor: '#7e6bc4',
    description: 'Mor-turkuaz kristal oluşumları ve enerji araştırma tesisi',
  },
  kara: {
    id: 'kara',
    name: 'Kara Vadi',
    fogHex: 0x5c3c36,
    ambientHex: 0xffd2b8,
    groundHex: 0x453532,
    mapColor: '#4e3733',
    description: 'Bazalt sütunlar, kül zemini ve sıcak lav çatlakları',
  },
  kuzey: {
    id: 'kuzey',
    name: 'Donmuş Kuzey',
    fogHex: 0xaec9dc,
    ambientHex: 0xeaf6ff,
    groundHex: 0x86a3b8,
    mapColor: '#99bfd6',
    description: 'Karlı buz düzlükleri, kaygan zemin ve soğuk tüketimi',
  },
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function biomeWeights(x: number, z: number, seed: number): BiomeWeights {
  // Smooth continuous trigonometric warp keeps central Kızıl Düzlük pure and creates organic curved borders.
  const s = (seed % 997) * 0.013;
  const warpX = Math.sin(z * 0.0085 + s) * 26 + Math.cos(z * 0.019 - x * 0.005 + s * 1.7) * 12;
  const warpZ = Math.sin(x * 0.008 - s * 1.3) * 11 + Math.cos(x * 0.018 + z * 0.005 + s * 0.9) * 5;
  const radialBend = Math.max(0, Math.abs(x) - 110) * 0.14;
  const kristalRaw = smoothstep(235, 325, x + warpX);
  const karaRaw = smoothstep(205, 295, z + warpZ + radialBend * 0.45);
  const kuzeyRaw = smoothstep(-275, -365, z - warpZ - radialBend * 0.45);

  const nonKizilSum = kristalRaw + karaRaw + kuzeyRaw;
  if (nonKizilSum <= 0) {
    return { kizil: 1, kristal: 0, kara: 0, kuzey: 0 };
  }
  const scale = nonKizilSum > 1 ? 1 / nonKizilSum : 1;
  const kristal = kristalRaw * scale;
  const kara = karaRaw * scale;
  const kuzey = kuzeyRaw * scale;
  const kizil = Math.max(0, 1 - (kristal + kara + kuzey));
  return { kizil, kristal, kara, kuzey };
}

export function biomeAt(x: number, z: number, seed: number): BiomeId {
  const w = biomeWeights(x, z, seed);
  let best: BiomeId = 'kizil';
  let bestW = w.kizil;
  if (w.kristal > bestW) { best = 'kristal'; bestW = w.kristal; }
  if (w.kara > bestW) { best = 'kara'; bestW = w.kara; }
  if (w.kuzey > bestW) { best = 'kuzey'; }
  return best;
}

export function biomeInfo(id: BiomeId): BiomeInfo {
  return BIOMES[id];
}

export function biomeTraction(x: number, z: number, seed: number): number {
  const w = biomeWeights(x, z, seed);
  return 1 - w.kuzey * 0.42;
}

export function biomeEnergyMultiplier(x: number, z: number, seed: number): number {
  const w = biomeWeights(x, z, seed);
  return 1 + w.kuzey * 0.35 + w.kara * 0.12;
}

// Returns thermal hazard damage per second inside Kara Vadi lava fissures (0 outside).
export function biomeLavaHazard(x: number, z: number, seed: number): number {
  const w = biomeWeights(x, z, seed);
  if (w.kara < 0.35) return 0;
  // Deterministic fissure bands with generous safe crossings.
  const band = Math.sin(x * 0.048 + z * 0.022 + (seed % 17)) * Math.cos(z * 0.036 - x * 0.015);
  if (band > 0.82) return 4.5 * w.kara;
  return 0;
}

// Deterministic EM anomaly pylon positions inside Kristal Havzası.
export const EM_ANOMALIES = [
  { x: 300, z: -8, radius: 22 },
  { x: 368, z: 32, radius: 24 },
  { x: 356, z: -82, radius: 22 },
] as const;

export function biomeEmAnomaly(x: number, z: number, seed: number): number {
  const w = biomeWeights(x, z, seed);
  if (w.kristal < 0.25) return 0;
  let strength = 0;
  for (const pylon of EM_ANOMALIES) {
    const d = Math.hypot(x - pylon.x, z - pylon.z);
    if (d < pylon.radius) {
      strength = Math.max(strength, (1 - d / pylon.radius) * w.kristal);
    }
  }
  return strength;
}

export function isBeyondFrontier(x: number, z: number): boolean {
  return Math.hypot(x, z) > MAP_RADIUS;
}
