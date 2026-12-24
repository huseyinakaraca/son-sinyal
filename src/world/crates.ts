import { RELAYS } from './obstacles';
import { isNearStructure, structuresForSeed } from './structures';
import { biomeAt } from './biomes';
import { coordinateRandom, groundHeight, trailCenter } from './terrain';

export interface SupplyCrate {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  loot: readonly [number, number];
}

export const CRATE_INTERACT_RANGE = 5.5;

function crateLootFor(x: number, z: number, seed: number, idx: number): readonly [number, number] {
  const b = biomeAt(x, z, seed);
  if (b === 'kristal') return idx % 2 === 0 ? [1, 1] : [1, 2];
  if (b === 'kara') return idx % 2 === 0 ? [0, 0] : [0, 2];
  if (b === 'kuzey') return idx % 2 === 0 ? [2, 2] : [1, 2];
  return idx % 3 === 0 ? [0, 2] : idx % 3 === 1 ? [0, 1] : [1, 2];
}

const cache = new Map<number, readonly SupplyCrate[]>();

export function cratesForSeed(seed: number): readonly SupplyCrate[] {
  const hit = cache.get(seed);
  if (hit) return hit;

  const crates: SupplyCrate[] = [];
  const sites = structuresForSeed(seed);
  const candidates: Array<[number, number]> = [
    [trailCenter(-46) - 8.5, -46],
    [trailCenter(-128) + 9.5, -128],
    [trailCenter(-215) - 9, -215],
    [trailCenter(72) + 9, 72],
    [trailCenter(148) - 9.5, 148],
    [135, -35],
    [215, 22],
    [298, -58],
    [-12, 232],
    [68, 285],
    [-25, -305],
    [-68, -352],
  ];

  // Add one deterministic crate near each non-station landmark.
  sites.forEach((s, i) => {
    if (s.kind === 'station') return;
    const ang = coordinateRandom(i, 19, seed + 2201) * Math.PI * 2;
    const dist = s.clearanceRadius + 4.5 + coordinateRandom(i, 23, seed + 2207) * 3.5;
    candidates.push([s.x + Math.cos(ang) * dist, s.z + Math.sin(ang) * dist]);
  });

  candidates.forEach(([rawX, rawZ], idx) => {
    let x = rawX;
    let z = rawZ;
    // Nudge slightly if overlapping a relay or structure footprint.
    if (
      isNearStructure(x, z, seed, 2.2) ||
      RELAYS.some(r => Math.abs(x - r.x) < r.halfWidth + 2.5 && Math.abs(z - r.z) < r.halfDepth + 2.5)
    ) {
      x += 6.5;
      z -= 4.5;
    }
    const y = groundHeight(x, z, seed);
    const yaw = coordinateRandom(idx, 31, seed + 2213) * Math.PI * 2;
    crates.push({ id: `crate-${idx + 1}`, x, y, z, yaw, loot: crateLootFor(x, z, seed, idx) });
  });

  cache.set(seed, crates);
  return crates;
}

export function nearestUnopenedCrate(
  x: number,
  z: number,
  seed: number,
  opened: ReadonlySet<string>,
): { crate: SupplyCrate; distance: number } | undefined {
  let best: SupplyCrate | undefined;
  let bestDist = Infinity;
  for (const crate of cratesForSeed(seed)) {
    if (opened.has(crate.id)) continue;
    const d = Math.hypot(crate.x - x, crate.z - z);
    if (d < bestDist) {
      best = crate;
      bestDist = d;
    }
  }
  return best ? { crate: best, distance: bestDist } : undefined;
}
