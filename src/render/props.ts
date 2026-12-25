import {
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
} from 'three';
import { CHUNK_SIZE, chunkCoordinate, coordinateRandom, groundHeight, trailCenter } from '../world/terrain';
import { BIOME_PROPS_PER_CHUNK, RELAYS, biomeOutcropsInChunk, rocksInChunk } from '../world/obstacles';
import { cratesForSeed } from '../world/crates';
import { isNearStructure, structuresForSeed } from '../world/structures';
import { isNearLandmark } from '../world/landmarks';
import { Parts, paint as p } from './parts';

const PROP_RADIUS = 1;
const SIGNS_PER_CHUNK = 1;
const DEBRIS_PER_CHUNK = 2;

function createSignTexture(title: string, sub: string, bg: string, fg: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 192, 96);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, 182, 86);
  ctx.fillStyle = fg;
  ctx.font = 'bold 28px Bahnschrift, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 96, 36);
  ctx.fillStyle = '#fcf4e5';
  ctx.font = '600 20px ui-monospace, Consolas, monospace';
  ctx.fillText(sub, 96, 68);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildSignPostGeometry() {
  const parts = new Parts();
  parts.tube(p.graphite, [0, -0.35, 0], [0, 1.55, 0], 0.055, 0.045, 6);
  parts.box(p.steel, [0, 1.24, -0.02], [0.92, 0.48, 0.06]);
  parts.box(p.orange, [0, 1.52, -0.02], [0.96, 0.06, 0.08]);
  return parts.geometry();
}

function buildWreckageGeometry() {
  // Low-poly abandoned hull rib, broken solar frame, and snapped conduit grounded firmly.
  const parts = new Parts();
  parts.box(p.graphite, [0, -0.08, 0], [1.32, 0.36, 0.56], [0.06, 0.25, 0.08]);
  parts.box(p.oxide, [-0.15, 0.22, 0.06], [0.78, 0.12, 0.38], [0.22, -0.3, -0.24]);
  parts.box(0x213c5e, [0.32, 0.26, -0.14], [0.46, 0.06, 0.36], [-0.28, 0.42, 0.32]);
  parts.tube(p.steel, [-0.58, 0.08, -0.18], [0.6, 0.42, 0.14], 0.07, 0.055, 6);
  parts.tube(p.orange, [0.35, 0.04, 0.2], [0.58, 0.46, -0.14], 0.045, 0.035, 5);
  parts.box(p.alloy, [0.44, 0.14, -0.18], [0.26, 0.24, 0.22], [0.1, 0.4, 0.2]);
  parts.box(p.joint, [-0.46, 0.16, 0.18], [0.22, 0.28, 0.18], [0.12, -0.3, 0.15]);
  return parts.geometry();
}

function buildCrateGeometry() {
  const parts = new Parts();
  parts.box(p.steel, [0, 0.28, 0], [0.95, 0.56, 0.72]);
  parts.box(p.graphite, [0, 0.58, 0], [0.98, 0.08, 0.75]);
  parts.box(p.orange, [-0.3, 0.28, 0.37], [0.12, 0.42, 0.04]);
  parts.box(p.orange, [0.3, 0.28, 0.37], [0.12, 0.42, 0.04]);
  parts.box(p.orange, [0, 0.62, 0], [0.32, 0.04, 0.76]);
  return parts.geometry();
}

function buildCrystalClusterGeometry() {
  const parts = new Parts();
  parts.tube(0x272836, [0, -0.45, 0], [0, 0.32, 0], 0.78, 0.62, 7);
  parts.tube(0x8368e0, [0, 0.14, 0], [0.14, 2.45, -0.12], 0.38, 0.06, 6);
  parts.tube(0x52f2e8, [0.34, 0.1, 0.18], [0.78, 1.65, 0.42], 0.26, 0.04, 5);
  parts.tube(0xb17bff, [-0.32, 0.1, -0.18], [-0.68, 1.5, -0.36], 0.24, 0.04, 5);
  parts.tube(0x6adfff, [-0.18, 0.08, 0.34], [-0.36, 1.15, 0.62], 0.18, 0.03, 5);
  return parts.geometry();
}

function buildBasaltClusterGeometry() {
  const parts = new Parts();
  parts.tube(0x221b1b, [0, -0.48, 0], [0, 2.8, 0], 0.48, 0.42, 6);
  parts.tube(0x3a2e2e, [0.58, -0.48, 0.22], [0.58, 1.95, 0.22], 0.38, 0.34, 6);
  parts.tube(0x261f20, [-0.54, -0.48, -0.28], [-0.54, 1.55, -0.28], 0.36, 0.3, 6);
  parts.tube(0x322827, [0.12, -0.48, -0.52], [0.12, 1.32, -0.52], 0.34, 0.28, 6);
  parts.tube(0x2c2322, [-0.18, -0.48, 0.52], [-0.18, 1.05, 0.52], 0.32, 0.26, 6);
  return parts.geometry();
}

function buildIceShardGeometry() {
  const parts = new Parts();
  parts.tube(0xcde4f2, [0, -0.45, 0], [0, 0.24, 0], 0.86, 0.66, 7);
  parts.tube(0x8bb6d0, [0, -0.25, 0], [0.3, 2.25, -0.16], 0.55, 0.08, 5);
  parts.tube(0xbce6ff, [-0.45, -0.25, 0.22], [-0.68, 1.5, 0.46], 0.36, 0.05, 5);
  parts.tube(0xd8f3ff, [0.42, -0.22, 0.26], [0.58, 1.18, 0.4], 0.26, 0.04, 5);
  return parts.geometry();
}

interface SignEntry {
  group: Group;
  labelMat: MeshBasicMaterial;
}

export class RoadsideProps {
  readonly group = new Group();
  private readonly signPosts: InstancedMesh;
  private readonly wreckage: InstancedMesh;
  private readonly crystals: InstancedMesh;
  private readonly basalts: InstancedMesh;
  private readonly ices: InstancedMesh;
  private readonly crateMesh: InstancedMesh;
  private readonly crateLedMesh: InstancedMesh;
  private readonly crateLedMat: MeshBasicMaterial;
  private readonly signTextures: CanvasTexture[];
  private readonly signPanels: SignEntry[] = [];
  private readonly panelGeo = new PlaneGeometry(0.84, 0.42);
  private readonly proxy = new Object3D();
  private readonly tint = new Color();
  private chunkX = Infinity;
  private chunkZ = Infinity;
  private cratesInitialized = false;
  private openedCount = -1;

  constructor(private readonly seed: number) {
    const chunks = (PROP_RADIUS * 2 + 1) ** 2;
    const mat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.72, metalness: 0.13 });
    this.signPosts = new InstancedMesh(buildSignPostGeometry(), mat, chunks * SIGNS_PER_CHUNK);
    this.wreckage = new InstancedMesh(buildWreckageGeometry(), mat, chunks * DEBRIS_PER_CHUNK);
    this.crystals = new InstancedMesh(buildCrystalClusterGeometry(), mat, chunks * BIOME_PROPS_PER_CHUNK);
    this.basalts = new InstancedMesh(buildBasaltClusterGeometry(), mat, chunks * BIOME_PROPS_PER_CHUNK);
    this.ices = new InstancedMesh(buildIceShardGeometry(), mat, chunks * BIOME_PROPS_PER_CHUNK);

    for (const mesh of [this.signPosts, this.wreckage, this.crystals, this.basalts, this.ices]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
    }

    // Dedicated interactive Supply Crates (always deterministic positions from cratesForSeed).
    const crates = cratesForSeed(seed);
    this.crateMesh = new InstancedMesh(buildCrateGeometry(), mat, Math.max(1, crates.length));
    this.crateMesh.castShadow = true;
    this.crateMesh.receiveShadow = true;
    const ledGeo = new Parts();
    ledGeo.box(0x66ffda, [0, 0.61, 0.37], [0.56, 0.05, 0.03]);
    this.crateLedMat = new MeshBasicMaterial({ color: 0x66ffda, toneMapped: false });
    this.crateLedMesh = new InstancedMesh(ledGeo.geometry(), this.crateLedMat, Math.max(1, crates.length));
    this.group.add(this.crateMesh, this.crateLedMesh);

    this.signTextures = [
      createSignTexture('RÖLE ▲', 'HAT 03', '#1c2b29', '#ffb357'),
      createSignTexture('SERVİS +', 'GÜVENLİ', '#192a28', '#66ffda'),
      createSignTexture('TEHLİKE !', 'DEVREYE', '#2c1816', '#ff6448'),
      createSignTexture('SEKTÖR →', 'KEŞİF', '#1e2830', '#a6d8ff'),
    ];
    for (let i = 0; i < chunks * SIGNS_PER_CHUNK; i++) {
      const labelMat = new MeshBasicMaterial({ map: this.signTextures[0], toneMapped: false });
      const front = new Mesh(this.panelGeo, labelMat);
      front.position.set(0, 1.24, 0.015);
      const back = new Mesh(this.panelGeo, labelMat);
      back.position.set(0, 1.24, -0.055);
      back.rotation.y = Math.PI;
      const grp = new Group();
      grp.add(front, back);
      grp.visible = false;
      this.signPanels.push({ group: grp, labelMat });
      this.group.add(grp);
    }
  }

  setNight(nightFactor: number, time = 0): void {
    const pulse = 0.72 + Math.sin(time * 3.2) * 0.28;
    this.crateLedMat.color.setRGB(0.38 * pulse, 1.0 * pulse, 0.85 * pulse);
    const signBoost = 0.78 + nightFactor * 0.42;
    for (const entry of this.signPanels) {
      if (entry.group.visible) entry.labelMat.color.setScalar(signBoost);
    }
  }

  syncCrates(opened: ReadonlySet<string>): void {
    if (this.cratesInitialized && this.openedCount === opened.size) return;
    this.cratesInitialized = true;
    this.openedCount = opened.size;
    const crates = cratesForSeed(this.seed);
    let ledCount = 0;
    crates.forEach((crate, i) => {
      const isOpen = opened.has(crate.id);
      this.proxy.position.set(crate.x, crate.y, crate.z);
      this.proxy.rotation.set(0, crate.yaw, 0);
      this.proxy.scale.setScalar(1);
      this.proxy.updateMatrix();
      this.crateMesh.setMatrixAt(i, this.proxy.matrix);
      this.tint.setHex(isOpen ? 0x6b7275 : 0xffffff);
      this.crateMesh.setColorAt(i, this.tint);
      if (!isOpen) {
        this.crateLedMesh.setMatrixAt(ledCount++, this.proxy.matrix);
      }
    });
    this.crateMesh.count = crates.length;
    this.crateLedMesh.count = ledCount;
    this.crateMesh.instanceMatrix.needsUpdate = true;
    if (this.crateMesh.instanceColor) this.crateMesh.instanceColor.needsUpdate = true;
    this.crateLedMesh.instanceMatrix.needsUpdate = true;
    this.crateMesh.computeBoundingSphere();
    this.crateLedMesh.computeBoundingSphere();
  }

  private isClear(x: number, z: number, rocks: ReturnType<typeof rocksInChunk>): boolean {
    if (isNearStructure(x, z, this.seed, 1.8)) return false;
    if (isNearLandmark(x, z, this.seed, 2.2)) return false;
    if (RELAYS.some(r => Math.abs(x - r.x) < r.halfWidth + 2 && Math.abs(z - r.z) < r.halfDepth + 2)) return false;
    if (rocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + 1.4)) return false;
    return true;
  }

  update(x: number, z: number): void {
    const cx = chunkCoordinate(x);
    const cz = chunkCoordinate(z);
    if (cx === this.chunkX && cz === this.chunkZ) return;
    this.chunkX = cx;
    this.chunkZ = cz;

    const sites = structuresForSeed(this.seed);
    let signCount = 0;
    let wreckCount = 0;
    let crystalCount = 0;
    let basaltCount = 0;
    let iceCount = 0;
    for (const p of this.signPanels) p.group.visible = false;

    for (let dz = -PROP_RADIUS; dz <= PROP_RADIUS; dz++) {
      for (let dx = -PROP_RADIUS; dx <= PROP_RADIUS; dx++) {
        const chunkX = cx + dx;
        const chunkZ = cz + dz;
        const rocks = rocksInChunk(chunkX, chunkZ, this.seed);

        // Directional roadside sign oriented toward the nearest real relay or landmark.
        for (let i = 0; i < SIGNS_PER_CHUNK; i++) {
          const rz = (chunkZ + 0.3 + coordinateRandom(chunkX, chunkZ, this.seed + 1301 + i) * 0.4) * CHUNK_SIZE;
          const side = coordinateRandom(chunkX, chunkZ, this.seed + 1311 + i) < 0.5 ? -1 : 1;
          const rx = trailCenter(rz) + side * (7.8 + coordinateRandom(chunkX, chunkZ, this.seed + 1321 + i) * 1.8);
          if (Math.floor(rx / CHUNK_SIZE) !== chunkX || !this.isClear(rx, rz, rocks)) continue;
          const ry = groundHeight(rx, rz, this.seed);
          // Choose nearest landmark or relay to orient the sign truthfully.
          let targetX = RELAYS[0].x;
          let targetZ = RELAYS[0].z;
          let bestD = Infinity;
          let texIdx = 0;
          for (const r of RELAYS) {
            const d = Math.hypot(r.x - rx, r.z - rz);
            if (d < bestD) { bestD = d; targetX = r.x; targetZ = r.z; texIdx = 0; }
          }
          for (const s of sites) {
            const d = Math.hypot(s.x - rx, s.z - rz);
            if (d < bestD) {
              bestD = d;
              targetX = s.x;
              targetZ = s.z;
              texIdx = s.kind === 'station' ? 1 : s.kind === 'signalCenter' || s.kind === 'lavaCore' ? 2 : 3;
            }
          }
          const yaw = Math.atan2(rx - targetX, rz - targetZ) + Math.PI;
          const tilt = (coordinateRandom(chunkX, chunkZ, this.seed + 1331 + i) - 0.5) * 0.06;
          this.proxy.position.set(rx, ry, rz);
          this.proxy.rotation.set(0, yaw, tilt);
          this.proxy.scale.setScalar(1);
          this.proxy.updateMatrix();
          this.signPosts.setMatrixAt(signCount, this.proxy.matrix);
          const panel = this.signPanels[signCount];
          if (panel) {
            panel.labelMat.map = this.signTextures[texIdx];
            panel.labelMat.needsUpdate = true;
            panel.group.position.set(rx, ry, rz);
            panel.group.rotation.set(0, yaw, tilt);
            panel.group.visible = true;
          }
          signCount++;
        }

        // Biome-specific natural outcrops driven by the exact same list as solid colliders.
        for (const outcrop of biomeOutcropsInChunk(chunkX, chunkZ, this.seed, rocks)) {
          this.proxy.position.set(outcrop.x, outcrop.y, outcrop.z);
          this.proxy.rotation.set(0, outcrop.yaw, 0);
          this.proxy.scale.setScalar(outcrop.scale);
          this.proxy.updateMatrix();
          if (outcrop.biome === 'kristal') this.crystals.setMatrixAt(crystalCount++, this.proxy.matrix);
          else if (outcrop.biome === 'kara') this.basalts.setMatrixAt(basaltCount++, this.proxy.matrix);
          else if (outcrop.biome === 'kuzey') this.ices.setMatrixAt(iceCount++, this.proxy.matrix);
        }

        // Abandoned structural wreckage (meaningful truss/conduit scrap).
        for (let i = 0; i < DEBRIS_PER_CHUNK; i++) {
          const px = (chunkX + coordinateRandom(chunkX, chunkZ, this.seed + 1501 + i * 9)) * CHUNK_SIZE;
          const pz = (chunkZ + coordinateRandom(chunkX, chunkZ, this.seed + 1502 + i * 9)) * CHUNK_SIZE;
          if (Math.abs(px - trailCenter(pz)) < 7.2 || !this.isClear(px, pz, rocks)) continue;
          this.proxy.position.set(px, groundHeight(px, pz, this.seed), pz);
          this.proxy.rotation.set(0, coordinateRandom(chunkX, chunkZ, this.seed + 1503 + i * 9) * Math.PI * 2, 0);
          this.proxy.scale.setScalar(0.85 + coordinateRandom(chunkX, chunkZ, this.seed + 1504 + i * 9) * 0.55);
          this.proxy.updateMatrix();
          this.wreckage.setMatrixAt(wreckCount++, this.proxy.matrix);
        }
      }
    }

    this.signPosts.count = signCount;
    this.wreckage.count = wreckCount;
    this.crystals.count = crystalCount;
    this.basalts.count = basaltCount;
    this.ices.count = iceCount;
    for (const mesh of [this.signPosts, this.wreckage, this.crystals, this.basalts, this.ices]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }

  dispose(): void {
    for (const tex of this.signTextures) tex.dispose();
    this.panelGeo.dispose();
    this.crateLedMat.dispose();
  }
}
