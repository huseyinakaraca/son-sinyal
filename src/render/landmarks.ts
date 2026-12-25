import { Group, MeshBasicMaterial } from 'three';
import { landmarksForSeed } from '../world/landmarks';
import { Parts, paint as p } from './parts';

function buildSandstoneArch(scale: number): Group {
  const arch = new Parts();
  const s = scale;

  // Left pillar: terraced sandstone plinth, flank boulders, and eroded strata rising inward.
  arch.tube(0x6e4332, [-4.2 * s, -2.4, 0], [-4.2 * s, 0.35 * s, 0], 2.05 * s, 1.72 * s, 8);
  arch.tube(0x88523b, [-4.2 * s, 0.25 * s, 0.08 * s], [-3.85 * s, 2.05 * s, -0.05 * s], 1.7 * s, 1.52 * s, 7);
  arch.tube(0xa26649, [-3.85 * s, 1.95 * s, -0.05 * s], [-3.4 * s, 3.85 * s, 0.1 * s], 1.55 * s, 1.38 * s, 7);
  arch.tube(0xbc7e59, [-3.4 * s, 3.75 * s, 0.1 * s], [-2.55 * s, 5.55 * s, 0.05 * s], 1.42 * s, 1.24 * s, 7);
  // Left wind-carved overhang ledge and base scree.
  arch.box(0x9b5f43, [-4.45 * s, 2.75 * s, 0.15 * s], [1.15 * s, 0.42 * s, 1.85 * s], [0.06, 0.18, -0.1]);
  arch.tube(0x7c4c37, [-5.3 * s, -2.2, 0.9 * s], [-5.15 * s, 0.55 * s, 0.85 * s], 0.85 * s, 0.35 * s, 6);
  arch.tube(0x8f583f, [-3.5 * s, -2.2, -1.1 * s], [-3.45 * s, 0.48 * s, -1.0 * s], 0.72 * s, 0.32 * s, 6);

  // Right pillar: slightly broader weathered profile for natural asymmetry.
  arch.tube(0x6b4030, [4.2 * s, -2.4, 0], [4.2 * s, 0.42 * s, 0], 2.1 * s, 1.76 * s, 8);
  arch.tube(0x8d573e, [4.2 * s, 0.3 * s, -0.06 * s], [3.9 * s, 2.25 * s, 0.08 * s], 1.74 * s, 1.55 * s, 7);
  arch.tube(0xa66a4b, [3.9 * s, 2.15 * s, 0.08 * s], [3.35 * s, 4.05 * s, -0.06 * s], 1.58 * s, 1.38 * s, 7);
  arch.tube(0xb87954, [3.35 * s, 3.95 * s, -0.06 * s], [2.45 * s, 5.7 * s, 0.08 * s], 1.44 * s, 1.26 * s, 7);
  // Right rock ledge and base boulders.
  arch.box(0x9a5d41, [4.5 * s, 3.1 * s, -0.12 * s], [1.2 * s, 0.46 * s, 1.9 * s], [-0.05, -0.22, 0.09]);
  arch.tube(0x7e4d38, [5.35 * s, -2.2, -0.8 * s], [5.2 * s, 0.6 * s, -0.75 * s], 0.88 * s, 0.38 * s, 6);
  arch.tube(0x955c42, [3.65 * s, -2.2, 1.15 * s], [3.6 * s, 0.45 * s, 1.05 * s], 0.68 * s, 0.28 * s, 6);

  // Overhead stratified sandstone span (underside stays >= 5.0 * s clear for rover & camera).
  arch.tube(0xb47755, [-2.75 * s, 5.55 * s, 0.05 * s], [-0.7 * s, 6.75 * s, 0.18 * s], 1.32 * s, 1.18 * s, 7);
  arch.tube(0xc98c66, [-0.85 * s, 6.78 * s, 0.18 * s], [1.05 * s, 6.95 * s, 0.08 * s], 1.28 * s, 1.2 * s, 7);
  arch.tube(0xb07350, [0.9 * s, 6.92 * s, 0.08 * s], [2.68 * s, 5.65 * s, 0.08 * s], 1.24 * s, 1.32 * s, 7);
  // Sunlit wind-eroded caprock slabs along the crest.
  arch.box(0xd39b73, [-0.3 * s, 7.62 * s, 0.12 * s], [3.8 * s, 0.56 * s, 2.05 * s], [0.04, 0.08, 0.05]);
  arch.box(0xc18560, [1.55 * s, 7.18 * s, -0.04 * s], [2.2 * s, 0.48 * s, 1.82 * s], [-0.05, -0.1, -0.16]);

  const g = new Group();
  g.add(arch.mesh());
  return g;
}

function buildGiantCrystalGrove(scale: number): Group {
  const body = new Parts();
  const glow = new Parts();
  const s = scale;

  // Stepped dark-slate mineral shelf matching the 3 solid collider zones.
  body.tube(0x232530, [0, -2.4, 0], [0, 0.75 * s, 0], 2.75 * s, 2.28 * s, 8);
  body.tube(0x313245, [0, 0.55 * s, 0], [0, 1.35 * s, 0], 2.2 * s, 1.82 * s, 7);
  body.tube(0x2a2b3b, [1.5 * s, -2.4, 0.8], [1.5 * s, 0.6 * s, 0.8], 1.35 * s, 1.05 * s, 7);
  body.tube(0x282938, [-1.4 * s, -2.4, -0.7], [-1.4 * s, 0.55 * s, -0.7], 1.35 * s, 1.02 * s, 7);

  // 8 varied angled hexagonal crystal spires.
  glow.tube(0x6d47d6, [0, 0.5 * s, 0], [0.78 * s, 10.6 * s, -0.45 * s], 1.32 * s, 0.16 * s, 6);
  glow.tube(0x9b6fff, [-0.55 * s, 0.55 * s, 0.45 * s], [-1.25 * s, 7.6 * s, 1.05 * s], 0.82 * s, 0.12 * s, 6);
  glow.tube(0x4bf2e8, [1.5 * s, 0.35 * s, 0.8], [3.55 * s, 7.5 * s, 2.15 * s], 0.92 * s, 0.12 * s, 6);
  glow.tube(0x78fff4, [1.85 * s, 0.25 * s, 0.35], [2.85 * s, 4.4 * s, -0.45 * s], 0.55 * s, 0.08 * s, 5);
  glow.tube(0xa972ff, [-1.4 * s, 0.3 * s, -0.7], [-3.25 * s, 6.9 * s, -1.95 * s], 0.88 * s, 0.12 * s, 6);
  glow.tube(0x5ed6f5, [-1.75 * s, 0.25 * s, -0.15], [-2.55 * s, 3.9 * s, 0.65 * s], 0.5 * s, 0.08 * s, 5);
  glow.tube(0x88fff4, [-0.45 * s, 0.35 * s, 1.25 * s], [-1.15 * s, 5.1 * s, 2.65 * s], 0.62 * s, 0.09 * s, 5);
  glow.tube(0x583cb8, [0.55 * s, 0.3 * s, -1.35 * s], [1.2 * s, 4.8 * s, -2.5 * s], 0.58 * s, 0.09 * s, 5);

  const g = new Group();
  g.add(body.mesh(), glow.mesh(false));
  return g;
}

function buildEmAnomalyPylon(): Group {
  const body = new Parts();
  const glow = new Parts();
  const spin = new Parts();

  // Heavy base plinth and 3 grounded tripod stabilizer struts.
  body.tube(0x222930, [0, -2.2, 0], [0, 0.9, 0], 1.5, 1.18, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.3;
    const fx = Math.cos(a) * 1.65;
    const fz = Math.sin(a) * 1.65;
    body.tube(p.steel, [fx, -1.6, fz], [fx * 0.42, 3.4, fz * 0.42], 0.22, 0.14, 6);
    body.box(p.orange, [fx * 0.72, 1.1, fz * 0.72], [0.28, 0.52, 0.28], [0, -a, 0]);
  }
  body.tube(p.graphite, [0, 0.6, 0], [0, 6.2, 0], 0.95, 0.48, 6);
  body.tube(p.orange, [0, 3.1, 0], [0, 3.7, 0], 0.98, 0.98, 6);
  body.tube(p.steel, [0, 5.4, 0], [0, 6.0, 0], 0.78, 0.58, 6);
  glow.tube(0x5ef8ff, [0, 6.1, 0], [0, 8.85, 0], 0.48, 0.08, 6);
  glow.box(0x88fff6, [0, 3.4, 0.96], [0.32, 0.24, 0.08]);

  // Dual counter-rotating energy frame arms.
  spin.box(0xb97dff, [0, 0, 0], [2.6, 0.14, 0.14], [0, 0.4, 0]);
  spin.box(0x5ef8ff, [0, 0, 0], [0.14, 0.14, 2.6], [0, -0.4, 0]);
  spin.box(0xcfa0ff, [0, 0.48, 0], [1.75, 0.1, 0.1], [0.25, 0.9, 0.25]);
  const spinMesh = spin.mesh(false);
  spinMesh.position.y = 4.9;
  spinMesh.userData.emSpin = true;

  const g = new Group();
  g.add(body.mesh(), glow.mesh(false), spinMesh);
  return g;
}

function buildBasaltMegaColumn(scale: number): Group {
  const body = new Parts();
  const lava = new Parts();
  const s = scale;

  // 7 interlocking hexagonal volcanic organ-pipe columns with fractured tops.
  body.tube(0x282020, [0, -2.4, 0], [0, 11.5 * s, 0], 2.02 * s, 1.62 * s, 6);
  body.tube(0x3a2e2c, [0, 11.1 * s, 0], [0.15 * s, 12.15 * s, -0.1 * s], 1.62 * s, 0.92 * s, 6);
  body.tube(0x352928, [2.1 * s, -2.4, 0.9], [2.1 * s, 8.2 * s, 0.9], 1.55 * s, 1.28 * s, 6);
  body.tube(0x473836, [2.1 * s, 7.9 * s, 0.9], [1.95 * s, 8.8 * s, 1.0], 1.26 * s, 0.78 * s, 6);
  body.tube(0x221b1b, [-1.9 * s, -2.4, -1.1], [-1.9 * s, 6.8 * s, -1.1], 1.45 * s, 1.18 * s, 6);
  // Secondary buttress columns tucked around the base collar.
  body.tube(0x2e2423, [0.95 * s, -2.4, -1.55 * s], [0.95 * s, 5.1 * s, -1.55 * s], 1.05 * s, 0.95 * s, 6);
  body.tube(0x1f1919, [-1.05 * s, -2.4, 1.45 * s], [-1.05 * s, 4.3 * s, 1.45 * s], 0.98 * s, 0.86 * s, 6);
  body.tube(0x382c2a, [2.95 * s, -2.4, -0.35 * s], [2.95 * s, 3.6 * s, -0.35 * s], 0.85 * s, 0.72 * s, 6);
  body.tube(0x261f1e, [-2.75 * s, -2.4, 0.15 * s], [-2.75 * s, 2.9 * s, 0.15 * s], 0.82 * s, 0.65 * s, 6);

  // Glowing magma veins threading along the volcanic rubble skirt.
  lava.box(0xff5b1c, [0.4, 0.12, 2.35 * s], [5.8 * s, 0.12, 0.85 * s], [0, 0.35, 0]);
  lava.box(0xffa43d, [0.4, 0.16, 2.35 * s], [4.5 * s, 0.08, 0.34 * s], [0, 0.35, 0]);
  lava.box(0xff6b22, [-0.6 * s, 0.12, -2.2 * s], [3.6 * s, 0.1, 0.55 * s], [0, -0.45, 0]);
  lava.box(0xffb44c, [1.2 * s, 0.15, -0.25 * s], [0.32 * s, 0.12, 2.8 * s], [0, 0.2, 0]);

  const lavaMesh = lava.mesh(false);
  const lavaMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  lavaMesh.material = lavaMat;
  const g = new Group();
  g.userData.lavaMat = lavaMat;
  g.add(body.mesh(), lavaMesh);
  return g;
}

function buildGlacierWall(scale: number): Group {
  const ice = new Parts();
  const s = scale;

  // Compacted snowdrift apron anchoring all ice plates into slopes.
  ice.tube(0xc9e1ee, [-3.0 * s, -2.4, 0], [-3.0 * s, 0.55 * s, 0], 2.35 * s, 1.85 * s, 7);
  ice.tube(0xd5ebf6, [0, -2.4, 0.6], [0, 0.72 * s, 0.6], 2.62 * s, 2.08 * s, 7);
  ice.tube(0xc4dfee, [2.9 * s, -2.4, -0.4], [2.9 * s, 0.5 * s, -0.4], 2.2 * s, 1.72 * s, 7);

  // 5 jagged layered glacial ice seracs with sunlit white and glacial blue facets.
  ice.tube(0x7faec9, [-3.0 * s, -1.6, 0], [-2.15 * s, 9.2 * s, -0.55 * s], 2.08 * s, 0.42 * s, 5);
  ice.tube(0x9ed0eb, [-1.45 * s, -1.6, 0.3], [-1.05 * s, 6.2 * s, 0.05 * s], 1.55 * s, 0.36 * s, 5);
  ice.tube(0xa7d9f2, [0, -1.6, 0.6], [0.45 * s, 11.8 * s, -0.15 * s], 2.28 * s, 0.5 * s, 5);
  ice.tube(0xdcf4ff, [1.5 * s, -1.6, 0.15], [1.2 * s, 7.1 * s, 0.25 * s], 1.48 * s, 0.32 * s, 5);
  ice.tube(0xcdeaff, [2.9 * s, -1.6, -0.4], [2.3 * s, 8.0 * s, 0.38 * s], 1.92 * s, 0.38 * s, 5);

  const g = new Group();
  g.add(ice.mesh());
  return g;
}

export function createBiomeLandmarks(seed: number): Group[] {
  return landmarksForSeed(seed).map(lm => {
    const model = lm.kind === 'arch'
      ? buildSandstoneArch(lm.scale)
      : lm.kind === 'crystal'
        ? buildGiantCrystalGrove(lm.scale)
        : lm.kind === 'em'
          ? buildEmAnomalyPylon()
          : lm.kind === 'basalt'
            ? buildBasaltMegaColumn(lm.scale)
            : buildGlacierWall(lm.scale);
    model.name = lm.id;
    model.position.set(lm.x, lm.y, lm.z);
    model.rotation.y = lm.yaw;
    return model;
  });
}

export function animateBiomeLandmarks(landmarks: readonly Group[], time: number): void {
  const lavaPulse = 0.86 + 0.28 * (0.5 + 0.5 * Math.sin(time * 2.1));
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    if (!lm.visible) continue;
    const lavaMat = lm.userData.lavaMat as MeshBasicMaterial | undefined;
    if (lavaMat) lavaMat.color.setScalar(lavaPulse + 0.06 * Math.sin(time * 3.7 + i));
    for (const child of lm.children) {
      if (child.userData.emSpin) {
        child.rotation.y = time * 1.15 + i * 0.9;
        child.position.y = 4.9 + Math.sin(time * 2.2 + i) * 0.16;
      }
    }
  }
}
