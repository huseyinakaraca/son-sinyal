import { wrapAngle, type Pose } from './drive';
import { DEFAULT_SEED, WORLD_LIMIT } from '../world/terrain';

const SLOT = 'son-sinyal:checkpoint';

interface SaveData extends Pose {
  version: 1;
  seed: number;
}

type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readCheckpoint(storage: SaveStorage | undefined): SaveData {
  const start: SaveData = { version: 1, seed: DEFAULT_SEED, x: 0, z: 0, yaw: 0 };
  try {
    const raw = storage?.getItem(SLOT);
    if (!raw) return start;

    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== 'object' || saved === null) return start;

    const { version, seed, x, z, yaw } = saved as Partial<SaveData>;
    if (version !== 1 || typeof seed !== 'number' || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffff_ffff) return start;
    if (typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > WORLD_LIMIT) return start;
    if (typeof z !== 'number' || !Number.isFinite(z) || Math.abs(z) > WORLD_LIMIT) return start;
    if (typeof yaw !== 'number' || !Number.isFinite(yaw)) return start;

    return { version, seed, x, z, yaw: wrapAngle(yaw) };
  } catch {
    return start;
  }
}

export function writeCheckpoint(storage: SaveStorage | undefined, seed: number, pose: Pose): void {
  const { x, z, yaw } = pose;
  const save: SaveData = { version: 1, seed, x, z, yaw };
  try {
    storage?.setItem(SLOT, JSON.stringify(save));
  } catch {
    // Private browsing and quota limits must not interrupt driving.
  }
}
