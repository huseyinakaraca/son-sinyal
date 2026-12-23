import {
  BufferAttribute, BufferGeometry, Color, DodecahedronGeometry, DynamicDrawUsage,
  Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D,
} from 'three';
import {
  CHUNK_SEGMENTS, CHUNK_SIZE, GRID_STEP, chunkCoordinate, coordinateRandom,
  groundHeight, terrainVertex, trailCenter,
} from '../world/terrain';

const ROW = CHUNK_SEGMENTS + 1;
const ROCKS_PER_CHUNK = 22;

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
  private readonly rocks: InstancedMesh<DodecahedronGeometry, MeshStandardMaterial>;
  private readonly proxy = new Object3D();
  private readonly color = new Color();
  private readonly positions = new BufferAttribute(new Float32Array(ROW ** 2 * 3), 3);
  private readonly colors = new BufferAttribute(new Float32Array(ROW ** 2 * 3), 3);

  constructor(
    index: BufferAttribute,
    terrainMaterial: MeshStandardMaterial,
    rockGeometry: DodecahedronGeometry,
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

    this.rocks = new InstancedMesh(rockGeometry, rockMaterial, ROCKS_PER_CHUNK);
    this.rocks.instanceMatrix.setUsage(DynamicDrawUsage);
    this.group.add(this.surface, this.rocks);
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
        const trail = Math.max(0, 1 - distance / 7);
        const grain = coordinateRandom(worldX, worldZ, seed + 12);
        const band = Math.sin(height * 1.4 + worldZ * 0.045) * 0.019;
        const ripple = Math.sin(worldZ * 0.31 + worldX * 0.15 + height) * 0.012;
        this.color.setHSL(0.067 + trail * 0.028 + band, 0.49 - trail * 0.12, 0.44 + grain * 0.052 + band + ripple + trail * 0.082);
        const vertex = z * ROW + x;
        this.positions.setXYZ(vertex, x * GRID_STEP, height, z * GRID_STEP);
        this.colors.setXYZ(vertex, this.color.r, this.color.g, this.color.b);
      }
    }
    this.positions.needsUpdate = true;
    this.colors.needsUpdate = true;
    this.surface.geometry.computeVertexNormals();
    this.surface.geometry.computeBoundingSphere();

    let count = 0;
    for (let rock = 0; rock < ROCKS_PER_CHUNK; rock++) {
      const rockSeed = seed + rock * 101;
      const x = coordinateRandom(chunkX, chunkZ, rockSeed) * CHUNK_SIZE;
      const z = coordinateRandom(chunkX, chunkZ, rockSeed + 1) * CHUNK_SIZE;
      const worldX = originX + x;
      const worldZ = originZ + z;
      if (Math.abs(worldX - trailCenter(worldZ)) < 6) continue;

      const size = 0.26 + coordinateRandom(chunkX, chunkZ, rockSeed + 2) ** 3 * 1.9;
      this.proxy.position.set(x, groundHeight(worldX, worldZ, seed) + size * 0.14, z);
      this.proxy.scale.set(size * 1.35, size * 0.52, size);
      this.proxy.rotation.set(0.15, rock * 2.39996, -0.2);
      this.proxy.updateMatrix();
      this.rocks.setMatrixAt(count, this.proxy.matrix);
      this.color.setHSL(0.052, 0.26, 0.29 + (rock % 6) * 0.015);
      this.rocks.setColorAt(count, this.color);
      count++;
    }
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

  constructor(scene: Group, private readonly seed: number, private readonly radius: number) {
    const index = terrainIndices();
    const terrainMaterial = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    const rockGeometry = new DodecahedronGeometry(1, 0);
    const rockMaterial = new MeshStandardMaterial({ flatShading: true, roughness: 1 });
    const capacity = (radius * 2 + 1) ** 2;
    for (let indexInPool = 0; indexInPool < capacity; indexInPool++) {
      const chunk = new Chunk(index, terrainMaterial, rockGeometry, rockMaterial);
      chunk.group.visible = false;
      scene.add(chunk.group);
      this.available.push(chunk);
    }
  }

  update(x: number, z: number): void {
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
