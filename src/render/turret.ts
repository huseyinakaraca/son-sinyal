import { Group, MathUtils, Vector3, type Mesh } from 'three';
import { Parts, paint as p } from './parts';

// Elevation limits keep the cradle clear of the yaw housing and the roof radar while it sweeps.
export const TURRET_PITCH = { min: -0.1, max: 0.6 } as const;
const PIVOT = 0.65;
const BARREL_X = 0.095;

function buildBase(): Mesh {
  const base = new Parts();
  base.tube(p.joint, [0, 0.007, 0], [0, 0.05, 0], 0.27, 0.25, 12);
  base.tube(p.orange, [0, 0.05, 0], [0, 0.075, 0], 0.25, 0.24, 12);
  base.tube(p.steel, [0, 0.075, 0], [0, 0.1, 0], 0.21, 0.2, 12);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const x = Math.cos(a) * 0.232;
    const z = Math.sin(a) * 0.232;
    base.tube(p.edge, [x, 0.07, z], [x, 0.088, z], 0.017, 0.017, 6);
  }
  const mesh = base.mesh();
  mesh.name = 'turret-base';
  return mesh;
}

// Rotating housing and the two fork cheeks that carry the elevation axis.
function buildHousing(): { hull: Mesh; lights: Mesh } {
  const hull = new Parts();
  const lights = new Parts();
  hull.armor(0, [p.graphite, p.shell, p.white], [
    [0.1, 0.22, -0.24, 0.24, 0.08],
    [0.2, 0.26, -0.28, 0.28, 0.1],
    [0.3, 0.24, -0.26, 0.26, 0.1],
    [0.38, 0.18, -0.2, 0.2, 0.07],
  ]);
  hull.box(p.orange, [0, 0.2, -0.285], [0.16, 0.1, 0.02]);
  lights.box(p.cyan, [0, 0.26, -0.27], [0.16, 0.02, 0.012]);
  for (const s of [-1, 1]) {
    hull.box(p.orange, [s * 0.262, 0.2, 0], [0.014, 0.1, 0.3]);
    hull.box(p.graphite, [s * 0.2, 0.33, 0], [0.1, 0.12, 0.34]);
    hull.box(p.shell, [s * 0.22, PIVOT - 0.05, 0], [0.06, 0.4, 0.3]);
    hull.box(p.orange, [s * 0.22, PIVOT + 0.155, 0], [0.07, 0.012, 0.2]);
    hull.tube(p.joint, [s * 0.25, PIVOT, 0], [s * 0.275, PIVOT, 0], 0.07, 0.07, 10);
    hull.tube(p.orange, [s * 0.275, PIVOT, 0], [s * 0.285, PIVOT, 0], 0.04, 0.04, 8);
  }
  const body = hull.mesh();
  body.name = 'turret-housing';
  return { hull: body, lights: lights.mesh(false) };
}

function buildCradle(): { parts: Mesh[]; barrels: Mesh[]; lights: Mesh } {
  const hull = new Parts();
  const lights = new Parts();
  hull.armor(0, [p.graphite, p.shell, p.white], [
    [-0.08, 0.15, -0.22, 0.2, 0.05],
    [0, 0.16, -0.28, 0.2, 0.06],
    [0.1, 0.15, -0.25, 0.18, 0.06],
    [0.16, 0.08, -0.18, 0.15, 0.04],
  ]);
  hull.tube(p.steel, [-0.24, 0, 0], [0.24, 0, 0], 0.035, 0.035, 8);
  for (const s of [-1, 1]) hull.box(p.orange, [s * 0.162, 0.03, -0.02], [0.012, 0.05, 0.34]);
  // Targeting head: a short mast, a dark visor and a turquoise lens.
  hull.tube(p.graphite, [0, 0.14, -0.08], [0, 0.2, -0.08], 0.03, 0.03, 6);
  hull.box(p.black, [0, 0.235, -0.1], [0.12, 0.07, 0.13]);
  hull.box(p.orange, [0, 0.275, -0.1], [0.09, 0.012, 0.1]);
  lights.tube(p.cyan, [0, 0.235, -0.165], [0, 0.235, -0.183], 0.034, 0.034, 8);
  const cradle = hull.mesh();
  cradle.name = 'turret-cradle';

  const barrels = [-1, 1].map(s => {
    const x = s * BARREL_X;
    const barrel = new Parts();
    barrel.tube(p.steel, [x, 0, -0.25], [x, 0, -0.3], 0.05, 0.05, 8);
    barrel.tube(p.orange, [x, 0, -0.3], [x, 0, -0.33], 0.055, 0.055, 8);
    barrel.tube(p.steel, [x, 0, -0.33], [x, 0, -0.38], 0.048, 0.045, 8);
    barrel.tube(p.black, [x, 0, -0.35], [x, 0, -0.48], 0.028, 0.025, 8);
    barrel.tube(p.alloy, [x, 0, -0.4], [x, 0, -0.5], 0.04, 0.04, 8);
    barrel.tube(p.black, [x, 0, -0.498], [x, 0, -0.503], 0.021, 0.021, 8);
    const mesh = barrel.mesh();
    mesh.name = 'turret-barrel';
    return mesh;
  });
  return { parts: [cradle, ...barrels], barrels, lights: lights.mesh(false) };
}

// A compact roof turret for the rover's defense-mount.
export class TurretModel {
  readonly group = new Group();
  // The yaw group turns on the fixed base; the pitch group is its child and tilts the twin barrels.
  readonly yaw = new Group();
  readonly pitch = new Group();
  readonly barrels: Mesh[];
  private readonly muzzleOffset = new Vector3(0, 0, -0.52);

  constructor() {
    const housing = buildHousing();
    const cradle = buildCradle();
    this.barrels = cradle.barrels;
    this.group.name = 'turret';
    this.yaw.name = 'turret-yaw';
    this.pitch.name = 'turret-pitch';
    this.pitch.position.y = PIVOT;
    this.pitch.add(...cradle.parts, cradle.lights);
    this.yaw.add(housing.hull, housing.lights, this.pitch);
    this.group.add(buildBase(), this.yaw);
  }

  aim(yaw: number, pitch: number): void {
    this.yaw.rotation.y = yaw;
    this.pitch.rotation.x = MathUtils.clamp(pitch, TURRET_PITCH.min, TURRET_PITCH.max);
  }

  sync(yaw: number, pitch: number, recoil: readonly [number, number]): void {
    this.aim(yaw, pitch);
    this.barrels[0].position.z = recoil[0] * 0.11;
    this.barrels[1].position.z = recoil[1] * 0.11;
  }

  muzzleWorldPosition(barrel: 0 | 1, out: Vector3): Vector3 {
    this.muzzleOffset.set((barrel === 0 ? -1 : 1) * BARREL_X, 0, -0.52);
    return out.copy(this.muzzleOffset).applyMatrix4(this.barrels[barrel].matrixWorld);
  }
}
