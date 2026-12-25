import { CHUNK_SIZE, DEFAULT_SEED, WORLD_LIMIT, chunkCoordinate, coordinateRandom } from '../world/terrain';
import { RELAYS, rocksInChunk } from '../world/obstacles';
import { isNearStructure } from '../world/structures';
import { biomeAt } from '../world/biomes';
import type { DriveInput, Pose } from './drive';
import type { ChargeSource } from './energy';
import { ENERGY_CONFIG } from './energyConfig';
import {
  cargoCapacityFor, defaultModules, defaultUpgrades, maxDurabilityFor, maxEnergyFor,
  MODULE_SPECS, UPGRADE_TRACKS, MAX_UPGRADE_LEVEL,
  type InstalledModules, type ModuleKey, type UpgradeKey, type UpgradeLevels,
} from './upgrades';

export const RESOURCE_NAMES = ['Metal', 'Enerji kristali', 'Elektronik parça'] as const;
export const RESOURCE_HINTS = [
  'Kızıl Düzlük yolu, enkazlar ve Kara Vadi',
  'Kristal Havzası ve maden tesisi',
  'Enkazlar, erzak kasaları ve Donmuş Kuzey',
] as const;
export const CARGO_CAPACITY = 18;
export const EXPANDED_CAPACITY = 24;
export const FULL = 100;
const WORLD_CHUNKS = WORLD_LIMIT / CHUNK_SIZE;
const CHUNK_COLUMNS = WORLD_CHUNKS * 2;
export const RESOURCE_ID_LIMIT = CHUNK_COLUMNS ** 2 * RESOURCE_NAMES.length;

export interface SupplyState {
  energy: number;
  durability: number;
  collected: Set<number>;
  cargo: number[];
  repaired: Set<string>;
  discovered: boolean;
  upgraded: boolean;
  spent: number[];
  earned: number[];
  defeated: Set<string>;
  defenseRewarded: boolean;
  discoveredSites: Set<string>;
  terminalRead: boolean;
  wreckSalvaged: boolean;
  mineHarvested: boolean;
  explorationRewarded: boolean;
  upgrades: UpgradeLevels;
  modules: InstalledModules;
  kristalSolved: boolean;
  karaCoreFound: boolean;
  kuzeySynced: boolean;
  signalSent: boolean;
  sideRewards: Set<string>;
  achievements: Set<string>;
  openedCrates: Set<string>;
  seenRadio: Set<string>;
  readLogs: Set<number>;
}

export interface Resource {
  id: number;
  kind: number;
  x: number;
  z: number;
}

export function resourceKindForId(id: number, seed = DEFAULT_SEED): number {
  const slot = id % RESOURCE_NAMES.length;
  const chunkIndex = Math.floor(id / RESOURCE_NAMES.length);
  const cx = (chunkIndex % CHUNK_COLUMNS) - WORLD_CHUNKS;
  const cz = Math.floor(chunkIndex / CHUNK_COLUMNS) - WORLD_CHUNKS;
  if (Math.abs(cx) > 16 || Math.abs(cz) > 16 || (cx === 0 && cz === -1)) return slot;
  const b = biomeAt((cx + 0.5) * CHUNK_SIZE, (cz + 0.5) * CHUNK_SIZE, seed);
  if (b === 'kristal' && slot === 0) return 1;
  if (b === 'kara' && slot === 1) return 0;
  if (b === 'kuzey' && slot === 0) return 2;
  return slot;
}

export function createSupplies(
  energy = FULL,
  durability = FULL,
  collected: Iterable<number> = [],
  repaired: Iterable<string> = [],
  discovered = false,
  seed = DEFAULT_SEED,
  earned: readonly number[] = [0, 0, 0],
): SupplyState {
  const cargo = RESOURCE_NAMES.map(() => 0);
  const ids = new Set(collected);
  for (const id of ids) cargo[resourceKindForId(id, seed)]++;
  const initialEarned = [earned[0] ?? 0, earned[1] ?? 0, earned[2] ?? 0];
  for (let kind = 0; kind < RESOURCE_NAMES.length; kind++) cargo[kind] += initialEarned[kind];
  const restored = new Set<string>();
  for (const id of repaired) {
    if (!RELAYS.some(relay => relay.id === id) || restored.has(id) || !cargo[0] || !cargo[2]) continue;
    restored.add(id);
    cargo[0]--;
    cargo[2]--;
  }
  return { energy, durability, collected: ids, cargo, repaired: restored, discovered: discovered || restored.size > 0,
    upgraded: false, spent: [0, 0, 0], earned: initialEarned, defeated: new Set(), defenseRewarded: false,
    discoveredSites: new Set(), terminalRead: false, wreckSalvaged: false, mineHarvested: false, explorationRewarded: false,
    upgrades: defaultUpgrades(), modules: defaultModules(),
    kristalSolved: false, karaCoreFound: false, kuzeySynced: false, signalSent: false,
    sideRewards: new Set(), achievements: new Set(), openedCrates: new Set(), seenRadio: new Set(), readLogs: new Set() };
}

export function grantResource(state: SupplyState, kind: number, amount = 1): number {
  if (kind < 0 || kind >= RESOURCE_NAMES.length || amount <= 0) return 0;
  const free = Math.max(0, cargoCapacity(state) - cargoSize(state));
  const added = Math.min(free, Math.floor(amount));
  if (added > 0) {
    state.cargo[kind] += added;
    state.earned[kind] += added;
  }
  return added;
}

export function discardResource(state: SupplyState, kind: number, amount: number): number {
  if (!Number.isInteger(kind) || kind < 0 || kind >= RESOURCE_NAMES.length) return 0;
  if (!Number.isFinite(amount)) return 0;
  const requested = Math.floor(amount);
  if (requested <= 0) return 0;
  const available = Math.max(0, state.cargo[kind] ?? 0);
  const removed = Math.min(available, requested);
  if (removed > 0) {
    state.cargo[kind] = available - removed;
    state.spent[kind] += removed;
  }
  return removed;
}

export function capacityPercent(current: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, Math.ceil((current / max) * 100)));
}

export function recoverRoverSupplies(state: SupplyState): void {
  state.durability = Math.max(state.durability, ENERGY_CONFIG.recoveryDurability);
  state.energy = Math.max(state.energy, ENERGY_CONFIG.recoveryEnergy);
}

export function cargoCapacity(state: SupplyState): number {
  const levelCap = cargoCapacityFor(state.upgrades);
  return state.upgraded && levelCap < EXPANDED_CAPACITY ? EXPANDED_CAPACITY : levelCap;
}

export function purchaseUpgrade(state: SupplyState, key: UpgradeKey): string {
  const spec = UPGRADE_TRACKS.find(t => t.key === key);
  if (!spec) return 'Geçersiz yükseltme';
  const current = state.upgrades[key];
  if (current >= MAX_UPGRADE_LEVEL) return 'Maksimum seviyede.';
  const cost = spec.costs[current];
  const missing: string[] = [];
  cost.forEach((amount, kind) => {
    const deficit = amount - state.cargo[kind];
    if (deficit > 0) missing.push(`${deficit} ${RESOURCE_NAMES[kind].toLowerCase()}`);
  });
  if (missing.length) return 'Eksik malzeme · ' + missing.join(', ');
  cost.forEach((amount, kind) => {
    state.cargo[kind] -= amount;
    state.spent[kind] += amount;
  });
  state.upgrades[key] = current + 1;
  if (key === 'cargo') state.upgraded = true;
  if (key === 'battery') state.energy = Math.min(maxEnergyFor(state.upgrades, state.modules), state.energy + 25);
  if (key === 'armor') state.durability = Math.min(maxDurabilityFor(state.upgrades), state.durability + 25);
  return '';
}

export function purchaseModule(state: SupplyState, key: ModuleKey): string {
  const spec = MODULE_SPECS.find(m => m.key === key);
  if (!spec) return 'Geçersiz modül';
  if (state.modules[key]) return 'Modül zaten takılı.';
  const missing: string[] = [];
  spec.cost.forEach((amount, kind) => {
    const deficit = amount - state.cargo[kind];
    if (deficit > 0) missing.push(`${deficit} ${RESOURCE_NAMES[kind].toLowerCase()}`);
  });
  if (missing.length) return 'Eksik malzeme · ' + missing.join(', ');
  spec.cost.forEach((amount, kind) => {
    state.cargo[kind] -= amount;
    state.spent[kind] += amount;
  });
  state.modules[key] = true;
  if (key === 'auxBattery') state.energy = Math.min(maxEnergyFor(state.upgrades, state.modules), state.energy + 35);
  return '';
}

export const SERVICES = [
  { name: 'Zırh +25', cost: [2, 0, 0] },
  { name: `Enerji +${ENERGY_CONFIG.crystalGain}`, cost: [0, 1, 0] },
  { name: 'Kargo 18 → 24', cost: [4, 0, 2] },
] as const;

export function maintain(state: SupplyState, action: number): string {
  const service = SERVICES[action];
  if (!service) return 'Geçersiz işlem';
  if (action === 0 && state.durability >= maxDurabilityFor(state.upgrades) - 0.5) return 'Zırh zaten tam.';
  if (action === 1 && state.energy >= maxEnergyFor(state.upgrades, state.modules) - 0.5) return 'Enerji zaten dolu.';
  if (action === 2 && state.upgraded) return 'Kargo zaten yükseltildi.';
  const missing: string[] = [];
  service.cost.forEach((amount, kind) => {
    const deficit = amount - state.cargo[kind];
    if (deficit > 0) missing.push(`${deficit} ${RESOURCE_NAMES[kind].toLowerCase()}`);
  });
  if (missing.length) return 'Eksik malzeme · ' + missing.join(', ');
  service.cost.forEach((amount, kind) => {
    state.cargo[kind] -= amount;
    state.spent[kind] += amount;
  });
  if (action === 0) state.durability = Math.min(maxDurabilityFor(state.upgrades), state.durability + 25);
  if (action === 1) state.energy = Math.min(maxEnergyFor(state.upgrades, state.modules), state.energy + ENERGY_CONFIG.crystalGain);
  if (action === 2) {
    state.upgraded = true;
    state.upgrades.cargo = Math.max(state.upgrades.cargo, 1);
  }
  return '';
}

export function cargoSize(state: SupplyState): number {
  return state.cargo[0] + state.cargo[1] + state.cargo[2];
}

// A full v0.2 hold can contain only crystals. Return one surplus item to its site.
export function makeRoom(state: SupplyState, sites: readonly Resource[], pose: Pose, seed = DEFAULT_SEED): number | undefined {
  if (cargoSize(state) < cargoCapacity(state) || (state.cargo[0] && state.cargo[2])) return;
  const kind = state.cargo[1] ? 1 : state.cargo[0] ? 0 : 2;
  for (const id of state.collected) {
    if (resourceKindForId(id, seed) !== kind) continue;
    if (sites.some(site => site.id === id && Math.hypot(site.x - pose.x, site.z - pose.z) <= 2.4)) continue;
    state.collected.delete(id);
    state.cargo[kind]--;
    return kind;
  }
}

export function drivePower(state: SupplyState, drive: DriveInput, output: DriveInput): void {
  const available = Math.min(1, Math.max(0, state.energy / 4));
  const durabilityRatio = Math.min(1, Math.max(0, state.durability / maxDurabilityFor(state.upgrades)));
  const motor = 0.3 + 0.7 * durabilityRatio;
  output.throttle = drive.throttle * available * motor;
  output.steer = drive.steer;
}

export function stepSupplies(
  state: SupplyState,
  throttle: number,
  impact: number,
  dt: number,
  sunlight = true,
  speedRatio = 1,
  chargeSource: ChargeSource = 'none',
  drainMultiplier = 1,
): void {
  const maxE = maxEnergyFor(state.upgrades, state.modules);
  const maxD = maxDurabilityFor(state.upgrades);
  if (throttle !== 0) {
    const eco = ENERGY_CONFIG.ecoMinFactor + (1 - ENERGY_CONFIG.ecoMinFactor) * Math.max(0, Math.min(1, speedRatio));
    const energyRate = -(ENERGY_CONFIG.driveBaseDrain + ENERGY_CONFIG.driveThrottleDrain * Math.abs(throttle)) * eco * drainMultiplier;
    state.energy = Math.max(0, Math.min(maxE, state.energy + energyRate * dt));
  } else if (chargeSource === 'station') {
    state.energy = Math.min(maxE, state.energy + ENERGY_CONFIG.stationChargeRate * dt);
  } else if (sunlight) {
    state.energy = Math.min(maxE, state.energy + ENERGY_CONFIG.solarChargeRate * dt);
  } else if (chargeSource === 'relay' && state.energy < ENERGY_CONFIG.relayChargeCap) {
    state.energy = Math.min(Math.min(maxE, ENERGY_CONFIG.relayChargeCap), state.energy + ENERGY_CONFIG.relayChargeRate * dt);
  }
  if (impact > 3) state.durability = Math.max(0, Math.min(maxD, state.durability - (impact - 3) * 2.6));
}

export function collectNearby(state: SupplyState, sites: readonly Resource[], pose: Pose): Resource | undefined {
  if (cargoSize(state) >= cargoCapacity(state)) return;
  for (const site of sites) {
    const dx = site.x - pose.x;
    const dz = site.z - pose.z;
    if (dx * dx + dz * dz > 2.4 ** 2 || state.collected.has(site.id)) continue;
    state.collected.add(site.id);
    state.cargo[site.kind]++;
    return site;
  }
}

export class ResourceField {
  sites: readonly Resource[] = [];
  private chunkX = Infinity;
  private chunkZ = Infinity;

  constructor(private readonly seed: number) {}

  update(x: number, z: number): void {
    const chunkX = chunkCoordinate(x);
    const chunkZ = chunkCoordinate(z);
    if (chunkX === this.chunkX && chunkZ === this.chunkZ) return;
    this.chunkX = chunkX;
    this.chunkZ = chunkZ;
    const sites: Resource[] = [];
    for (let dz = -1; dz <= 1; dz++) {
      const cz = chunkZ + dz;
      if (cz < -WORLD_CHUNKS || cz >= WORLD_CHUNKS) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const cx = chunkX + dx;
        if (cx < -WORLD_CHUNKS || cx >= WORLD_CHUNKS) continue;
        this.addChunk(sites, cx, cz);
      }
    }
    this.sites = sites;
  }

  private addChunk(sites: Resource[], cx: number, cz: number): void {
    const firstId = ((cz + WORLD_CHUNKS) * CHUNK_COLUMNS + cx + WORLD_CHUNKS) * RESOURCE_NAMES.length;
    const rocks = rocksInChunk(cx, cz, this.seed);
    for (let kind = 0; kind < RESOURCE_NAMES.length; kind++) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const key = this.seed + 901 + kind * 91 + attempt * 5;
        const starter = cx === 0 && cz === -1 && attempt === 0;
        const x = starter ? 0.65 : cx * CHUNK_SIZE + 8 + 48 * coordinateRandom(cx, cz, key);
        const z = starter ? -12 - kind * 9 : cz * CHUNK_SIZE + 8 + 48 * coordinateRandom(cx, cz, key + 1);
        if (rocks.some(rock => Math.hypot(x - rock.x, z - rock.z) < rock.radius + 0.9)) continue;
        if (RELAYS.some(base => Math.abs(x - base.x) < base.halfWidth + 1 &&
            Math.abs(z - base.z) < base.halfDepth + 1)) continue;
        if (isNearStructure(x, z, this.seed, 0.5)) continue;
        const id = firstId + kind;
        sites.push({ x, z, id, kind: resourceKindForId(id, this.seed) });
        break;
      }
    }
  }
}
