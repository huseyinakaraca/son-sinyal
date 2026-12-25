import { Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, type Mesh } from 'three';
import { RESOURCE_NAMES, type Resource } from '../game/supplies';
import { groundHeight } from '../world/terrain';
import { Parts, paint } from './parts';

function buildMetalModel(): Mesh {
  // Industrial salvage cluster: base chassis plate, toothed gear wheel, motor cylinder, orange bracket.
  const m = new Parts();
  m.box(paint.graphite, [0, 0.08, 0], [0.92, 0.14, 0.68], [0.05, 0.14, -0.04]);
  m.box(paint.steel, [-0.14, 0.22, -0.06], [0.62, 0.18, 0.42], [0.08, -0.22, 0.1]);
  m.box(paint.orange, [0.28, 0.18, 0.18], [0.34, 0.12, 0.18], [0, 0.35, -0.15]);
  // Toothed gear wheel leaning against the plate.
  m.tube(paint.alloy, [0.06, 0.42, 0.14], [0.06, 0.42, -0.02], 0.31, 0.31, 8);
  m.tube(paint.black, [0.06, 0.42, 0.16], [0.06, 0.42, -0.04], 0.12, 0.12, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const tx = 0.06 + Math.cos(a) * 0.32;
    const ty = 0.42 + Math.sin(a) * 0.32;
    m.box(paint.alloy, [tx, ty, 0.06], [0.11, 0.11, 0.15], [0, 0, a]);
  }
  // Small cylindrical electric motor casing on the left.
  m.tube(paint.shell, [-0.36, 0.32, 0.12], [-0.16, 0.32, 0.26], 0.14, 0.13, 8);
  m.tube(paint.graphite, [-0.41, 0.32, 0.09], [-0.34, 0.32, 0.13], 0.08, 0.08, 6);
  return m.mesh();
}

function buildCrystalModel(): Mesh {
  // Multi-faceted 5-spire energy crystal cluster anchored in dark mineral rock.
  const c = new Parts();
  c.tube(paint.graphite, [0, -0.04, 0], [0, 0.18, 0], 0.48, 0.4, 7);
  // Central tall glowing spire.
  c.tube(0x136a6e, [0, 0.14, 0], [0.04, 0.62, -0.03], 0.26, 0.23, 6);
  c.tube(0x88fff4, [0.04, 0.6, -0.03], [0.08, 1.18, -0.07], 0.23, 0.03, 6);
  // Four angled satellite crystals of different heights and shades.
  c.tube(0x28d6cb, [0.24, 0.1, 0.1], [0.46, 0.72, 0.24], 0.17, 0.025, 5);
  c.tube(0x52f2ea, [-0.22, 0.1, 0.14], [-0.42, 0.64, 0.3], 0.15, 0.02, 5);
  c.tube(0x1aa4a1, [-0.18, 0.1, -0.22], [-0.34, 0.56, -0.4], 0.14, 0.02, 5);
  c.tube(0x6cffe9, [0.16, 0.12, -0.2], [0.3, 0.48, -0.34], 0.11, 0.02, 5);
  return c.mesh();
}

function buildElectronicsModel(): Mesh {
  // Detailed circuit board module: green/dark PCB, gold pins, graphite IC chip, capacitors & cyan LED.
  const e = new Parts();
  e.box(0x183c34, [0, 0.1, 0], [0.86, 0.07, 0.66], [0.22, 0.18, -0.14]);
  e.box(0x21574b, [0, 0.14, 0], [0.76, 0.03, 0.56], [0.22, 0.18, -0.14]);
  // Gold edge connector pins along the front edge.
  for (let i = -3; i <= 3; i++) {
    e.box(paint.brass, [i * 0.1, 0.11, 0.34], [0.05, 0.035, 0.12], [0.22, 0.18, -0.14]);
  }
  // Central dark IC microchip + side metal leads.
  e.box(paint.black, [-0.04, 0.2, -0.02], [0.34, 0.09, 0.28], [0.22, 0.18, -0.14]);
  e.box(paint.alloy, [-0.04, 0.25, -0.02], [0.14, 0.02, 0.1], [0.22, 0.18, -0.14]);
  // Twin vertical electrolytic capacitors.
  e.tube(0xa561cb, [0.26, 0.16, -0.12], [0.26, 0.42, -0.16], 0.085, 0.085, 7);
  e.tube(paint.alloy, [0.26, 0.41, -0.16], [0.26, 0.44, -0.16], 0.07, 0.07, 7);
  e.tube(0xdbb4ff, [-0.3, 0.15, -0.14], [-0.3, 0.36, -0.18], 0.07, 0.07, 7);
  // Glowing diagnostic status LED + orange heatsink fin.
  e.box(paint.cyan, [0.24, 0.21, 0.15], [0.11, 0.08, 0.11], [0.22, 0.18, -0.14]);
  e.box(paint.orange, [-0.28, 0.2, 0.12], [0.16, 0.11, 0.18], [0.22, 0.18, -0.14]);
  return e.mesh();
}

export function buildResourceModels(): Mesh[] {
  return [buildMetalModel(), buildCrystalModel(), buildElectronicsModel()];
}

export class ResourceModels {
  readonly group = new Group();
  private readonly meshes: InstancedMesh[];
  private readonly solidMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.28, flatShading: true });
  private readonly crystalMaterial = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private readonly matrix = new Matrix4();
  private sites: readonly Resource[] | undefined;
  private collectedCount = -1;
  private crystalBase = 0.88;

  constructor(private readonly seed: number) {
    this.meshes = buildResourceModels().map(({ geometry }, kind) => {
      const mat = kind === 1 ? this.crystalMaterial : this.solidMaterial;
      const mesh = new InstancedMesh(geometry, mat, 27);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    });
  }

  setNight(nightFactor: number): void {
    this.crystalBase = 0.88 + nightFactor * 0.78;
    this.crystalMaterial.color.setScalar(this.crystalBase);
    this.solidMaterial.emissive.setHex(0x1f282a);
    this.solidMaterial.emissiveIntensity = nightFactor * 0.55;
  }

  update(sites: readonly Resource[], collected: ReadonlySet<number>, time = 0): void {
    const dirty = this.sites !== sites || this.collectedCount !== collected.size;
    if (!dirty && time > 0) {
      const pulse = 0.92 + Math.sin(time * 2.6) * 0.12;
      this.crystalMaterial.color.setScalar(this.crystalBase * pulse);
      return;
    }
    this.sites = sites;
    this.collectedCount = collected.size;
    for (const mesh of this.meshes) mesh.count = 0;
    for (const site of sites) {
      if (collected.has(site.id)) continue;
      const mesh = this.meshes[site.kind];
      if (mesh.count >= mesh.instanceMatrix.count) continue;
      this.matrix.makeRotationY((site.id % 31) * 0.41);
      this.matrix.setPosition(site.x, groundHeight(site.x, site.z, this.seed), site.z);
      mesh.setMatrixAt(mesh.count++, this.matrix);
    }
    for (let kind = 0; kind < RESOURCE_NAMES.length; kind++) {
      const mesh = this.meshes[kind];
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
}
