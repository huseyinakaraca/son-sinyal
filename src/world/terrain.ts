import { biomeWeights } from './biomes';

export const CHUNK_SIZE = 64;
export const CHUNK_SEGMENTS = 32;
export const GRID_STEP = CHUNK_SIZE / CHUNK_SEGMENTS;
export const DEFAULT_SEED = 2038;
export const WORLD_LIMIT = 32_768;

export function coordinateRandom(x: number, z: number, seed: number): number {
  let hash = Math.imul(x, 374_761_393) ^ Math.imul(z, 668_265_263) ^ seed;
  hash = Math.imul(hash ^ (hash >>> 13), 1_274_126_177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4_294_967_296;
}

function noise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = coordinateRandom(ix, iz, seed);
  const b = coordinateRandom(ix + 1, iz, seed);
  const c = coordinateRandom(ix, iz + 1, seed);
  const d = coordinateRandom(ix + 1, iz + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

export function trailCenter(z: number): number {
  return -0.17 * z + 8 * Math.sin(z / 35);
}

export function terrainVertex(x: number, z: number, seed: number): number {
  const trailDistance = Math.abs(x - trailCenter(z));
  const offTrail = 1 - Math.exp(-trailDistance * trailDistance / 290);
  const dunes = noise(x / 60, z / 75, seed) * 12;
  const ridges = noise(x / 126, z / 110, seed + 29) ** 3 * 34;
  const ripples = noise(x / 14, z / 19, seed + 7) * 2.6;
  const base = (dunes + ridges - 8) * (0.42 + offTrail * 0.58) + ripples * offTrail;

  const bw = biomeWeights(x, z, seed);
  if (bw.kizil >= 0.9999) return base;

  let height = base * bw.kizil;
  if (bw.kristal > 0) {
    // Stepped crystal basins framed by sharper ridge walls.
    const crater = Math.sin(x / 38) * Math.cos(z / 42) * 5.2;
    const terraced = Math.round((dunes * 0.9 + crater) / 2.4) * 2.4;
    const walls = noise(x / 52, z / 52, seed + 113) ** 2 * 14;
    height += (terraced + walls - 6.5) * bw.kristal;
  }
  if (bw.kara > 0) {
    // Terraced basalt plateaus and sunken volcanic channels.
    const plateau = Math.floor(noise(x / 46, z / 46, seed + 157) * 4) * 3.1;
    const channel = Math.sin(x * 0.048 + z * 0.022 + (seed % 17)) * Math.cos(z * 0.036 - x * 0.015);
    const fissureDip = channel > 0.72 ? -3.4 * ((channel - 0.72) / 0.28) : 0;
    height += (plateau + fissureDip - 3.5) * bw.kara;
  }
  if (bw.kuzey > 0) {
    // Broad flat frozen ice lakes broken by crisp snow ridges.
    const lake = noise(x / 88, z / 88, seed + 211);
    const snowRidge = lake > 0.58 ? (lake - 0.58) * 22 : -1.4;
    const drift = noise(x / 24, z / 24, seed + 223) * 1.4;
    height += (snowRidge + drift - 1.2) * bw.kuzey;
  }
  return height;
}

export function groundHeight(x: number, z: number, seed: number): number {
  const left = Math.floor(x / GRID_STEP) * GRID_STEP;
  const near = Math.floor(z / GRID_STEP) * GRID_STEP;
  const u = (x - left) / GRID_STEP;
  const v = (z - near) / GRID_STEP;
  const topRight = terrainVertex(left + GRID_STEP, near, seed);
  const bottomLeft = terrainVertex(left, near + GRID_STEP, seed);

  // The mesh uses the diagonal between its top-right and bottom-left vertices.
  if (u + v <= 1) {
    const topLeft = terrainVertex(left, near, seed);
    return topLeft * (1 - u - v) + topRight * u + bottomLeft * v;
  }
  const bottomRight = terrainVertex(left + GRID_STEP, near + GRID_STEP, seed);
  return bottomRight * (u + v - 1) + topRight * (1 - v) + bottomLeft * (1 - u);
}

export function chunkCoordinate(position: number): number {
  return Math.floor(position / CHUNK_SIZE);
}
