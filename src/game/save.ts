import { wrapAngle, type Pose } from './drive';
import { DEFAULT_SEED, WORLD_LIMIT } from '../world/terrain';
import { CARGO_CAPACITY, FULL, RESOURCE_ID_LIMIT, createSupplies, type SupplyState } from './supplies';
import { RELAYS } from '../world/obstacles';

const SLOT = 'son-sinyal:checkpoint';

interface SaveData extends Pose {
  version: 3;
  seed: number;
  supplies: SupplyState;
}

type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readCheckpoint(storage: SaveStorage | undefined): SaveData {
  const start: SaveData = { version: 3, seed: DEFAULT_SEED, x: 0, z: 0, yaw: 0, supplies: createSupplies() };
  try {
    const raw = storage?.getItem(SLOT);
    if (!raw) return start;

    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== 'object' || saved === null) return start;

    const { version, seed, x, z, yaw, energy, durability, collected, discovered, repaired } = saved as
      Partial<Pose & { version: number; seed: number; energy: unknown; durability: unknown;
        collected: unknown; discovered: unknown; repaired: unknown }>;
    if ((version !== 1 && version !== 2 && version !== 3) || typeof seed !== 'number' || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffff_ffff) return start;
    if (typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > WORLD_LIMIT) return start;
    if (typeof z !== 'number' || !Number.isFinite(z) || Math.abs(z) > WORLD_LIMIT) return start;
    if (typeof yaw !== 'number' || !Number.isFinite(yaw)) return start;

    const ids = new Set<number>();
    const restored = new Set<unknown>(version === 3 && Array.isArray(repaired) ? repaired : []);
    const validRelays = RELAYS.filter(relay => restored.has(relay.id)).map(relay => relay.id);
    if (version >= 2 && Array.isArray(collected)) {
      for (const id of collected) {
        if (Number.isSafeInteger(id) && id >= 0 && id < RESOURCE_ID_LIMIT) ids.add(id);
        if (ids.size === CARGO_CAPACITY + validRelays.length * 2) break;
      }
    }
    const supplies = version === 1 ? createSupplies()
      : createSupplies(readLevel(energy), readLevel(durability), ids, validRelays, version === 3 && discovered === true);
    if (ids.size > CARGO_CAPACITY + supplies.repaired.size * 2) return start;
    return { version: 3, seed, x, z, yaw: wrapAngle(yaw), supplies };
  } catch {
    return start;
  }
}

function readLevel(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(FULL, Math.max(0, value)) : FULL;
}

export function writeCheckpoint(storage: SaveStorage | undefined, seed: number, pose: Pose, supplies: SupplyState): void {
  const { x, z, yaw } = pose;
  try {
    const { energy, durability, collected, discovered, repaired } = supplies;
    storage?.setItem(SLOT, JSON.stringify({
      version: 3, seed, x, z, yaw, energy, durability, collected: [...collected], discovered, repaired: [...repaired],
    }));
  } catch {
    // Private browsing and quota limits must not interrupt driving.
  }
}
