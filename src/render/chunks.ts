import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage,
  Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector4,
} from 'three';
import {
  CHUNK_SEGMENTS, CHUNK_SIZE, GRID_STEP, chunkCoordinate, coordinateRandom,
  groundHeight, terrainVertex, trailCenter,
} from '../world/terrain';
import { MEDIUM_ROCK_SIZE, ROCKS_PER_CHUNK, rocksInChunk } from '../world/obstacles';
import { biomeAt, biomeLavaHazard, biomeWeights } from '../world/biomes';
import { Parts, type Point } from './parts';
import { sandMaterial } from './sand';

const ROW = CHUNK_SEGMENTS + 1;
const GRAVEL_RADIUS = 2;
const GRAVEL_TILE = 9;

// 4 stratified Kızıl sandstone shapes (deep -1.75 skirt + overhanging wind-carved ledges).
function sandstoneShape(variant: number): BufferGeometry {
  const rock = new Parts();
  const sides = (variant % 3) + 5;
  const profile = Array.from({ length: sides }, (_, i) => {
    const a = (i * Math.PI * 2) / sides;
    const radius = 0.78 + coordinateRandom(i, variant, 638) * 0.22;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, tilt: coordinateRandom(i, variant, 71) };
  });
  function ring(y: number, width: number, shift: number, slope = 0): Point[] {
    return profile.map(({ x, z, tilt }) => [x * width + shift, y + (tilt - 0.5) * 0.28 + x * slope, z * width]);
  }
  const tilt = ((variant % 3) - 1) * 0.16;
  const shelf = variant % 2 === 0 ? 1.06 : 0.88;
  rock.loft([0x7a635e, 0xab8d80, 0xd8b99d, 0xf2d9b8, 0xffecd8], [
    ring(-1.75, 0.82, 0),
    ring(-0.22, 1.0, 0),
    ring(0.24, shelf, variant % 2 === 0 ? 0.1 : -0.06, tilt * 0.6),
    ring(0.56, 0.72, 0.14, tilt),
    ring(0.92, 0.22 + variant * 0.07, variant < 2 ? 0.3 : -0.1, tilt),
  ]);
  return rock.geometry();
}

// 3 angular crystalline boulders for Kristal Havzası.
function crystalRockShape(variant: number): BufferGeometry {
  const rock = new Parts();
  const sides = 5 + (variant % 2);
  const profile = Array.from({ length: sides }, (_, i) => {
    const a = (i * Math.PI * 2) / sides + variant * 0.35;
    const radius = 0.72 + coordinateRandom(i, variant + 10, 709) * 0.28;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, peak: coordinateRandom(i, variant, 211) };
  });
  const ring = (y: number, w: number, ox: number, oz: number, jag = 0): Point[] =>
    profile.map(({ x, z, peak }) => [x * w + ox, y + (peak - 0.5) * jag, z * w + oz]);
  rock.loft([0x5a507d, 0x7d6bb3, 0xa892d6, 0x9ef6f2], [
    ring(-1.75, 0.86, 0, 0, 0.1),
    ring(-0.1, 0.96, 0, 0, 0.25),
    ring(0.68, 0.66, (variant - 1) * 0.14, 0.08, 0.42),
    ring(1.28, 0.18, (variant - 1) * 0.26, -0.06, 0.22),
  ]);
  return rock.geometry();
}

// 3 stepped hexagonal volcanic basalt outcrops for Kara Vadi.
function basaltRockShape(variant: number): BufferGeometry {
  const rock = new Parts();
  const profile = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI * 2) / 6 + variant * 0.25;
    const radius = 0.82 + coordinateRandom(i, variant + 20, 811) * 0.16;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, h: coordinateRandom(i, variant, 313) };
  });
  const ring = (y: number, w: number, slope = 0): Point[] =>
    profile.map(({ x, z, h }) => [x * w, y + (h - 0.5) * slope, z * w]);
  rock.loft([0x3c3434, 0x5c504f, 0x786866, 0x998885], [
    ring(-1.75, 0.92, 0.08),
    ring(-0.08, 0.98, 0.1),
    ring(0.42, 0.94, 0.14),
    ring(0.46, 0.68, 0.12),
    ring(1.06 + (variant % 2) * 0.25, 0.56, 0.26),
  ]);
  return rock.geometry();
}

// 2 fractured ice-slab / snow-crusted boulder shapes for Donmuş Kuzey.
function iceRockShape(variant: number): BufferGeometry {
  const rock = new Parts();
  const sides = 5 + variant;
  const profile = Array.from({ length: sides }, (_, i) => {
    const a = (i * Math.PI * 2) / sides;
    const radius = 0.76 + coordinateRandom(i, variant + 30, 919) * 0.24;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, shift: coordinateRandom(i, variant, 409) };
  });
  const ring = (y: number, w: number, tilt: number, snow = 0): Point[] =>
    profile.map(({ x, z, shift }) => [x * w, y + x * tilt + (shift - 0.5) * snow, z * w]);
  const tilt = variant === 0 ? 0.24 : -0.22;
  rock.loft([0x8da6b8, 0xb6d3e3, 0xe4f3fb, 0xffffff], [
    ring(-1.75, 0.88, 0, 0.08),
    ring(-0.15, 1.0, 0.06, 0.18),
    ring(0.52, 0.82, tilt, 0.22),
    ring(0.88, 0.34, tilt * 1.15, 0.14),
  ]);
  return rock.geometry();
}

function buildRockShapes(): BufferGeometry[] {
  return [
    // 0..3 Kızıl sandstone
    sandstoneShape(0), sandstoneShape(1), sandstoneShape(2), sandstoneShape(3),
    // 4..6 Kristal angular
    crystalRockShape(0), crystalRockShape(1), crystalRockShape(2),
    // 7..9 Kara basalt
    basaltRockShape(0), basaltRockShape(1), basaltRockShape(2),
    // 10..11 Kuzey ice slabs
    iceRockShape(0), iceRockShape(1),
  ];
}

function pickRockShape(chunkX: number, chunkZ: number, seed: number): number {
  const cx = (chunkX + 0.5) * CHUNK_SIZE;
  const cz = (chunkZ + 0.5) * CHUNK_SIZE;
  const biome = biomeAt(cx, cz, seed);
  const r = coordinateRandom(chunkX, chunkZ, seed + 171);
  if (biome === 'kristal') return 4 + Math.floor(r * 3);
  if (biome === 'kara') return 7 + Math.floor(r * 3);
  if (biome === 'kuzey') return 10 + Math.floor(r * 2);
  return Math.floor(r * 4);
}

function terrainIndices(): BufferAttribute {
  const indices = new Uint16Array(CHUNK_SEGMENTS ** 2 * 6);
  let offset = 0;
  for (let z = 0; z < CHUNK_SEGMENTS; z++) {
    for (let x = 0; x < CHUNK_SEGMENTS; x++) {
      const top = z * ROW + x;
      const bottom = top + ROW;
      indices.set([top, bottom, top + 1, top + 1, bottom, bottom + 1], offset);
      offset += 6;
    }
  }
  return new BufferAttribute(indices, 1);
}

class Chunk {
  readonly group = new Group();
  private readonly surface: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly rocks: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
  private readonly proxy = new Object3D();
  private readonly color = new Color();
  private readonly blendColor = new Color();
  private readonly positions = new BufferAttribute(new Float32Array(ROW ** 2 * 3), 3);
  private readonly colors = new BufferAttribute(new Float32Array(ROW ** 2 * 3), 3);

  constructor(
    index: BufferAttribute,
    terrainMaterial: MeshStandardMaterial,
    private readonly shapes: BufferGeometry[],
    rockMaterial: MeshStandardMaterial,
  ) {
    this.positions.setUsage(DynamicDrawUsage);
    this.colors.setUsage(DynamicDrawUsage);
    const geometry = new BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('color', this.colors);
    this.surface = new Mesh(geometry, terrainMaterial);
    this.surface.receiveShadow = true;

    this.rocks = new InstancedMesh(shapes[0], rockMaterial, ROCKS_PER_CHUNK);
    this.rocks.castShadow = true;
    this.rocks.receiveShadow = true;
    this.rocks.instanceMatrix.setUsage(DynamicDrawUsage);
    this.group.add(this.surface, this.rocks);
  }

  private shadeOutcrop(x: number, z: number, reach: number): void {
    // Shared edge vertices retain the same colour on both sides of a chunk seam.
    const firstRow = Math.max(1, Math.ceil((z - reach) / GRID_STEP));
    const lastRow = Math.min(ROW - 2, (z + reach) / GRID_STEP);
    const firstColumn = Math.max(1, Math.ceil((x - reach) / GRID_STEP));
    const lastColumn = Math.min(ROW - 2, (x + reach) / GRID_STEP);
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = firstColumn; col <= lastColumn; col++) {
        const distance = Math.hypot(col * GRID_STEP - x, row * GRID_STEP - z);
        const shade = Math.min(1, 0.32 + distance * 0.68 / reach);
        const index = row * ROW + col;
        this.color.fromBufferAttribute(this.colors, index).multiplyScalar(shade);
        this.colors.setXYZ(index, this.color.r, this.color.g, this.color.b);
      }
    }
  }

  moveTo(chunkX: number, chunkZ: number, seed: number): void {
    const originX = chunkX * CHUNK_SIZE;
    const originZ = chunkZ * CHUNK_SIZE;
    this.group.position.set(originX, 0, originZ);
    this.group.visible = true;

    for (let z = 0; z < ROW; z++) {
      for (let x = 0; x < ROW; x++) {
        const worldX = originX + x * GRID_STEP;
        const worldZ = originZ + z * GRID_STEP;
        const height = terrainVertex(worldX, worldZ, seed);
        const distance = Math.abs(worldX - trailCenter(worldZ));
        const trail = Math.max(0, 1 - distance / 6.4);
        const grain = coordinateRandom(worldX, worldZ, seed + 12);
        const band = Math.sin(height * 1.15 + worldZ * 0.068 + worldX * 0.115);
        const strata = Math.sin(height * 2.4) * 0.018;
        const ripple = Math.sin(worldZ * 0.31 + worldX * 0.15 + height);
        const light = 0.372 + grain * 0.072 + band * 0.032 + strata + ripple * 0.018 + trail * 0.095;
        this.color.setHSL(0.047 + trail * 0.02 + band * 0.009, 0.538 - trail * 0.11, light);
        const bw = biomeWeights(worldX, worldZ, seed);
        if (bw.kristal > 0) {
          const vein = Math.max(0, Math.sin(worldX * 0.09 + worldZ * 0.06) * Math.cos(worldZ * 0.08 - height * 0.25) - 0.65) * 2.85;
          if (vein > 0) this.blendColor.setHSL(0.49, 0.72, 0.44 + vein * 0.18);
          else this.blendColor.setHSL(0.76 + band * 0.045, 0.44, 0.32 + grain * 0.08 + ripple * 0.022);
          this.color.lerp(this.blendColor, bw.kristal);
        }
        if (bw.kara > 0) {
          const lava = biomeLavaHazard(worldX, worldZ, seed);
          if (lava > 0) this.blendColor.setHex(0xff521b);
          else {
            const ash = Math.max(0, Math.sin(worldX * 0.075 - worldZ * 0.055)) * 0.06;
            this.blendColor.setHSL(0.028, 0.1 + ash * 0.4, 0.15 + grain * 0.055 + band * 0.022 + ash);
          }
          this.color.lerp(this.blendColor, bw.kara);
        }
        if (bw.kuzey > 0) {
          const isIceSheet = height < -1.1;
          if (isIceSheet) this.blendColor.setHSL(0.55, 0.38, 0.64 + grain * 0.05 + ripple * 0.02);
          else this.blendColor.setHSL(0.56, 0.22, 0.76 + grain * 0.055 + band * 0.028);
          this.color.lerp(this.blendColor, bw.kuzey);
        }
        const vertex = z * ROW + x;
        this.positions.setXYZ(vertex, x * GRID_STEP, height, z * GRID_STEP);
        this.colors.setXYZ(vertex, this.color.r, this.color.g, this.color.b);
      }
    }
    this.positions.needsUpdate = true;
    this.rocks.geometry = this.shapes[pickRockShape(chunkX, chunkZ, seed)];
    let count = 0;
    for (const { x, y, z, size, slot } of rocksInChunk(chunkX, chunkZ, seed)) {
      const localX = x - originX;
      const localZ = z - originZ;
      const shape = coordinateRandom(chunkX, chunkZ, seed + 87 * slot);
      const tiltX = (coordinateRandom(chunkX, chunkZ, seed + 131 * slot) - 0.5) * 0.26;
      const tiltZ = (coordinateRandom(chunkX, chunkZ, seed + 157 * slot) - 0.5) * 0.26;
      const isSolidLarge = size >= MEDIUM_ROCK_SIZE;
      this.proxy.position.set(localX, y, localZ);
      this.proxy.scale.set(size * 1.28, size * (0.31 + shape * 0.3), size * (0.94 + shape * 0.34));
      this.proxy.rotation.set(tiltX, slot * 2.39996, tiltZ);
      this.color.setHSL(0.034 + shape * 0.02, 0.18 + shape * 0.22, 0.29 + shape * 0.16);
      const rbw = biomeWeights(x, z, seed);
      if (rbw.kristal > 0) {
        this.blendColor.setHSL(shape > 0.5 ? 0.48 : 0.78, 0.65, 0.45 + shape * 0.14);
        this.color.lerp(this.blendColor, rbw.kristal);
        if (isSolidLarge) this.proxy.scale.y *= 1 + rbw.kristal * 1.35;
      }
      if (rbw.kara > 0) {
        this.blendColor.setHSL(0.02, 0.08, 0.14 + shape * 0.08);
        this.color.lerp(this.blendColor, rbw.kara);
        if (isSolidLarge) this.proxy.scale.y *= 1 + rbw.kara * 1.65;
      }
      if (rbw.kuzey > 0) {
        this.blendColor.setHSL(0.56, 0.28, 0.72 + shape * 0.13);
        this.color.lerp(this.blendColor, rbw.kuzey);
      }
      this.proxy.updateMatrix();
      this.rocks.setMatrixAt(count, this.proxy.matrix);
      this.rocks.setColorAt(count, this.color);
      count++;

      this.shadeOutcrop(localX, localZ, size * 1.65);
    }
    this.colors.needsUpdate = true;
    this.surface.geometry.computeVertexNormals();
    this.surface.geometry.computeBoundingSphere();

    this.rocks.count = count;
    this.rocks.instanceMatrix.needsUpdate = true;
    if (this.rocks.instanceColor) this.rocks.instanceColor.needsUpdate = true;
    this.rocks.computeBoundingSphere();
  }
}

export class TerrainChunks {
  private readonly active = new Map<string, Chunk>();
  private readonly available: Chunk[] = [];
  private centerX = Infinity;
  private centerZ = Infinity;
  private readonly roverPose = new Vector4();
  private readonly gravel: InstancedMesh;
  private readonly stonesPerTile: number;
  private readonly pebble = new Object3D();
  private readonly tint = new Color();
  private readonly gravelBlend = new Color();
  private readonly terrainMaterial: MeshStandardMaterial;
  private readonly shapes: BufferGeometry[];
  private gravelX = Infinity;
  private gravelZ = Infinity;

  constructor(scene: Group, private readonly seed: number, private readonly radius: number, anisotropy = 1) {
    const index = terrainIndices();
    const terrainMaterial = sandMaterial(seed, this.roverPose, anisotropy);
    this.terrainMaterial = terrainMaterial;
    const shapes = buildRockShapes();
    this.shapes = shapes;
    const rockMaterial = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    const chip = new Parts();
    chip.loft([0xbfa59b, 0xffebcf], [
      [[-1, -0.68, -0.62], [0.67, -0.72, -0.7], [1, -0.7, 0.46], [-0.43, -0.82, 0.68]],
      [[-0.49, 0.28, -0.43], [0.18, 0.74, -0.28], [0.62, 0.49, 0.19], [-0.41, 0.52, 0.48]],
    ]);
    this.stonesPerTile = radius < 3 ? 5 : 12;
    const stones = this.stonesPerTile * (2 * GRAVEL_RADIUS + 1) ** 2;
    this.gravel = new InstancedMesh(chip.geometry(), rockMaterial, stones);
    this.gravel.instanceMatrix.setUsage(DynamicDrawUsage);
    this.gravel.receiveShadow = true;
    scene.add(this.gravel);
    const capacity = (radius * 2 + 1) ** 2;
    for (let indexInPool = 0; indexInPool < capacity; indexInPool++) {
      const chunk = new Chunk(index, terrainMaterial, shapes, rockMaterial);
      chunk.group.visible = false;
      scene.add(chunk.group);
      this.available.push(chunk);
    }
  }

  private scatterGravel(x: number, z: number): void {
    const tileX = Math.floor(x / GRAVEL_TILE);
    const tileZ = Math.floor(z / GRAVEL_TILE);
    if (tileX === this.gravelX && tileZ === this.gravelZ) return;
    this.gravelX = tileX;
    this.gravelZ = tileZ;
    let count = 0;
    for (let i = tileX - GRAVEL_RADIUS; i <= tileX + GRAVEL_RADIUS; i++) {
      for (let j = tileZ - GRAVEL_RADIUS; j <= tileZ + GRAVEL_RADIUS; j++) {
        for (let k = 0; k < this.stonesPerTile; k++) {
          const sample = this.seed + k * 67;
          const px = (i + coordinateRandom(i, j, sample)) * GRAVEL_TILE;
          const pz = (j + coordinateRandom(i, j, sample + 1)) * GRAVEL_TILE;
          const scale = coordinateRandom(i, j, sample + 2);
          const size = (0.028 + scale ** 3 * 0.176) * Math.min(1, 0.26 + Math.abs(px - trailCenter(pz)) / 6);
          this.pebble.position.set(px, groundHeight(px, pz, this.seed), pz);
          this.pebble.rotation.y = scale * 15;
          this.pebble.scale.set(size * 1.33, size * 0.74, size);
          this.pebble.updateMatrix();
          this.gravel.setMatrixAt(count, this.pebble.matrix);
          const shade = coordinateRandom(i, j, sample + 3);
          this.tint.setHSL(0.041, 0.29, 0.32 + shade * 0.19);
          const bw = biomeWeights(px, pz, this.seed);
          if (bw.kristal > 0) {
            this.gravelBlend.setHSL(shade > 0.5 ? 0.49 : 0.77, 0.58, 0.48 + shade * 0.16);
            this.tint.lerp(this.gravelBlend, bw.kristal);
          }
          if (bw.kara > 0) {
            this.gravelBlend.setHSL(0.02, 0.08, 0.16 + shade * 0.1);
            this.tint.lerp(this.gravelBlend, bw.kara);
          }
          if (bw.kuzey > 0) {
            this.gravelBlend.setHSL(0.56, 0.28, 0.74 + shade * 0.16);
            this.tint.lerp(this.gravelBlend, bw.kuzey);
          }
          this.gravel.setColorAt(count++, this.tint);
        }
      }
    }
    this.gravel.count = count;
    this.gravel.instanceMatrix.needsUpdate = true;
    if (this.gravel.instanceColor) this.gravel.instanceColor.needsUpdate = true;
    this.gravel.computeBoundingSphere();
  }

  update(x: number, z: number, yaw = 0): void {
    this.roverPose.set(x, z, Math.cos(yaw), Math.sin(yaw));
    this.scatterGravel(x, z);
    const centerX = chunkCoordinate(x);
    const centerZ = chunkCoordinate(z);
    if (centerX === this.centerX && centerZ === this.centerZ) return;

    this.centerX = centerX;
    this.centerZ = centerZ;
    const needed = new Map<string, [number, number]>();
    for (let dz = -this.radius; dz <= this.radius; dz++) {
      for (let dx = -this.radius; dx <= this.radius; dx++) {
        const chunkX = centerX + dx;
        const chunkZ = centerZ + dz;
        needed.set(`${chunkX},${chunkZ}`, [chunkX, chunkZ]);
      }
    }

    for (const [key, chunk] of this.active) {
      if (needed.delete(key)) continue;
      this.active.delete(key);
      this.available.push(chunk);
    }
    for (const [key, [chunkX, chunkZ]] of needed) {
      const chunk = this.available.pop()!;
      chunk.moveTo(chunkX, chunkZ, this.seed);
      this.active.set(key, chunk);
    }
  }

  dispose(): void {
    for (const shape of this.shapes) shape.dispose();
    this.terrainMaterial.map?.dispose();
    this.terrainMaterial.dispose();
  }
}
