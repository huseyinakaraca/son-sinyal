import { wrapAngle, type Pose } from './drive';
import { DEFAULT_SEED, WORLD_LIMIT } from '../world/terrain';
import { CARGO_CAPACITY, EXPANDED_CAPACITY, FULL, RESOURCE_ID_LIMIT, cargoSize, createSupplies, type SupplyState } from './supplies';
import { RELAYS } from '../world/obstacles';
import { LORE_LOGS, STRUCTURE_IDS } from '../world/structures';
import { ENEMY_SPAWNS } from './combatConfig';
import { DAY_TICKS, START_TICK } from './clock';
import { MAX_UPGRADE_LEVEL, cargoCapacityFor, defaultModules, defaultUpgrades, maxDurabilityFor, maxEnergyFor, MODULE_SPECS, UPGRADE_TRACKS } from './upgrades';
import { seedSeenForProgress } from './radio';

const SLOT = 'son-sinyal:checkpoint';

interface SaveData extends Pose {
  version: 4;
  tick: number;
  seed: number;
  supplies: SupplyState;
  waypoint: { x: number; z: number } | null;
}

type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readCheckpoint(storage: SaveStorage | undefined): SaveData {
  const start: SaveData = { version: 4, tick: START_TICK, seed: DEFAULT_SEED, x: 0, z: 0, yaw: 0, supplies: createSupplies(), waypoint: null };
  try {
    const raw = storage?.getItem(SLOT);
    if (!raw) return start;

    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== 'object' || saved === null) return start;

    const {
      version, seed, x, z, yaw, energy, durability, collected, discovered, repaired, spent, upgraded,
      earned, defeated, defenseRewarded, discoveredSites, terminalRead, wreckSalvaged, mineHarvested, explorationRewarded,
      upgrades: savedUpgrades, modules: savedModules,
      kristalSolved, karaCoreFound, kuzeySynced, signalSent, sideRewards, achievements, openedCrates, seenRadio, readLogs,
    } = saved as Partial<Pose & {
      version: number; seed: number; energy: unknown; durability: unknown;
      collected: unknown; discovered: unknown; repaired: unknown; spent: unknown; upgraded: unknown;
      earned: unknown; defeated: unknown; defenseRewarded: unknown;
      discoveredSites: unknown; terminalRead: unknown; wreckSalvaged: unknown; mineHarvested: unknown; explorationRewarded: unknown;
      upgrades: unknown; modules: unknown;
      kristalSolved: unknown; karaCoreFound: unknown; kuzeySynced: unknown; signalSent: unknown; sideRewards: unknown; achievements: unknown; openedCrates: unknown; seenRadio: unknown; readLogs: unknown;
    }>;
    if ((version !== 1 && version !== 2 && version !== 3 && version !== 4) || typeof seed !== 'number' || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffff_ffff) return start;
    if (typeof x !== 'number' || !Number.isFinite(x) || Math.abs(x) > WORLD_LIMIT) return start;
    if (typeof z !== 'number' || !Number.isFinite(z) || Math.abs(z) > WORLD_LIMIT) return start;
    if (typeof yaw !== 'number' || !Number.isFinite(yaw)) return start;

    const ids = new Set<number>();
    const restored = new Set<unknown>(version >= 3 && Array.isArray(repaired) ? repaired : []);
    const validRelays = RELAYS.filter(relay => restored.has(relay.id)).map(relay => relay.id);
    const parsedUpgrades = defaultUpgrades();
    if (version === 4 && savedUpgrades && typeof savedUpgrades === 'object') {
      for (const spec of UPGRADE_TRACKS) {
        const val = (savedUpgrades as Record<string, unknown>)[spec.key];
        if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= MAX_UPGRADE_LEVEL) {
          parsedUpgrades[spec.key] = val;
        }
      }
    }
    const expanded = version === 4 && (upgraded === true || parsedUpgrades.cargo >= 1);
    if (expanded && parsedUpgrades.cargo < 1) parsedUpgrades.cargo = 1;
    const parsedModules = defaultModules();
    if (version === 4 && savedModules && typeof savedModules === 'object') {
      for (const spec of MODULE_SPECS) {
        parsedModules[spec.key] = (savedModules as Record<string, unknown>)[spec.key] === true;
      }
    }
    const capacity = expanded ? Math.max(EXPANDED_CAPACITY, cargoCapacityFor(parsedUpgrades)) : CARGO_CAPACITY;
    const costs = version === 4 ? spent : [0, 0, 0];
    if (!Array.isArray(costs) || costs.length !== 3 || !costs.every(n => Number.isSafeInteger(n) && n >= 0 && n <= RESOURCE_ID_LIMIT)) return start;
    const gains = version === 4 && earned !== undefined ? earned : [0, 0, 0];
    if (!Array.isArray(gains) || gains.length !== 3 || !gains.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 200)) return start;
    const maxIds = capacity + validRelays.length * 2 + costs[0] + costs[1] + costs[2];
    if (version >= 2 && Array.isArray(collected)) {
      for (const id of collected) {
        if (Number.isSafeInteger(id) && id >= 0 && id < RESOURCE_ID_LIMIT) ids.add(id);
        if (ids.size === maxIds) break;
      }
    }
    const maxE = maxEnergyFor(parsedUpgrades, parsedModules);
    const maxD = maxDurabilityFor(parsedUpgrades);
    const supplies = version === 1 ? createSupplies()
      : createSupplies(readLevel(energy, maxE), readLevel(durability, maxD), ids, validRelays, version >= 3 && discovered === true);
    supplies.upgrades = parsedUpgrades;
    supplies.modules = parsedModules;
    if (costs[2] < (expanded ? 2 : 0)) return start;
    supplies.upgraded = expanded;
    for (const [kind, gain] of gains.entries()) {
      supplies.earned[kind] = gain;
      supplies.cargo[kind] += gain;
    }
    for (const [kind, cost] of costs.entries()) {
      if (cost > supplies.cargo[kind]) return start;
      supplies.spent[kind] = cost;
      supplies.cargo[kind] -= cost;
    }
    if (cargoSize(supplies) > capacity) return start;
    if (version === 4 && Array.isArray(defeated)) {
      const defeatedSet = new Set<unknown>(defeated);
      for (const spawn of ENEMY_SPAWNS) {
        if (defeatedSet.has(spawn.id)) supplies.defeated.add(spawn.id);
      }
    }
    supplies.defenseRewarded = version === 4 && defenseRewarded === true;
    if (version === 4 && Array.isArray(discoveredSites)) {
      const siteSet = new Set<unknown>(discoveredSites);
      for (const id of STRUCTURE_IDS) {
        if (siteSet.has(id)) supplies.discoveredSites.add(id);
      }
    }
    supplies.terminalRead = version === 4 && terminalRead === true;
    supplies.wreckSalvaged = version === 4 && wreckSalvaged === true;
    supplies.mineHarvested = version === 4 && mineHarvested === true;
    supplies.explorationRewarded = version === 4 && explorationRewarded === true;
    supplies.kristalSolved = version === 4 && kristalSolved === true;
    supplies.karaCoreFound = version === 4 && karaCoreFound === true;
    supplies.kuzeySynced = version === 4 && kuzeySynced === true;
    supplies.signalSent = version === 4 && signalSent === true;
    if (version === 4 && Array.isArray(sideRewards)) {
      for (const id of sideRewards) if (typeof id === 'string') supplies.sideRewards.add(id);
    }
    if (version === 4 && Array.isArray(achievements)) {
      for (const id of achievements) if (typeof id === 'string') supplies.achievements.add(id);
    }
    if (version === 4 && Array.isArray(openedCrates)) {
      for (const id of openedCrates) if (typeof id === 'string') supplies.openedCrates.add(id);
    }
    if (version === 4 && Array.isArray(seenRadio)) {
      for (const id of seenRadio) if (typeof id === 'string') supplies.seenRadio.add(id);
    } else {
      seedSeenForProgress(supplies);
    }
    if (version === 4 && Array.isArray(readLogs)) {
      for (const idx of readLogs) {
        if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < LORE_LOGS.length) {
          supplies.readLogs.add(idx);
        }
      }
    } else if (supplies.terminalRead) {
      // Legacy v4 saves recorded terminalRead without per-log indices.
      supplies.readLogs.add(0);
    }
    supplies.terminalRead = supplies.terminalRead || supplies.readLogs.size > 0;
    const { tick, waypoint: savedWp } = saved as Partial<SaveData>;
    const time = version === 4 && typeof tick === 'number' && Number.isInteger(tick) && tick >= 0 && tick < DAY_TICKS ? tick : START_TICK;
    let waypoint: { x: number; z: number } | null = null;
    if (
      version === 4 &&
      savedWp &&
      typeof savedWp === 'object' &&
      typeof savedWp.x === 'number' && Number.isFinite(savedWp.x) && Math.abs(savedWp.x) <= WORLD_LIMIT &&
      typeof savedWp.z === 'number' && Number.isFinite(savedWp.z) && Math.abs(savedWp.z) <= WORLD_LIMIT
    ) {
      waypoint = { x: savedWp.x, z: savedWp.z };
    }
    return { version: 4, tick: time, seed, x, z, yaw: wrapAngle(yaw), supplies, waypoint };
  } catch {
    return start;
  }
}

export function hasCheckpoint(storage: Pick<Storage, 'getItem'> | undefined): boolean {
  try {
    const raw = storage?.getItem(SLOT);
    if (!raw) return false;
    const saved: unknown = JSON.parse(raw);
    return typeof saved === 'object' && saved !== null && [1, 2, 3, 4].includes((saved as { version?: number }).version as number);
  } catch {
    return false;
  }
}

export function clearCheckpoint(storage: Pick<Storage, 'removeItem'> | undefined): void {
  try {
    storage?.removeItem(SLOT);
  } catch {
    // A blocked store has nothing to clear.
  }
}

function readLevel(value: unknown, cap = FULL): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(cap, Math.max(0, value)) : FULL;
}

export function writeCheckpoint(storage: SaveStorage | undefined, seed: number, pose: Pose, supplies: SupplyState, tick = START_TICK, waypoint: { x: number; z: number } | null = null): void {
  const { x, z, yaw } = pose;
  try {
    const { energy, durability, collected, discovered, repaired } = supplies;
    storage?.setItem(SLOT, JSON.stringify({
      version: 4, seed, x, z, yaw, energy, durability, collected: [...collected], discovered, repaired: [...repaired],
      spent: supplies.spent, upgraded: supplies.upgraded, tick, waypoint,
      earned: supplies.earned, defeated: [...supplies.defeated], defenseRewarded: supplies.defenseRewarded,
      discoveredSites: [...supplies.discoveredSites],
      terminalRead: supplies.terminalRead,
      wreckSalvaged: supplies.wreckSalvaged,
      mineHarvested: supplies.mineHarvested,
      explorationRewarded: supplies.explorationRewarded,
      upgrades: supplies.upgrades,
      modules: supplies.modules,
      kristalSolved: supplies.kristalSolved,
      karaCoreFound: supplies.karaCoreFound,
      kuzeySynced: supplies.kuzeySynced,
      signalSent: supplies.signalSent,
      sideRewards: [...supplies.sideRewards],
      achievements: [...supplies.achievements],
      openedCrates: [...supplies.openedCrates],
      seenRadio: [...supplies.seenRadio],
      readLogs: [...supplies.readLogs],
    }));
  } catch {
    // Private browsing and quota limits must not interrupt driving.
  }
}
