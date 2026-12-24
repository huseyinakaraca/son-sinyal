import { coordinateRandom, groundHeight, trailCenter } from './terrain';

export type StructureKind = 'station' | 'research' | 'wreck' | 'mine';

export interface Structure {
  id: string;
  kind: StructureKind;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  halfWidth: number;
  halfDepth: number;
  height: number;
  clearanceRadius: number;
  discoverRange: number;
  interactRange: number;
}

export const STRUCTURE_IDS = ['servis-1', 'arastirma-1', 'enkaz-1', 'maden-1'] as const;

export const LORE_LOGS: readonly string[] = [
  'Kayıt 01: Kızıl Düzlük röle ağı bir kum fırtınasından sonra kilitlendi. Son sinyal kuzey sektörden geldi.',
  'Kayıt 02: Gözcü ve Muhafız dronları savunma protokolüne takıldı. Tüm birimler kule çevresinde devriye geziyor.',
  'Kayıt 03: Enkazdan veri modülünü ve madenden kristalleri çıkar; servis istasyonu ağ senkronunu tamamlayabilir.',
];

let cachedSeed = NaN;
let cachedStructures: readonly Structure[] = [];

function jitter(seed: number, salt: number, span: number): number {
  return (coordinateRandom(seed & 0xffff, salt, seed + 521) - 0.5) * 2 * span;
}

export function structuresForSeed(seed: number): readonly Structure[] {
  if (seed === cachedSeed) return cachedStructures;

  const stationZ = -46 + jitter(seed, 11, 2.5);
  const stationX = trailCenter(stationZ) - 18 + jitter(seed, 12, 2.5);

  const researchZ = -140 + jitter(seed, 21, 4);
  const researchX = trailCenter(researchZ) + 34 + jitter(seed, 22, 4);

  const wreckZ = -225 + jitter(seed, 31, 4);
  const wreckX = trailCenter(wreckZ) - 38 + jitter(seed, 32, 4);

  const mineZ = 138 + jitter(seed, 41, 4);
  const mineX = trailCenter(mineZ) + 36 + jitter(seed, 42, 4);

  cachedSeed = seed;
  cachedStructures = [
    {
      id: 'servis-1',
      kind: 'station',
      name: 'Güvenli Servis İstasyonu',
      x: stationX,
      y: groundHeight(stationX, stationZ, seed),
      z: stationZ,
      yaw: 0,
      halfWidth: 4.0,
      halfDepth: 3.0,
      height: 4.8,
      clearanceRadius: 11,
      discoverRange: 26,
      interactRange: 10.5,
    },
    {
      id: 'arastirma-1',
      kind: 'research',
      name: 'Terk Edilmiş Araştırma Üssü',
      x: researchX,
      y: groundHeight(researchX, researchZ, seed),
      z: researchZ,
      yaw: 0,
      halfWidth: 4.8,
      halfDepth: 3.8,
      height: 8.5,
      clearanceRadius: 12,
      discoverRange: 28,
      interactRange: 11,
    },
    {
      id: 'enkaz-1',
      kind: 'wreck',
      name: 'Uzay Gemisi Enkazı',
      x: wreckX,
      y: groundHeight(wreckX, wreckZ, seed),
      z: wreckZ,
      yaw: 0,
      halfWidth: 5.4,
      halfDepth: 3.2,
      height: 5.5,
      clearanceRadius: 13,
      discoverRange: 30,
      interactRange: 11.5,
    },
    {
      id: 'maden-1',
      kind: 'mine',
      name: 'Maden Tesisi',
      x: mineX,
      y: groundHeight(mineX, mineZ, seed),
      z: mineZ,
      yaw: 0,
      halfWidth: 4.6,
      halfDepth: 4.0,
      height: 11.5,
      clearanceRadius: 12.5,
      discoverRange: 28,
      interactRange: 11,
    },
  ];
  return cachedStructures;
}

export function isNearStructure(x: number, z: number, seed: number, extraPadding = 0): boolean {
  for (const s of structuresForSeed(seed)) {
    const r = s.clearanceRadius + extraPadding;
    const dx = x - s.x;
    const dz = z - s.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}
