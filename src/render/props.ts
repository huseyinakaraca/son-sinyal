import { Color, DynamicDrawUsage, Group, InstancedMesh, Object3D } from 'three';
import { CHUNK_SIZE, chunkCoordinate, coordinateRandom, groundHeight, trailCenter } from '../world/terrain';
import { RELAYS, rocksInChunk } from '../world/obstacles';
import { biomeAt } from '../world/biomes';
import { isNearStructure } from '../world/structures';
import { Parts, paint as p } from './parts';

const PROP_RADIUS = 1;
const SIGNS_PER_CHUNK = 2;
const CRATES_PER_CHUNK = 2;
const DEBRIS_PER_CHUNK = 3;

function buildSignGeometry() {
  const parts = new Parts();
  parts.tube(p.graphite, [0, -0.3, 0], [0, 1.45, 0], 0.055, 0.045, 6);
  parts.box(p.orange, [0, 1.18, 0.04], [0.56, 0.38, 0.08]);
  parts.box(p.shell, [0, 1.18, 0.085], [0.42, 0.2, 0.03]);
  return parts.geometry();
}

function buildCrateGeometry() {
  const parts = new Parts();
  parts.box(p.steel, [0, 0.22, 0], [0.85, 0.56, 0.62]);
  parts.box(p.orange, [0, 0.51, 0], [0.88, 0.08, 0.65]);
  parts.box(p.joint, [-0.28, 0.22, 0.32], [0.12, 0.42, 0.04]);
  parts.box(p.joint, [0.28, 0.22, 0.32], [0.12, 0.42, 0.04]);
  return parts.geometry();
}

function buildDebrisGeometry() {
  const parts = new Parts();
  parts.box(p.graphite, [0, 0.06, 0], [1.45, 0.14, 0.85], [0.12, 0.2, 0.08]);
  parts.box(p.oxide, [0.35, 0.14, -0.1], [0.52, 0.1, 0.42], [0.18, -0.3, 0.12]);
  return parts.geometry();
}

export class RoadsideProps {
  readonly group = new Group();
  private readonly signs: InstancedMesh;
  private readonly crates: InstancedMesh;
  private readonly debris: InstancedMesh;
  private readonly proxy = new Object3D();
  private readonly tint = new Color();
  private chunkX = Infinity;
  private chunkZ = Infinity;

  constructor(private readonly seed: number) {
    const chunks = (PROP_RADIUS * 2 + 1) ** 2;
    const mat = new Parts().mesh().material;
    this.signs = new InstancedMesh(buildSignGeometry(), mat, chunks * SIGNS_PER_CHUNK);
    this.crates = new InstancedMesh(buildCrateGeometry(), mat, chunks * CRATES_PER_CHUNK);
    this.debris = new InstancedMesh(buildDebrisGeometry(), mat, chunks * DEBRIS_PER_CHUNK);
    for (const mesh of [this.signs, this.crates, this.debris]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
    }
  }

  private isClear(x: number, z: number, rocks: ReturnType<typeof rocksInChunk>): boolean {
    if (isNearStructure(x, z, this.seed, 1.5)) return false;
    if (RELAYS.some(r => Math.abs(x - r.x) < r.halfWidth + 2 && Math.abs(z - r.z) < r.halfDepth + 2)) return false;
    if (rocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + 1.2)) return false;
    return true;
  }

  update(x: number, z: number): void {
    const cx = chunkCoordinate(x);
    const cz = chunkCoordinate(z);
    if (cx === this.chunkX && cz === this.chunkZ) return;
    this.chunkX = cx;
    this.chunkZ = cz;

    let signCount = 0;
    let crateCount = 0;
    let debrisCount = 0;

    for (let dz = -PROP_RADIUS; dz <= PROP_RADIUS; dz++) {
      for (let dx = -PROP_RADIUS; dx <= PROP_RADIUS; dx++) {
        const chunkX = cx + dx;
        const chunkZ = cz + dz;
        const rocks = rocksInChunk(chunkX, chunkZ, this.seed);

        // Roadside trail markers (placed along edge of trail, outside drivable center).
        for (let i = 0; i < SIGNS_PER_CHUNK; i++) {
          const rz = (chunkZ + (i + 0.35 + coordinateRandom(chunkX, chunkZ, this.seed + 1301 + i) * 0.3) / SIGNS_PER_CHUNK) * CHUNK_SIZE;
          const side = coordinateRandom(chunkX, chunkZ, this.seed + 1311 + i) < 0.5 ? -1 : 1;
          const rx = trailCenter(rz) + side * (7.2 + coordinateRandom(chunkX, chunkZ, this.seed + 1321 + i) * 2.2);
          if (Math.floor(rx / CHUNK_SIZE) !== chunkX || !this.isClear(rx, rz, rocks)) continue;
          this.proxy.position.set(rx, groundHeight(rx, rz, this.seed), rz);
          this.proxy.rotation.set(0, side * 0.3, (coordinateRandom(chunkX, chunkZ, this.seed + 1331 + i) - 0.5) * 0.14);
          this.proxy.scale.setScalar(1);
          this.proxy.updateMatrix();
          this.signs.setMatrixAt(signCount++, this.proxy.matrix);
        }

        // Abandoned equipment crates / biome pillars (crystals, basalt columns, ice shards).
        for (let i = 0; i < CRATES_PER_CHUNK; i++) {
          const px = (chunkX + coordinateRandom(chunkX, chunkZ, this.seed + 1401 + i * 7)) * CHUNK_SIZE;
          const pz = (chunkZ + coordinateRandom(chunkX, chunkZ, this.seed + 1402 + i * 7)) * CHUNK_SIZE;
          if (Math.abs(px - trailCenter(pz)) < 6.8 || !this.isClear(px, pz, rocks)) continue;
          const b = biomeAt(px, pz, this.seed);
          const s = 0.9 + coordinateRandom(chunkX, chunkZ, this.seed + 1404 + i * 7) * 0.35;
          this.proxy.position.set(px, groundHeight(px, pz, this.seed), pz);
          this.proxy.rotation.set(0, coordinateRandom(chunkX, chunkZ, this.seed + 1403 + i * 7) * Math.PI * 2, 0);
          if (b === 'kristal') {
            this.proxy.scale.set(s * 0.9, s * 3.8, s * 0.9);
            this.tint.setHex(i % 2 === 0 ? 0x9b66ff : 0x62f2e8);
          } else if (b === 'kara') {
            this.proxy.scale.set(s * 1.4, s * 4.6, s * 1.4);
            this.tint.setHex(0x2d2424);
          } else if (b === 'kuzey') {
            this.proxy.scale.set(s * 1.15, s * 3.1, s * 1.15);
            this.tint.setHex(0xbde7ff);
          } else {
            this.proxy.scale.setScalar(s);
            this.tint.setHex(0xffffff);
          }
          this.proxy.updateMatrix();
          this.crates.setColorAt(crateCount, this.tint);
          this.crates.setMatrixAt(crateCount++, this.proxy.matrix);
        }

        // Scattered small hull debris plates.
        for (let i = 0; i < DEBRIS_PER_CHUNK; i++) {
          const px = (chunkX + coordinateRandom(chunkX, chunkZ, this.seed + 1501 + i * 9)) * CHUNK_SIZE;
          const pz = (chunkZ + coordinateRandom(chunkX, chunkZ, this.seed + 1502 + i * 9)) * CHUNK_SIZE;
          if (Math.abs(px - trailCenter(pz)) < 6.5 || !this.isClear(px, pz, rocks)) continue;
          this.proxy.position.set(px, groundHeight(px, pz, this.seed), pz);
          this.proxy.rotation.set(0, coordinateRandom(chunkX, chunkZ, this.seed + 1503 + i * 9) * Math.PI * 2, 0);
          this.proxy.scale.setScalar(0.8 + coordinateRandom(chunkX, chunkZ, this.seed + 1504 + i * 9) * 0.65);
          this.proxy.updateMatrix();
          this.debris.setMatrixAt(debrisCount++, this.proxy.matrix);
        }
      }
    }

    this.signs.count = signCount;
    this.crates.count = crateCount;
    this.debris.count = debrisCount;
    for (const mesh of [this.signs, this.crates, this.debris]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
}
