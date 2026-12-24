import { AdditiveBlending, CylinderGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { RELAY_BASE, type Relay } from '../world/obstacles';
import { groundHeight } from '../world/terrain';
import { Parts, paint as p, type Point } from './parts';

function foundation(): Group {
  const { halfWidth: w, halfDepth: d } = RELAY_BASE;
  const base = new Parts();
  const lights = new Parts();
  base.armor(0, [p.graphite, p.steel, p.joint, p.shell], [
    [-1.6, w, -d, d, 0.57],
    [0.46, w, -d, d, 0.57],
    [0.72, w - 0.18, -d + 0.17, d - 0.17, 0.55],
    [2.24, w - 0.46, -d + 0.46, d - 0.46, 0.48],
    [2.47, w - 0.63, -d + 0.67, d - 0.67, 0.37],
  ]);
  for (const s of [-1, 1]) {
    base.box(p.steel, [s * 2.98, 1.47, 0], [0.31, 1.635, 2.93]);
    for (let i = -4; i <= 4; i++) {
      base.box(p.black, [s * 3.15, 1.49, i * 0.285], [0.08, 1.24, 0.185], [0.22, 0, 0]);
    }
    base.box(p.edge, [0, 1.45, s * 2.29], [2.79, 1.66, 0.31]);
    base.box(p.graphite, [0, 1.315, s * 2.452], [1.42, 1.74, 0.096]);
    base.box(p.steel, [0, 1.316, s * 2.51], [1.17, 1.535, 0.084]);
    base.box(p.joint, [0, 1.32, s * 2.56], [0.054, 1.53, 0.032]);
    lights.box(p.cyan, [0, 2.25, s * 2.476], [1.21, 0.077, 0.1]);
    for (const end of [-1, 1]) {
      const x = s * 2.19;
      base.tube(p.shell, [x, 0.42, end * 1.89], [s * 1.68, 2.76, end * 1.35], 0.71, 0.46, 6);
      base.tube(p.orange, [s * 1.88, 1.91, end * 1.548], [s * 1.79, 2.27, end * 1.465], 0.617, 0.567, 6);
      base.box(p.orange, [s * 1.015, 1.43, end * 2.475], [0.188, 1.61, 0.11]);
      lights.box(p.brass, [s * 2.52, 0.535, end * 2.607], [0.44, 0.094, 0.054]);
    }
  }
  const group = new Group();
  group.add(base.mesh(), lights.mesh(false));
  return group;
}

function mast(): Group {
  const core = new Parts();
  const lights = new Parts();
  core.tube(p.graphite, [0, 2.39, 0], [0, 3.17, 0], 2.15, 1.47, 12);
  core.tube(p.orange, [0, 3.16, 0], [0, 3.49, 0], 1.47, 1.36, 12);
  core.tube(p.steel, [0, 3.45, 0], [0, 11.54, 0], 0.84, 0.59, 8);
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) {
      core.tube(p.shell, [s * 1.68, 2.46, end * 1.35], [s * 0.69, 10.8, end * 0.59], 0.26, 0.153, 6);
      core.tube(p.orange, [s * 1.28, 5.79, end * 1.052], [s * 1.158, 6.82, end * 0.95], 0.253, 0.237, 6);
      for (let i = 0; i < 3; i++) {
        const h = 3.33 + i * 2.43;
        const x = 1.565 - 0.29 * i;
        const z = 1.257 - 0.22 * i;
        core.tube(p.steel, [s * x, h, end * z], [s * (x - 0.29), h + 2.43, -end * (z - 0.22)], 0.081, 0.081, 5);
      }
    }
    lights.box(p.cyan, [0, 6.94, s * 0.793], [0.144, 6.46, 0.105]);
    core.tube(p.graphite, [0, 7.21, 0], [s * 2.175, 7.21, 0], 0.175);
    core.tube(p.graphite, [s * 1.07, 6.072, 0], [s * 2.17, 7.24, 0], 0.132);
    core.box(p.joint, [s * 2.25, 7.69, 0], [0.62, 2.95, 0.49], [0, 0, -s * 0.135]);
    core.box(p.shell, [s * 2.25, 7.69, 0.25], [0.48, 2.81, 0.176], [0, 0, -s * 0.135]);
    core.box(p.orange, [s * 2.378, 8.63, 0.26], [0.5, 0.39, 0.19], [0, 0, -s * 0.135]);
    core.tube(p.steel, [s * 2.43, 9.04, 0], [s * 2.43, 10.9, 0], 0.045, 0.025);
    lights.tube(p.red, [s * 2.43, 10.9, 0], [s * 2.43, 11.04, 0], 0.075);
  }
  core.tube(p.joint, [0, 10.44, 0], [0, 10.94, 0], 1.16, 1.76, 12);
  core.tube(p.shell, [0, 10.94, 0], [0, 11.46, 0], 1.76, 1.52, 12);
  lights.tube(p.cyan, [0, 11.46, 0], [0, 11.63, 0], 1.34, 1.34, 12);
  core.tube(p.graphite, [0, 11.63, 0], [0, 12.04, 0], 1.49, 1.16, 12);
  core.tube(p.steel, [0, 11.99, 0], [0, 15.68, -0.85], 0.695, 0.55, 8);
  for (const s of [-1, 1]) {
    core.tube(p.oxide, [s * 1.03, 11.87, 0.16], [s * 0.77, 15.37, -1.02], 0.236, 0.29, 6);
  }
  const group = new Group();
  group.add(core.mesh(), lights.mesh(false));
  return group;
}

function reflector(): Group {
  const dish = new Parts();
  const lights = new Parts();
  // A lathed parabolic reflector. Local +Y points from the centre to the receiver.
  const point = (radius: number, height: number, angle: number): Point =>
    [radius * Math.cos(angle), height, radius * Math.sin(angle)];
  const ring = (r: number, height: number) => Array.from({ length: 24 }, (_, i) => point(r, height, i * Math.PI / 12));
  dish.loft([p.steel, p.graphite, p.orange, p.white, p.edge, p.shell, p.white, p.shell], [
    ring(0.75, -0.61), ring(2.64, 0.14), ring(3.65, 0.745),
    ring(3.7, 1.005), ring(3.47, 0.96), ring(3.37, 0.82),
    ring(2.61, 0.484), ring(1.32, 0.125), ring(0.54, 0.052),
  ]);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    dish.tube(p.edge, point(1.31, 0.13, a), point(2.61, 0.49, a), 0.032);
    dish.tube(p.edge, point(2.61, 0.49, a), point(3.44, 0.9, a), 0.032);
    dish.tube(p.steel, point(0.71, -0.62, a), point(3.59, 0.705, a), 0.106, 0.076);
    if (i % 4 === 0) {
      dish.tube(p.graphite, point(3.25, 0.75, a), point(0.236, 2.44, a), 0.059, 0.049);
      dish.tube(p.orange, point(3.48, 0.964, a), point(3.48, 1.084, a), 0.179);
    }
  }
  dish.tube(p.graphite, [0, -0.71, 0], [0, 0.263, 0], 0.825, 0.565, 12);
  dish.tube(p.steel, [0, 0.263, 0], [0, 2.14, 0], 0.21, 0.13);
  dish.tube(p.orange, [0, 2.14, 0], [0, 2.69, 0], 0.404, 0.31);
  lights.tube(p.cyan, [0, 2.69, 0], [0, 2.83, 0], 0.289, 0.232);
  const group = new Group();
  group.add(dish.mesh(), lights.mesh(false));
  group.position.set(0, 15.82, -0.38);
  group.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-0.49, 0.42, 0.77).normalize());
  return group;
}

export function createRelay(seed: number, site: Relay): Group {
  const tower = new Group();
  const { x, z } = site;
  tower.position.set(x, groundHeight(x, z, seed), z);
  tower.add(foundation(), mast(), reflector());
  const signal = new MeshBasicMaterial({ color: p.orange, toneMapped: false });
  tower.traverse(part => {
    if (part instanceof Mesh && part.material instanceof MeshBasicMaterial) part.material = signal;
  });
  // Skyward turquoise signal beam activated once this relay is repaired.
  const beam = new Mesh(
    new CylinderGeometry(0.18, 0.72, 48, 8, 1, true),
    new MeshBasicMaterial({
      color: 0x66ffda,
      toneMapped: false,
      transparent: true,
      opacity: 0.22,
      blending: AdditiveBlending,
      depthWrite: false,
      side: 2,
    }),
  );
  beam.name = 'relay-sky-beam';
  beam.position.y = 39;
  beam.visible = false;
  tower.add(beam);
  return tower;
}
