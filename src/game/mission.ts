import { RELAYS, type Relay } from '../world/obstacles';
import { CRATE_INTERACT_RANGE, nearestUnopenedCrate } from '../world/crates';
import { LORE_LOGS, structuresForSeed, type Structure, type StructureKind } from '../world/structures';
import { DEFENSE_MISSION, ENEMY_SPAWNS } from './combatConfig';
import type { Pose } from './drive';
import { cargoCapacity, cargoSize, grantResource, type SupplyState } from './supplies';

export const REPAIR_RANGE = 9;
export const DISCOVERY_RANGE = 25;

export function distanceTo(pose: Pose, relay: Relay): number {
  return Math.hypot(relay.x - pose.x, relay.z - pose.z);
}

export function bearingTo(pose: Pose, relay: Relay): number {
  return (Math.round(Math.atan2(relay.x - pose.x, pose.z - relay.z) * 180 / Math.PI) + 360) % 360;
}

export function nearestRelay(pose: Pose, state: SupplyState): Relay | undefined {
  let nearest: Relay | undefined;
  let best = Infinity;
  for (const relay of RELAYS) {
    if (state.repaired.has(relay.id)) continue;
    const distance = distanceTo(pose, relay);
    if (distance < best) {
      nearest = relay;
      best = distance;
    }
  }
  return nearest;
}

export function discoverRelay(pose: Pose, state: SupplyState): boolean {
  if (state.discovered || !RELAYS.some(relay => distanceTo(pose, relay) <= DISCOVERY_RANGE)) return false;
  state.discovered = true;
  return true;
}

export function repairRelay(pose: Pose, state: SupplyState): boolean {
  const target = nearestRelay(pose, state);
  if (!target || distanceTo(pose, target) > REPAIR_RANGE || state.cargo[0] < 1 || state.cargo[2] < 1) return false;
  state.cargo[0]--;
  state.cargo[2]--;
  state.repaired.add(target.id);
  state.discovered = true;
  return true;
}

export function isDefenseUnlocked(state: SupplyState): boolean {
  return state.repaired.size === RELAYS.length;
}

export function defenseProgress(state: SupplyState): {
  scouts: number;
  guardians: number;
  scoutsTarget: number;
  guardiansTarget: number;
  complete: boolean;
} {
  let scouts = 0;
  let guardians = 0;
  for (const spawn of ENEMY_SPAWNS) {
    if (!state.defeated.has(spawn.id)) continue;
    if (spawn.kind === 'scout') scouts++;
    else guardians++;
  }
  const scoutsTarget = DEFENSE_MISSION.scouts;
  const guardiansTarget = DEFENSE_MISSION.guardians;
  return {
    scouts,
    guardians,
    scoutsTarget,
    guardiansTarget,
    complete: scouts >= scoutsTarget && guardians >= guardiansTarget,
  };
}

export function claimDefenseReward(state: SupplyState): number[] | undefined {
  if (!isDefenseUnlocked(state) || state.defenseRewarded || !defenseProgress(state).complete) return;
  state.defenseRewarded = true;
  return DEFENSE_MISSION.reward.map((amount, kind) => grantResource(state, kind, amount));
}

export const EXPLORATION_REWARD = [3, 3, 2] as const;

export function discoverNearbyStructure(pose: Pose, state: SupplyState, seed: number): Structure | undefined {
  for (const s of structuresForSeed(seed)) {
    if (state.discoveredSites.has(s.id)) continue;
    if (Math.hypot(s.x - pose.x, s.z - pose.z) <= s.discoverRange) {
      state.discoveredSites.add(s.id);
      return s;
    }
  }
}

export function nearestStructure(pose: Pose, seed: number): { structure: Structure; distance: number } {
  const sites = structuresForSeed(seed);
  let best = sites[0];
  let bestDist = Infinity;
  for (const s of sites) {
    const d = Math.hypot(s.x - pose.x, s.z - pose.z);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { structure: best, distance: bestDist };
}

export function isExplorationUnlocked(state: SupplyState): boolean {
  return state.defenseRewarded === true;
}

export function explorationProgress(state: SupplyState): {
  step: number;
  completedSteps: number;
  targetId: string;
  label: string;
  complete: boolean;
} {
  if (!state.terminalRead) {
    return { step: 1, completedSteps: 0, targetId: 'arastirma-1', label: 'Araştırma üssünü keşfet', complete: false };
  }
  if (!state.wreckSalvaged) {
    return { step: 2, completedSteps: 1, targetId: 'enkaz-1', label: 'Enkazdan veri modülünü al', complete: false };
  }
  if (!state.mineHarvested) {
    return { step: 3, completedSteps: 2, targetId: 'maden-1', label: 'Madenden kaynak topla', complete: false };
  }
  if (!state.explorationRewarded) {
    return { step: 4, completedSteps: 3, targetId: 'servis-1', label: 'Servis istasyonuna ulaş', complete: false };
  }
  return { step: 4, completedSteps: 4, targetId: 'servis-1', label: 'Görev tamamlandı', complete: true };
}

export function isAtServiceStation(pose: Pose, seed: number): boolean {
  const station = structuresForSeed(seed).find(s => s.kind === 'station');
  return station !== undefined && Math.hypot(station.x - pose.x, station.z - pose.z) <= station.interactRange;
}

export function completeExplorationMission(pose: Pose, state: SupplyState, seed: number): number[] | undefined {
  if (!isExplorationUnlocked(state) || state.explorationRewarded) return;
  if (!state.terminalRead || !state.wreckSalvaged || !state.mineHarvested) return;
  const station = structuresForSeed(seed).find(s => s.id === 'servis-1');
  if (!station || Math.hypot(station.x - pose.x, station.z - pose.z) > station.interactRange) return;
  if (cargoSize(state) >= cargoCapacity(state)) return;
  state.discoveredSites.add(station.id);
  state.explorationRewarded = true;
  return EXPLORATION_REWARD.map((amount, kind) => grantResource(state, kind, amount));
}

export function terminalButtonLabel(readCount: number, total = LORE_LOGS.length): string | null {
  if (readCount >= total) return null;
  if (readCount <= 0) return `Terminali oku (0/${total})`;
  if (readCount === total - 1) return `Son kaydı oku (${readCount}/${total})`;
  return `Sonraki kaydı oku (${readCount}/${total})`;
}

export function archivedLoreIndices(state: SupplyState): number[] {
  const archived = new Set<number>();
  for (const idx of state.readLogs) {
    if (Number.isInteger(idx) && idx >= 0 && idx < LORE_LOGS.length) archived.add(idx);
  }
  if (state.terminalRead && state.readLogs.size === 0) archived.add(0);
  if (state.wreckSalvaged) archived.add(2);
  if (state.kristalSolved) archived.add(3);
  if (state.karaCoreFound) archived.add(4);
  if (state.kuzeySynced) {
    archived.add(5);
    archived.add(6);
  }
  if (state.signalSent) archived.add(7);
  return [...archived].sort((a, b) => a - b);
}

export function interactWithStructure(
  pose: Pose,
  state: SupplyState,
  seed: number,
  _logIndex = 0,
): {
  kind: StructureKind;
  structure: Structure;
  message: string;
  logNum?: number;
  nextLogIndex?: number;
  allLogsRead?: boolean;
  justCompletedAll?: boolean;
  openMaintenance?: boolean;
  completedExploration?: boolean;
  finaleTriggered?: boolean;
} | undefined {
  const { structure, distance } = nearestStructure(pose, seed);
  if (distance > structure.interactRange) return;
  state.discoveredSites.add(structure.id);

  if (structure.kind === 'research') {
    let nextIdx = -1;
    for (let i = 0; i < LORE_LOGS.length; i++) {
      if (!state.readLogs.has(i)) {
        nextIdx = i;
        break;
      }
    }
    if (nextIdx === -1) {
      return {
        kind: 'research',
        structure,
        message: `Tüm kayıtlar arşivlendi · ${LORE_LOGS.length}/${LORE_LOGS.length}`,
        allLogsRead: true,
      };
    }
    state.readLogs.add(nextIdx);
    state.terminalRead = true;
    const justCompletedAll = state.readLogs.size >= LORE_LOGS.length;
    return {
      kind: 'research',
      structure,
      message: LORE_LOGS[nextIdx],
      logNum: nextIdx + 1,
      nextLogIndex: state.readLogs.size,
      allLogsRead: false,
      justCompletedAll,
    };
  }
  if (structure.kind === 'wreck') {
    if (state.wreckSalvaged) {
      return { kind: 'wreck', structure, message: 'Veri modülü zaten alındı' };
    }
    state.wreckSalvaged = true;
    const addedMetal = grantResource(state, 0, 1);
    const addedElec = grantResource(state, 2, 2);
    const total = addedMetal + addedElec;
    const msg = total > 0
      ? `Veri modülü alındı · +${addedMetal} metal, +${addedElec} elektronik`
      : 'Veri modülü alındı · Envanter dolu';
    return { kind: 'wreck', structure, message: msg };
  }
  if (structure.kind === 'mine') {
    if (state.mineHarvested) {
      return { kind: 'mine', structure, message: 'Maden rezervi zaten toplandı' };
    }
    state.mineHarvested = true;
    const addedMetal = grantResource(state, 0, 2);
    const addedCrystal = grantResource(state, 1, 2);
    const total = addedMetal + addedCrystal;
    const msg = total > 0
      ? `Kaynak çıkarıldı · +${addedMetal} metal, +${addedCrystal} kristal`
      : 'Maden kaydı tamam · Envanter dolu';
    return { kind: 'mine', structure, message: msg };
  }
  if (structure.kind === 'crystalLab') {
    if (state.kristalSolved) return { kind: 'crystalLab', structure, message: 'Kristal enerjisi zaten dengelendi' };
    if (state.energy < 15) {
      return { kind: 'crystalLab', structure, message: 'Reaktör için en az 15 enerji aktarımı gerekli!' };
    }
    state.energy = Math.max(0, state.energy - 15);
    state.kristalSolved = true;
    const g = grantResource(state, 1, 4);
    return { kind: 'crystalLab', structure, message: g > 0 ? `15 enerji aktarıldı · Reaktör dengeli (+${g} kristal)` : 'Reaktör dengelendi' };
  }
  if (structure.kind === 'lavaCore') {
    if (state.karaCoreFound) return { kind: 'lavaCore', structure, message: 'Güç çekirdeği zaten alındı' };
    state.karaCoreFound = true;
    const gm = grantResource(state, 0, 4);
    const ge = grantResource(state, 2, 3);
    return { kind: 'lavaCore', structure, message: gm + ge > 0 ? `Güç çekirdeği çıkarıldı · +${gm} metal, +${ge} elektronik` : 'Güç çekirdeği alındı' };
  }
  if (structure.kind === 'northStation') {
    if (state.kuzeySynced) return { kind: 'northStation', structure, message: 'Kuzey verisi zaten senkronlandı' };
    state.kuzeySynced = true;
    state.discoveredSites.add('sinyal-merkezi');
    const ge = grantResource(state, 2, 4);
    return { kind: 'northStation', structure, message: ge > 0 ? `Sinyal Merkezi konumu açıldı · +${ge} elektronik` : 'Sinyal Merkezi konumu açıldı' };
  }
  if (structure.kind === 'signalCenter') {
    if (state.signalSent) return { kind: 'signalCenter', structure, message: 'Son sinyal zaten gönderildi' };
    if (!state.defeated.has('boss-1')) {
      return { kind: 'signalCenter', structure, message: 'Önce Final Muhafızını etkisiz hale getir!' };
    }
    state.signalSent = true;
    return { kind: 'signalCenter', structure, message: 'Son iletişim sinyali gönderildi!', finaleTriggered: true };
  }
  const reward = completeExplorationMission(pose, state, seed);
  return {
    kind: 'station',
    structure,
    message: reward ? 'Keşif görevi tamamlandı · Ödül alındı' : 'Servis istasyonu hazır',
    openMaintenance: !reward,
    completedExploration: Boolean(reward),
  };
}

export function openNearbyCrate(
  pose: Pose,
  state: SupplyState,
  seed: number,
): { id: string; x: number; y: number; z: number; added: number[]; full: boolean } | undefined {
  const hit = nearestUnopenedCrate(pose.x, pose.z, seed, state.openedCrates);
  if (!hit || hit.distance > CRATE_INTERACT_RANGE) return;
  const { crate } = hit;
  const added = [0, 0, 0];
  let total = 0;
  for (const kind of crate.loot) {
    const got = grantResource(state, kind, 1);
    added[kind] += got;
    total += got;
  }
  if (total === 0) {
    return { id: crate.id, x: crate.x, y: crate.y, z: crate.z, added, full: true };
  }
  state.openedCrates.add(crate.id);
  return { id: crate.id, x: crate.x, y: crate.y, z: crate.z, added, full: false };
}
