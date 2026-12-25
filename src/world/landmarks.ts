import { EM_ANOMALIES } from './biomes';
import { groundHeight } from './terrain';

export type LandmarkKind = 'arch' | 'crystal' | 'em' | 'basalt' | 'ice';

export interface LandmarkPlacement {
  id: string;
  kind: LandmarkKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface SolidCylinder {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
}

export interface LandmarkCollider extends SolidCylinder {
  landmarkId: string;
  kind: LandmarkKind;
}

export function rotateLocal(cx: number, cz: number, lx: number, lz: number, yaw: number): [number, number] {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return [
    cx + lx * cos + lz * sin,
    cz - lx * sin + lz * cos,
  ];
}

let cachedPlacementSeed = NaN;
let cachedPlacements: readonly LandmarkPlacement[] = [];
let cachedColliderSeed = NaN;
let cachedColliders: readonly LandmarkCollider[] = [];

export function landmarksForSeed(seed: number): readonly LandmarkPlacement[] {
  if (seed === cachedPlacementSeed) return cachedPlacements;

  const list: LandmarkPlacement[] = [];
  const add = (id: string, kind: LandmarkKind, x: number, z: number, yaw: number, scale: number) => {
    list.push({ id, kind, x, y: groundHeight(x, z, seed), z, yaw, scale });
  };

  // Kızıl Düzlük: natural sandstone arches framing the vistas.
  add('landmark-arch-1', 'arch', -44, -68, 0.45, 1.05);
  add('landmark-arch-2', 'arch', 48, -172, -0.6, 1.2);
  add('landmark-arch-3', 'arch', -52, 82, 0.9, 1.1);

  // Kristal Havzası: giant crystal groves & EM anomaly pylons.
  const crystals: readonly [number, number, number][] = [
    [290, 62, 1.0], [372, -18, 1.25], [408, 48, 1.1],
    [330, -108, 0.95], [412, -78, 1.2], [358, 92, 1.05],
  ];
  crystals.forEach(([x, z, s], i) => add(`landmark-crystal-${i + 1}`, 'crystal', x, z, i * 0.9, s));
  EM_ANOMALIES.forEach((p, i) => add(`landmark-em-${i + 1}`, 'em', p.x, p.z, i * 1.1, 1));

  // Kara Vadi: towering basalt megacolumns & glowing lava fissures.
  const basalts: readonly [number, number, number][] = [
    [-46, 282, 1.05], [78, 294, 1.15], [14, 368, 1.25],
    [-64, 365, 1.1], [96, 362, 0.95], [46, 415, 1.2],
  ];
  basalts.forEach(([x, z, s], i) => add(`landmark-basalt-${i + 1}`, 'basalt', x, z, i * 0.7, s));

  // Donmuş Kuzey: massive glacier walls & monoliths.
  const ices: readonly [number, number, number][] = [
    [-86, -335, 1.05], [44, -342, 1.15], [-18, -428, 1.25],
    [-112, -412, 1.1], [76, -418, 1.0], [18, -482, 1.15],
  ];
  ices.forEach(([x, z, s], i) => add(`landmark-ice-${i + 1}`, 'ice', x, z, i * 0.55, s));

  cachedPlacementSeed = seed;
  cachedPlacements = list;
  return list;
}

export function landmarkCollidersForSeed(seed: number): readonly LandmarkCollider[] {
  if (seed === cachedColliderSeed) return cachedColliders;

  const colliders: LandmarkCollider[] = [];
  for (const lm of landmarksForSeed(seed)) {
    const s = lm.scale;
    const push = (lx: number, lz: number, radius: number, height: number) => {
      const [wx, wz] = rotateLocal(lm.x, lm.z, lx, lz, lm.yaw);
      colliders.push({
        landmarkId: lm.id,
        kind: lm.kind,
        x: wx,
        y: groundHeight(wx, wz, seed),
        z: wz,
        radius,
        height,
      });
    };

    if (lm.kind === 'arch') {
      // Two solid pillar cylinders; central archway (> 5 m clear) remains passable.
      push(-4.2 * s, 0, 1.75 * s, 6.8 * s);
      push(4.2 * s, 0, 1.75 * s, 6.8 * s);
    } else if (lm.kind === 'crystal') {
      push(0, 0, 2.3 * s, 9.8 * s);
      push(1.5 * s, 0.8, 1.15 * s, 6.5 * s);
      push(-1.4 * s, -0.7, 1.15 * s, 6.0 * s);
    } else if (lm.kind === 'em') {
      push(0, 0, 1.25, 8.8);
    } else if (lm.kind === 'basalt') {
      push(0, 0, 2.0 * s, 11.5 * s);
      push(2.1 * s, 0.9, 1.55 * s, 8.2 * s);
      push(-1.9 * s, -1.1, 1.45 * s, 6.8 * s);
    } else if (lm.kind === 'ice') {
      push(-3.0 * s, 0, 2.05 * s, 9.2 * s);
      push(0, 0.6, 2.25 * s, 11.8 * s);
      push(2.9 * s, -0.4, 1.9 * s, 8.0 * s);
    }
  }

  cachedColliderSeed = seed;
  cachedColliders = colliders;
  return colliders;
}

export function isNearLandmark(x: number, z: number, seed: number, padding = 0): boolean {
  for (const lm of landmarksForSeed(seed)) {
    const clearance = (lm.kind === 'arch' ? 7.2 : 5.5) * lm.scale + padding;
    const dx = x - lm.x;
    const dz = z - lm.z;
    if (dx * dx + dz * dz < clearance * clearance) return true;
  }
  return false;
}
