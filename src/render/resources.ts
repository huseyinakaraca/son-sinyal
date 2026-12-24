import { Group, InstancedMesh, Matrix4, MeshBasicMaterial, type Mesh } from 'three';
import { RESOURCE_NAMES, type Resource } from '../game/supplies';
import { groundHeight } from '../world/terrain';
import { Parts, paint } from './parts';

function resourceModels(): Mesh[] {
  const metal = new Parts();
  metal.armor(0, [paint.graphite, paint.alloy, paint.shell], [
    [0, 0.56, -0.41, 0.41, 0.16], [0.24, 0.57, -0.43, 0.43, 0.16], [0.46, 0.43, -0.31, 0.31, 0.12],
  ]);
  metal.box(paint.orange, [0, 0.47, 0], [0.78, 0.045, 0.19]);

  const crystal = new Parts();
  crystal.tube(0x146867, [0, 0, 0], [0, 0.5, 0], 0.35, 0.32, 5);
  crystal.tube(0x83fff2, [0, 0.47, 0], [0.09, 1.02, -0.09], 0.32, 0.035, 5);
  crystal.tube(0x33cfbf, [0.29, 0.025, 0.08], [0.49, 0.62, 0.14], 0.19, 0.025, 5);

  const electronics = new Parts();
  electronics.armor(0, [paint.black, 0xa561cb, 0xdbb4ff], [
    [0, 0.41, -0.39, 0.39, 0.12], [0.33, 0.47, -0.42, 0.42, 0.12], [0.47, 0.35, -0.32, 0.32, 0.08],
  ]);
  for (const x of [-0.24, 0, 0.24]) electronics.box(paint.brass, [x, 0.49, 0], [0.12, 0.06, 0.37]);
  return [metal.mesh(), crystal.mesh(), electronics.mesh()];
}

export class ResourceModels {
  readonly group = new Group();
  private readonly meshes: InstancedMesh[];
  private readonly glowMaterial = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private readonly matrix = new Matrix4();
  private sites: readonly Resource[] | undefined;
  private collectedCount = -1;

  constructor(private readonly seed: number) {
    this.meshes = resourceModels().map(({ geometry }) => {
      const mesh = new InstancedMesh(geometry, this.glowMaterial, 9);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    });
  }

  setNight(nightFactor: number): void {
    this.glowMaterial.color.setScalar(0.92 + nightFactor * 0.65);
  }

  update(sites: readonly Resource[], collected: ReadonlySet<number>): void {
    if (this.sites === sites && this.collectedCount === collected.size) return;
    this.sites = sites;
    this.collectedCount = collected.size;
    for (const mesh of this.meshes) mesh.count = 0;
    for (const site of sites) {
      if (collected.has(site.id)) continue;
      const mesh = this.meshes[site.kind];
      this.matrix.makeRotationY(site.id % 31);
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
