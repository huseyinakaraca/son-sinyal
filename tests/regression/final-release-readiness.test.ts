import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { AudioManager } from '../../src/audio/audioManager';
import { DEFAULT_AUDIO_SETTINGS } from '../../src/audio/audioConfig';
import { isEnergyStranded } from '../../src/game/energy';
import { claimDefenseReward, completeExplorationMission, isExplorationUnlocked } from '../../src/game/mission';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { claimSideQuestReward } from '../../src/game/story';
import {
  ResourceField,
  cargoCapacity,
  cargoSize,
  collectNearby,
  createSupplies,
  drivePower,
  grantResource,
  maintain,
  resourceKindForId,
} from '../../src/game/supplies';
import { ResourceModels } from '../../src/render/resources';
import { RELAYS } from '../../src/world/obstacles';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('v0.19.0 final release readiness regressions', () => {
  it('P0-1: preserves biome-biased Kristal/Kara/Kuzey deposit kinds and never wipes saves when spent', () => {
    const field = new ResourceField(DEFAULT_SEED);
    field.update(360, 0); // Kristal Havzası
    const biased = field.sites.find(s => s.kind !== (s.id % 3));
    expect(biased).toBeDefined();
    expect(resourceKindForId(biased!.id, DEFAULT_SEED)).toBe(biased!.kind);

    const state = createSupplies(60, 100);
    const picked = collectNearby(state, [biased!], { x: biased!.x, z: biased!.z, yaw: 0 });
    expect(picked?.kind).toBe(biased!.kind);
    if (biased!.kind === 1) {
      expect(maintain(state, 1)).toBe('');
    } else if (biased!.kind === 0) {
      grantResource(state, 0, 1);
      expect(maintain(state, 0)).toBe('');
    } else {
      state.cargo[2]--;
      state.spent[2]++;
    }

    const storage = memoryStorage();
    writeCheckpoint(storage, DEFAULT_SEED, { x: biased!.x, z: biased!.z, yaw: 0 }, state, 2000);
    const reloaded = readCheckpoint(storage);
    expect(reloaded.supplies.collected.has(biased!.id)).toBe(true);
    expect(reloaded.supplies.cargo).toEqual(state.cargo);
    expect(reloaded.supplies.spent).toEqual(state.spent);
    expect(reloaded.x).toBeCloseTo(biased!.x, 4);
  });

  it('P0-2: preserves relays repaired with earned resources (crates/rewards) across reload', () => {
    const state = createSupplies(100, 100);
    grantResource(state, 0, 1);
    grantResource(state, 2, 1);
    state.repaired.add(RELAYS[0].id);
    state.cargo[0]--;
    state.cargo[2]--;
    state.discovered = true;

    const storage = memoryStorage();
    writeCheckpoint(storage, DEFAULT_SEED, { x: 0, z: -46, yaw: 0 }, state, 2000);
    const reloaded = readCheckpoint(storage);
    expect(reloaded.supplies.repaired.has(RELAYS[0].id)).toBe(true);
    expect(reloaded.supplies.cargo).toEqual([0, 0, 0]);
  });

  it('P0-3: unlocks Defense reward and Exploration when drones were defeated before Relay 3', () => {
    const state = createSupplies(100, 100);
    state.defeated.add('scout-1');
    state.defeated.add('scout-2');
    state.defeated.add('scout-3');
    state.defeated.add('guardian-1');
    expect(claimDefenseReward(state)).toBeUndefined();
    expect(isExplorationUnlocked(state)).toBe(false);

    for (const r of RELAYS) state.repaired.add(r.id);
    const reward = claimDefenseReward(state);
    expect(reward).toEqual([3, 2, 2]);
    expect(state.defenseRewarded).toBe(true);
    expect(isExplorationUnlocked(state)).toBe(true);
  });

  it('P1-4: normalizes drivePower motor factor by upgraded max durability so top speed never overflows', () => {
    const state = createSupplies(100, 175);
    state.upgrades.armor = 3;
    const out = { throttle: 0, steer: 0 };
    drivePower(state, { throttle: 1, steer: 0 }, out);
    expect(out.throttle).toBe(1);
    drivePower(state, { throttle: -1, steer: 0 }, out);
    expect(out.throttle).toBe(-1);
  });

  it('P1-6: refuses to consume Side Quest or Exploration rewards when cargo is completely full', () => {
    const state = createSupplies(100, 100);
    for (const r of RELAYS) state.repaired.add(r.id);
    state.defenseRewarded = true;
    state.terminalRead = true;
    state.wreckSalvaged = true;
    state.mineHarvested = true;
    state.upgrades.cargo = 0;
    grantResource(state, 0, cargoCapacity(state));
    expect(cargoSize(state)).toBe(cargoCapacity(state));

    expect(claimSideQuestReward(state, 'salvager')).toBeUndefined();
    expect(state.sideRewards.has('salvager')).toBe(false);

    const station = structuresForSeed(DEFAULT_SEED).find(s => s.id === 'servis-1')!;
    expect(completeExplorationMission({ x: station.x, z: station.z + 4, yaw: 0 }, state, DEFAULT_SEED)).toBeUndefined();
    expect(state.explorationRewarded).toBe(false);
  });

  it('P1-8: does not force-strand player at 0 energy while rolling inside Service Station or repaired Relay range', () => {
    const state = createSupplies(0, 100);
    state.repaired.add(RELAYS[0].id);
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.id === 'servis-1')!;
    const nightTick = 0; // midnight -> solarPower(0) === false

    expect(isEnergyStranded(state, nightTick, 'none', { x: station.x, z: station.z + 8, yaw: 0 }, DEFAULT_SEED, false)).toBe(false);
    expect(isEnergyStranded(state, nightTick, 'none', { x: RELAYS[0].x, z: RELAYS[0].z + 8, yaw: 0 }, DEFAULT_SEED, false)).toBe(false);
    expect(isEnergyStranded(state, nightTick, 'none', { x: RELAYS[0].x, z: RELAYS[0].z + 8, yaw: 0 }, DEFAULT_SEED, true)).toBe(true);
    expect(isEnergyStranded(state, nightTick, 'none', { x: 200, z: 200, yaw: 0 }, DEFAULT_SEED, false)).toBe(true);
  });

  it('P1-3/4: pauses ambience bus in menus/modals while keeping UI/upgrade/finale SFX active', () => {
    const audio = new AudioManager(DEFAULT_AUDIO_SETTINGS);
    audio.setAmbiencePaused(true);
    expect(audio.effectiveGain('engine')).toBe(0);
    expect(audio.effectiveGain('weather')).toBe(0);
    expect(audio.effectiveGain('upgrade')).toBeGreaterThan(0);
    expect(audio.effectiveGain('finale')).toBeGreaterThan(0);

    audio.setSuspended(true);
    expect(audio.effectiveGain('upgrade')).toBe(0);
  });

  it('P1-5: ResourceModels holds all 18 same-kind deposits in a 3x3 outer biome without dropping instances', () => {
    const models = new ResourceModels(DEFAULT_SEED);
    const sites = Array.from({ length: 18 }, (_, i) => ({
      id: 5000 + i,
      kind: 1,
      x: i * 4,
      z: 0,
    }));
    models.update(sites, new Set(), 0);
    const crystalMesh = models.group.children[1] as InstancedMesh;
    expect(crystalMesh.count).toBe(18);
  });
});
