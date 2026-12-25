import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage,
  Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Vector4,
} from 'three';
import {
  CHUNK_SEGMENTS, CHUNK_SIZE, GRID_STEP, chunkCoordinate, coordinateRandom,
  groundHeight, terrainVertex, trailCenter,
} from '../world/terrain';
import { ROCKS_PER_CHUNK, rocksInChunk } from '../world/obstacles';
import { biomeLavaHazard, biomeWeights } from '../world/biomes';
import { Parts, type Point } from './parts';
import { sandMaterial } from './sand';

const ROW = CHUNK_SEGMENTS + 1;
const GRAVEL_RADIUS = 2;
const GRAVEL_TILE = 9;

function rockShape(variant: number): BufferGeometry {
  const rock = new Parts();
  const sides = variant % 3 + 5;
  const profile = Array.from({ length: sides }, (_, i) => {
    const a = i * Math.PI * 2 / sides;
    const radius = 0.82 + coordinateRandom(i, variant, 638) * 0.18;
    return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, tilt: coordinateRandom(i, variant, 71) };
  });
  function ring(y: number, width: number, shift: number, slope = 0): Point[] {
    return profile.map(({ x, z, tilt }) => [x * width + shift, y + (tilt - 0.5) * 0.27 + x * slope, z * width]);
  }
  const tilt = (variant % 3 - 1) * 0.16;
  rock.loft([0x8d7d7b, 0xc1b0a5, 0xf6debf, 0xffecd8], [
    ring(-1.39, 0.78, 0), ring(-0.19, 1, 0), ring(0.35, 0.75, 0.15, tilt),
    ring(0.79, 0.19 + variant * 0.1, variant < 3 ? 0.38 : -0.08, tilt),
  ]);
  return rock.geometry();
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
        const ripple = Math.sin(worldZ * 0.31 + worldX * 0.15 + height);
        const light = 0.374 + grain * 0.07 + band * 0.029 + ripple * 0.016 + trail * 0.093;
        this.color.setHSL(0.048 + trail * 0.02 + band * 0.008, 0.528 - trail * 0.1, light);
        const bw = biomeWeights(worldX, worldZ, seed);
        if (bw.kristal > 0) {
          this.blendColor.setHSL(0.76 + band * 0.04, 0.42, 0.34 + grain * 0.08 + ripple * 0.02);
          this.color.lerp(this.blendColor, bw.kristal);
        }
        if (bw.kara > 0) {
          const lava = biomeLavaHazard(worldX, worldZ, seed);
          if (lava > 0) this.blendColor.setHex(0xff521b);
          else this.blendColor.setHSL(0.03, 0.12, 0.17 + grain * 0.05 + band * 0.02);
          this.color.lerp(this.blendColor, bw.kara);
        }
        if (bw.kuzey > 0) {
          this.blendColor.setHSL(0.56, 0.25, 0.72 + grain * 0.06 + band * 0.025);
          this.color.lerp(this.blendColor, bw.kuzey);
        }
        const vertex = z * ROW + x;
        this.positions.setXYZ(vertex, x * GRID_STEP, height, z * GRID_STEP);
        this.colors.setXYZ(vertex, this.color.r, this.color.g, this.color.b);
      }
    }
    this.positions.needsUpdate = true;
    const variant = Math.floor(coordinateRandom(chunkX, chunkZ, seed + 171) * this.shapes.length);
    this.rocks.geometry = this.shapes[variant];
    let count = 0;
    for (const { x, y, z, size, slot } of rocksInChunk(chunkX, chunkZ, seed)) {
      const localX = x - originX;
      const localZ = z - originZ;
      const shape = coordinateRandom(chunkX, chunkZ, seed + 87 * slot);
      this.proxy.position.set(localX, y, localZ);
      this.proxy.scale.set(size * 1.35, size * (0.31 + shape * 0.3), size * (0.71 + shape * 0.54));
      this.proxy.rotation.set(0, slot * 2.39996, 0);
      this.proxy.updateMatrix();
      this.rocks.setMatrixAt(count, this.proxy.matrix);
      this.color.setHSL(0.035 + shape * 0.017, 0.165 + shape * 0.21, 0.3 + shape * 0.147);
      const rbw = biomeWeights(x, z, seed);
      if (rbw.kristal > 0) {
        this.blendColor.setHSL(shape > 0.5 ? 0.48 : 0.78, 0.65, 0.45 + shape * 0.14);
        this.color.lerp(this.blendColor, rbw.kristal);
        this.proxy.scale.y *= 1 + rbw.kristal * 1.4;
        this.proxy.updateMatrix();
        this.rocks.setMatrixAt(count, this.proxy.matrix);
      }
      if (rbw.kara > 0) {
        this.blendColor.setHSL(0.02, 0.08, 0.14 + shape * 0.07);
        this.color.lerp(this.blendColor, rbw.kara);
        this.proxy.scale.y *= 1 + rbw.kara * 1.8;
        this.proxy.updateMatrix();
        this.rocks.setMatrixAt(count, this.proxy.matrix);
      }
      if (rbw.kuzey > 0) {
        this.blendColor.setHSL(0.56, 0.28, 0.72 + shape * 0.12);
        this.color.lerp(this.blendColor, rbw.kuzey);
      }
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
  private gravelX = Infinity;
  private gravelZ = Infinity;

  constructor(scene: Group, private readonly seed: number, private readonly radius: number, anisotropy = 1) {
    const index = terrainIndices();
    const terrainMaterial = sandMaterial(seed, this.roverPose, anisotropy);
    const shapes = Array.from({ length: 6 }, (_, i) => rockShape(i));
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
          this.tint.setHSL(0.041, 0.29, 0.32 + coordinateRandom(i, j, sample + 3) * 0.19);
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
}
