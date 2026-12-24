import { CHUNK_SIZE, chunkCoordinate, coordinateRandom, groundHeight, trailCenter } from './terrain';
import { isNearStructure, structuresForSeed } from './structures';

export const ROCKS_PER_CHUNK = 22;
export const SMALL_ROCK_SIZE = 0.85;
export const MEDIUM_ROCK_SIZE = 1.15;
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
    rocks.push({ x, z, y: groundHeight(x, z, seed) + size * 0.14, size, slot, radius: size * 1.35 });
  }
  return rocks;
}

export class NearbyObstacles {
  readonly rocks: Rock[] = [];
  readonly softRocks: Rock[] = [];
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
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.rocks.push(...rocksInChunk(chunkX + dx, chunkZ + dz, this.seed));
      }
    }
    const largeRocks: Rock[] = [];
    for (const rock of this.rocks) {
      if (rock.size >= MEDIUM_ROCK_SIZE) largeRocks.push(rock);
      else this.softRocks.push(rock);
    }
    this.footprints.length = 0;
    this.footprints.push(...RELAYS, ...structuresForSeed(this.seed), ...largeRocks);
  }
}
