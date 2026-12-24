import { Group } from 'three';
import { EM_ANOMALIES } from '../world/biomes';
import { groundHeight } from '../world/terrain';
import { Parts, paint as p } from './parts';

function buildSandstoneArch(scale: number): Group {
  const arch = new Parts();
  arch.tube(0x8e573f, [-4.2 * scale, -1.6, 0], [-2.8 * scale, 5.2 * scale, 0], 1.8 * scale, 1.3 * scale, 7);
  arch.tube(0x9b6246, [4.2 * scale, -1.6, 0], [2.8 * scale, 5.2 * scale, 0], 1.9 * scale, 1.3 * scale, 7);
  arch.tube(0xb37756, [-2.8 * scale, 5.0 * scale, 0], [0, 7.1 * scale, 0.2], 1.3 * scale, 1.15 * scale, 7);
  arch.tube(0xa76b4c, [2.8 * scale, 5.0 * scale, 0], [0, 7.1 * scale, 0.2], 1.3 * scale, 1.15 * scale, 7);
  const g = new Group();
  g.add(arch.mesh());
  return g;
}

function buildGiantCrystalGrove(scale: number): Group {
  const body = new Parts();
  const glow = new Parts();
  body.tube(p.graphite, [0, -1.8, 0], [0, 1.1, 0], 2.5 * scale, 1.9 * scale, 7);
  glow.tube(0x6d47d6, [0, 0.4, 0], [0.8 * scale, 10.5 * scale, -0.5], 1.35 * scale, 0.2 * scale, 6);
  glow.tube(0x4bf2e8, [1.5 * scale, 0.2, 0.8], [3.6 * scale, 7.4 * scale, 2.2 * scale], 0.9 * scale, 0.14 * scale, 5);
  glow.tube(0xa972ff, [-1.4 * scale, 0.2, -0.7], [-3.3 * scale, 6.8 * scale, -2.0 * scale], 0.85 * scale, 0.14 * scale, 5);
  glow.tube(0x88fff4, [-0.5, 0.3, 1.3 * scale], [-1.1, 5.1 * scale, 2.7 * scale], 0.65 * scale, 0.1 * scale, 5);
  const g = new Group();
  g.add(body.mesh(), glow.mesh(false));
  return g;
}

function buildEmAnomalyPylon(): Group {
  const body = new Parts();
  const glow = new Parts();
  body.tube(p.graphite, [0, -1.2, 0], [0, 6.2, 0], 1.15, 0.55, 6);
  body.tube(p.orange, [0, 3.2, 0], [0, 3.8, 0], 0.95, 0.95, 6);
  glow.tube(0x5ef8ff, [0, 6.2, 0], [0, 8.8, 0], 0.52, 0.1, 6);
  glow.box(0xb97dff, [0, 4.9, 0], [2.4, 0.16, 0.16], [0, 0.4, 0]);
  glow.box(0xb97dff, [0, 4.9, 0], [0.16, 0.16, 2.4], [0, -0.4, 0]);
  const g = new Group();
  g.add(body.mesh(), glow.mesh(false));
  return g;
}

function buildBasaltMegaColumn(scale: number): Group {
  const body = new Parts();
  const lava = new Parts();
  body.tube(0x282020, [0, -2.0, 0], [0, 11.5 * scale, 0], 2.0 * scale, 1.65 * scale, 6);
  body.tube(0x352928, [2.1 * scale, -2.0, 0.9], [2.1 * scale, 8.2 * scale, 0.9], 1.55 * scale, 1.3 * scale, 6);
  body.tube(0x221b1b, [-1.9 * scale, -2.0, -1.1], [-1.9 * scale, 6.8 * scale, -1.1], 1.45 * scale, 1.2 * scale, 6);
  // Glowing lava fissure at the base.
  lava.box(0xff5b1c, [0.4, 0.14, 2.4 * scale], [5.8 * scale, 0.12, 0.9 * scale], [0, 0.35, 0]);
  lava.box(0xffa43d, [0.4, 0.18, 2.4 * scale], [4.6 * scale, 0.08, 0.38 * scale], [0, 0.35, 0]);
  const g = new Group();
  g.add(body.mesh(), lava.mesh(false));
  return g;
}

function buildGlacierWall(scale: number): Group {
  const ice = new Parts();
  ice.tube(0x7faec9, [-3.0 * scale, -1.8, 0], [-2.2 * scale, 9.2 * scale, -0.6], 2.2 * scale, 0.45 * scale, 5);
  ice.tube(0xa7d9f2, [0, -1.8, 0.6], [0.5 * scale, 11.8 * scale, -0.2], 2.4 * scale, 0.55 * scale, 5);
  ice.tube(0xd6f1ff, [2.9 * scale, -1.8, -0.4], [2.3 * scale, 8.0 * scale, 0.4], 2.0 * scale, 0.4 * scale, 5);
  const g = new Group();
  g.add(ice.mesh());
  return g;
}

export function createBiomeLandmarks(seed: number): Group[] {
  const groups: Group[] = [];
  const add = (model: Group, x: number, z: number, yaw: number, name: string) => {
    model.name = name;
    model.position.set(x, groundHeight(x, z, seed), z);
    model.rotation.y = yaw;
    groups.push(model);
  };

  // Kızıl Düzlük: natural sandstone arches framing the vistas.
  add(buildSandstoneArch(1.05), -44, -68, 0.45, 'landmark-arch-1');
  add(buildSandstoneArch(1.2), 48, -172, -0.6, 'landmark-arch-2');
  add(buildSandstoneArch(1.1), -52, 82, 0.9, 'landmark-arch-3');

  // Kristal Havzası: giant crystal forests & EM anomaly pylons.
  [
    [290, 62, 1.0], [372, -18, 1.25], [408, 48, 1.1],
    [330, -108, 0.95], [412, -78, 1.2], [358, 92, 1.05],
  ].forEach(([x, z, s], i) => add(buildGiantCrystalGrove(s), x, z, i * 0.9, `landmark-crystal-${i + 1}`));
  EM_ANOMALIES.forEach((p, i) => add(buildEmAnomalyPylon(), p.x, p.z, i * 1.1, `landmark-em-${i + 1}`));

  // Kara Vadi: towering basalt megacolumns & glowing lava fissures.
  [
    [-46, 282, 1.05], [78, 294, 1.15], [14, 368, 1.25],
    [-64, 365, 1.1], [96, 362, 0.95], [46, 415, 1.2],
  ].forEach(([x, z, s], i) => add(buildBasaltMegaColumn(s), x, z, i * 0.7, `landmark-basalt-${i + 1}`));

  // Donmuş Kuzey: massive glacier walls & monoliths.
  [
    [-86, -335, 1.05], [44, -342, 1.15], [-18, -428, 1.25],
    [-112, -412, 1.1], [76, -418, 1.0], [18, -482, 1.15],
  ].forEach(([x, z, s], i) => add(buildGlacierWall(s), x, z, i * 0.55, `landmark-ice-${i + 1}`));

  return groups;
}
