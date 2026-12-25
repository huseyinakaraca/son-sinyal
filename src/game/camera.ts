import type { Rock } from '../world/obstacles';
import type { SolidCylinder } from '../world/landmarks';

interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraBox {
  min: Point3;
  max: Point3;
}

const AXES = ['x', 'y', 'z'] as const;

function boxHit(from: Point3, to: Point3, box: CameraBox, padding: number): number {
  let entry = 0;
  let exit = 1;
  for (const axis of AXES) {
    const start = from[axis];
    const delta = to[axis] - start;
    const low = box.min[axis] - padding;
    const high = box.max[axis] + padding;
    if (Math.abs(delta) < 1e-7) {
      if (start < low || start > high) return 1;
      continue;
    }
    const a = (low - start) / delta;
    const b = (high - start) / delta;
    entry = Math.max(entry, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (entry > exit) return 1;
  }
  return entry;
}

function rockHit(from: Point3, dx: number, dy: number, dz: number, rock: Rock, padding: number): number {
  const x = from.x - rock.x;
  const z = from.z - rock.z;
  const radius = rock.radius + padding;
  const a = dx * dx + dz * dz;
  const c = x * x + z * z - radius * radius;
  let entry = 0;
  let exit = 1;
  if (a > 1e-7) {
    const b = x * dx + z * dz;
    const discriminant = b * b - a * c;
    if (discriminant < 0) return 1;

    const span = Math.sqrt(discriminant);
    entry = Math.max(entry, (-b - span) / a);
    exit = Math.min(exit, (-b + span) / a);
    if (entry > exit) return 1;
  } else if (c > 0) return 1;

  const halfHeight = rock.size * 0.67 + padding;
  const y = from.y - rock.y;
  if (Math.abs(dy) < 1e-7) return Math.abs(y) <= halfHeight ? entry : 1;

  const bottom = (-halfHeight - y) / dy;
  const top = (halfHeight - y) / dy;
  entry = Math.max(entry, Math.min(bottom, top));
  exit = Math.min(exit, Math.max(bottom, top));
  return entry <= exit ? entry : 1;
}

function cylinderHit(from: Point3, dx: number, dy: number, dz: number, cyl: SolidCylinder, padding: number): number {
  const x = from.x - cyl.x;
  const z = from.z - cyl.z;
  const radius = cyl.radius + padding;
  const a = dx * dx + dz * dz;
  const c = x * x + z * z - radius * radius;
  let entry = 0;
  let exit = 1;
  if (a > 1e-7) {
    const b = x * dx + z * dz;
    const discriminant = b * b - a * c;
    if (discriminant < 0) return 1;

    const span = Math.sqrt(discriminant);
    entry = Math.max(entry, (-b - span) / a);
    exit = Math.min(exit, (-b + span) / a);
    if (entry > exit) return 1;
  } else if (c > 0) return 1;

  const bottom = cyl.y - 1.5 - padding;
  const top = cyl.y + cyl.height + padding;
  if (Math.abs(dy) < 1e-7) return from.y >= bottom && from.y <= top ? entry : 1;

  const t1 = (bottom - from.y) / dy;
  const t2 = (top - from.y) / dy;
  entry = Math.max(entry, Math.min(t1, t2));
  exit = Math.min(exit, Math.max(t1, t2));
  return entry <= exit ? entry : 1;
}

export function cameraLimit(
  from: Point3,
  to: Point3,
  groundHeight: (x: number, z: number) => number,
  rocks: readonly Rock[],
  boxes: readonly CameraBox[],
  padding: number,
  cylinders: readonly SolidCylinder[] = [],
): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  let limit = 1;
  for (const rock of rocks) limit = Math.min(limit, rockHit(from, dx, dy, dz, rock, padding));
  for (const cyl of cylinders) limit = Math.min(limit, cylinderHit(from, dx, dy, dz, cyl, padding));
  for (const box of boxes) limit = Math.min(limit, boxHit(from, to, box, padding));

  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) * limit / 0.32));
  const groundClearance = padding + 0.18;
  const aboveGround = (fraction: number) => {
    const floor = groundHeight(from.x + dx * fraction, from.z + dz * fraction);
    return from.y + dy * fraction >= floor + groundClearance;
  };
  let clear = 0;
  for (let i = 1; i <= steps; i++) {
    const sample = limit * i / steps;
    if (aboveGround(sample)) {
      clear = sample;
      continue;
    }
    let blocked = sample;
    for (let refine = 0; refine < 5; refine++) {
      const mid = (clear + blocked) / 2;
      if (aboveGround(mid)) clear = mid;
      else blocked = mid;
    }
    return clear;
  }
  return limit;
}
