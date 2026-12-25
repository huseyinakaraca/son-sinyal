import { CHUNK_SIZE, chunkCoordinate, coordinateRandom, groundHeight, trailCenter } from './terrain';
import { isNearStructure, structuresForSeed } from './structures';
import { biomeAt } from './biomes';
import { isNearLandmark, landmarkCollidersForSeed, type SolidCylinder } from './landmarks';

export const ROCKS_PER_CHUNK = 22;
export const BIOME_PROPS_PER_CHUNK = 2;
export const SMALL_ROCK_SIZE = 0.80;
export const MEDIUM_ROCK_SIZE = 1.00;
const RELAY_Z = -105;
export const RELAY_X = trailCenter(RELAY_Z) + 7;

export interface CircleFootprint {
  x: number;
  z: number;
  radius: number;
}

export interface BoxFootprint {
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
}

export interface Rock extends CircleFootprint {
  y: number;
  size: number;
  slot: number;
}

export interface BiomeOutcrop extends SolidCylinder {
  yaw: number;
  scale: number;
  biome: 'kristal' | 'kara' | 'kuzey';
}

export type Footprint = CircleFootprint | BoxFootprint;

export const RELAY_BASE: BoxFootprint = { x: RELAY_X, z: RELAY_Z, halfWidth: 3.4, halfDepth: 2.65 };
export const RELAYS = [
  { ...RELAY_BASE, id: 'kizil', name: 'Kızıl Röle' },
  { ...RELAY_BASE, id: 'kuzey', name: 'Kuzey Rölesi', x: trailCenter(-255), z: -255 },
  { ...RELAY_BASE, id: 'guney', name: 'Güney Rölesi', x: trailCenter(166), z: 166 },
];
export type Relay = typeof RELAYS[number];

export function rocksInChunk(chunkX: number, chunkZ: number, seed: number): Rock[] {
  const rocks: Rock[] = [];
  for (let slot = 0; slot < ROCKS_PER_CHUNK; slot++) {
    const rockSeed = seed + slot * 101;
    const x = (chunkX + coordinateRandom(chunkX, chunkZ, rockSeed)) * CHUNK_SIZE;
    const z = (chunkZ + coordinateRandom(chunkX, chunkZ, rockSeed + 1)) * CHUNK_SIZE;
    if (Math.abs(x - trailCenter(z)) < 6) continue;

    const size = 0.26 + coordinateRandom(chunkX, chunkZ, rockSeed + 2) ** 3 * 1.9;
    if (isNearStructure(x, z, seed, size * 1.35)) continue;
    if (isNearLandmark(x, z, seed, size * 1.35)) continue;
    rocks.push({ x, z, y: groundHeight(x, z, seed) + size * 0.14, size, slot, radius: size * 1.28 });
  }
  return rocks;
}

export function biomeOutcropsInChunk(chunkX: number, chunkZ: number, seed: number, chunkRocks?: readonly Rock[]): BiomeOutcrop[] {
  const outcrops: BiomeOutcrop[] = [];
  const rocks = chunkRocks ?? rocksInChunk(chunkX, chunkZ, seed);
  for (let i = 0; i < BIOME_PROPS_PER_CHUNK; i++) {
    const px = (chunkX + coordinateRandom(chunkX, chunkZ, seed + 1401 + i * 7)) * CHUNK_SIZE;
    const pz = (chunkZ + coordinateRandom(chunkX, chunkZ, seed + 1402 + i * 7)) * CHUNK_SIZE;
    if (Math.abs(px - trailCenter(pz)) < 7.2) continue;
    if (isNearStructure(px, pz, seed, 1.8)) continue;
    if (isNearLandmark(px, pz, seed, 2.2)) continue;
    if (RELAYS.some(r => Math.abs(px - r.x) < r.halfWidth + 2 && Math.abs(pz - r.z) < r.halfDepth + 2)) continue;
    if (rocks.some(rock => Math.hypot(px - rock.x, pz - rock.z) < rock.radius + 1.4)) continue;

    const b = biomeAt(px, pz, seed);
    if (b === 'kizil') continue;
    const scale = 0.85 + coordinateRandom(chunkX, chunkZ, seed + 1404 + i * 7) * 0.55;
    const yaw = coordinateRandom(chunkX, chunkZ, seed + 1403 + i * 7) * Math.PI * 2;
    const radius = b === 'kristal' ? 0.78 * scale : b === 'kara' ? 0.95 * scale : 0.82 * scale;
    const height = b === 'kristal' ? 2.4 * scale : b === 'kara' ? 2.8 * scale : 2.2 * scale;
    outcrops.push({
      x: px,
      y: groundHeight(px, pz, seed),
      z: pz,
      radius,
      height,
      yaw,
      scale,
      biome: b,
    });
  }
  return outcrops;
}

export class NearbyObstacles {
  readonly rocks: Rock[] = [];
  readonly softRocks: Rock[] = [];
  readonly solidCylinders: SolidCylinder[] = [];
  readonly footprints: Footprint[] = [];
  private chunkX = Infinity;
  private chunkZ = Infinity;

  constructor(private readonly seed: number) {}

  update(x: number, z: number): void {
    const chunkX = chunkCoordinate(x);
    const chunkZ = chunkCoordinate(z);
    if (chunkX === this.chunkX && chunkZ === this.chunkZ) return;

    this.chunkX = chunkX;
    this.chunkZ = chunkZ;
    this.rocks.length = 0;
    this.softRocks.length = 0;
    this.solidCylinders.length = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = chunkX + dx;
        const cz = chunkZ + dz;
        const chunkRocks = rocksInChunk(cx, cz, this.seed);
        this.rocks.push(...chunkRocks);
        this.solidCylinders.push(...biomeOutcropsInChunk(cx, cz, this.seed, chunkRocks));
      }
    }
    const centerX = (chunkX + 0.5) * CHUNK_SIZE;
    const centerZ = (chunkZ + 0.5) * CHUNK_SIZE;
    const nearSq = 110 * 110;
    for (const c of landmarkCollidersForSeed(this.seed)) {
      const dx = c.x - centerX;
      const dz = c.z - centerZ;
      if (dx * dx + dz * dz <= nearSq) {
        this.solidCylinders.push(c);
      }
    }
    const largeRocks: Rock[] = [];
    for (const rock of this.rocks) {
      if (rock.size >= MEDIUM_ROCK_SIZE) largeRocks.push(rock);
      else this.softRocks.push(rock);
    }
    this.footprints.length = 0;
    this.footprints.push(...RELAYS, ...structuresForSeed(this.seed), ...largeRocks, ...this.solidCylinders);
  }
}
