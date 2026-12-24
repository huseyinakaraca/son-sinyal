import { coordinateRandom, groundHeight, trailCenter } from './terrain';

export type StructureKind = 'station' | 'research' | 'wreck' | 'mine' | 'crystalLab' | 'lavaCore' | 'northStation' | 'signalCenter';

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

export const STRUCTURE_IDS = [
  'servis-1', 'arastirma-1', 'enkaz-1', 'maden-1',
  'kristal-1', 'kara-1', 'kuzey-1', 'sinyal-merkezi',
] as const;

export const LORE_LOGS: readonly string[] = [
  'Kayıt 01: Kızıl Düzlük röle ağı büyük fırtınadan sonra kilitlendi. Son zayıf yankı kuzey sektörden geldi.',
  'Kayıt 02: Gözcü ve Muhafız dronları savunma protokolünde takılı kaldı. Her yaklaşanı tehdit sayıyorlar.',
  'Kayıt 03: Enkazdan kurtarılan veri modülü, üç dış biyomdaki yedek istasyonların hâlâ açık olduğunu gösteriyor.',
  'Kayıt 04: Kristal Havzası reaktörü aşırı yüklenmiş durumda. 15 birim enerji aktarımı fazı dengeleyebilir.',
  'Kayıt 05: Kara Vadi çekirdek sahasında ısı dalgaları düzenli atımlar üretiyor. Çevre Kalkanı geçişi güvenli kılar.',
  'Kayıt 06: Donmuş Kuzey veri istasyonu, Sinyal Merkezi’nin şifreli koordinat anahtarını saklıyor.',
  'Kayıt 07: Son komuta sinyali bir muhafız birimini merkezin tepesinde aktif tutuyor. Kalkan fazını dikkatle takip et.',
  'Kayıt 08: Tüm düğümler yeniden eşitlendi. Kızıl Düzlük’ten yıldızlararası hatta ilk yanıt bekleniyor.',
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

  const kristalX = 325 + jitter(seed, 51, 8);
  const kristalZ = -20 + jitter(seed, 52, 8);

  const karaX = 38 + jitter(seed, 61, 8);
  const karaZ = 305 + jitter(seed, 62, 8);

  const kuzeyX = -36 + jitter(seed, 71, 8);
  const kuzeyZ = -365 + jitter(seed, 72, 8);

  const signalX = 255 + jitter(seed, 81, 6);
  const signalZ = -350 + jitter(seed, 82, 6);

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
    {
      id: 'kristal-1',
      kind: 'crystalLab',
      name: 'Kristal Enerji Tesisi',
      x: kristalX,
      y: groundHeight(kristalX, kristalZ, seed),
      z: kristalZ,
      yaw: 0,
      halfWidth: 4.6,
      halfDepth: 3.8,
      height: 9.2,
      clearanceRadius: 13,
      discoverRange: 30,
      interactRange: 11.5,
    },
    {
      id: 'kara-1',
      kind: 'lavaCore',
      name: 'Volkanik Çekirdek Sahası',
      x: karaX,
      y: groundHeight(karaX, karaZ, seed),
      z: karaZ,
      yaw: 0,
      halfWidth: 4.8,
      halfDepth: 4.0,
      height: 8.6,
      clearanceRadius: 13,
      discoverRange: 30,
      interactRange: 11.5,
    },
    {
      id: 'kuzey-1',
      kind: 'northStation',
      name: 'Kuzey Veri İstasyonu',
      x: kuzeyX,
      y: groundHeight(kuzeyX, kuzeyZ, seed),
      z: kuzeyZ,
      yaw: 0,
      halfWidth: 4.6,
      halfDepth: 3.6,
      height: 9.8,
      clearanceRadius: 13,
      discoverRange: 30,
      interactRange: 11.5,
    },
    {
      id: 'sinyal-merkezi',
      kind: 'signalCenter',
      name: 'Sinyal Merkezi',
      x: signalX,
      y: groundHeight(signalX, signalZ, seed),
      z: signalZ,
      yaw: 0,
      halfWidth: 6.0,
      halfDepth: 5.0,
      height: 18.0,
      clearanceRadius: 16,
      discoverRange: 42,
      interactRange: 13.5,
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
