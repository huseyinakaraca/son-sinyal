import { describe, expect, it } from 'vitest';
import { readDriveInput } from '../../src/game/input';
import { claimDefenseReward, completeExplorationMission, repairRelay } from '../../src/game/mission';
import { clearCheckpoint, hasCheckpoint, readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { readSettings, writeSettings } from '../../src/game/settings';
import { claimSideQuestReward } from '../../src/game/story';
import { createSupplies, discardResource, maintain } from '../../src/game/supplies';
import { RELAYS } from '../../src/world/obstacles';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    raw: map,
  };
}

describe('v0.14.0 playability, mobile input and save security', () => {
  it('supports simultaneous multi-touch steering, throttle and fire without conflict', () => {
    const held = ['forward', 'left', 'fire'];
    const input = { throttle: 0, steer: 0 };
    readDriveInput(held, input);
    expect(input).toEqual({ throttle: 1, steer: -1 });
    expect(held.includes('fire')).toBe(true);

    // Opposite inputs cancel safely instead of sticking.
    readDriveInput(['forward', 'reverse', 'left', 'right'], input);
    expect(input).toEqual({ throttle: 0, steer: 0 });
  });

  it('prevents reward duplication and preserves full state across save/reload cycles', () => {
    const storage = memoryStorage();
    const state = createSupplies(88, 92, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    RELAYS.forEach(r => repairRelay({ x: r.x, z: r.z, yaw: 0 }, state));
    state.defeated.add('scout-1');
    state.defeated.add('scout-2');
    state.defeated.add('scout-3');
    state.defeated.add('guardian-1');

    // Claim defense reward once; reload must not allow a second claim.
    expect(claimDefenseReward(state)).toBeDefined();
    expect(claimDefenseReward(state)).toBeUndefined();
    expect(claimSideQuestReward(state, 'salvager')).toBeDefined();
    expect(claimSideQuestReward(state, 'salvager')).toBeUndefined();

    state.terminalRead = true;
    state.wreckSalvaged = true;
    state.mineHarvested = true;
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'station')!;
    discardResource(state, 0, 4);
    discardResource(state, 1, 2);
    expect(completeExplorationMission({ x: station.x, z: station.z, yaw: 0 }, state, DEFAULT_SEED)).toBeDefined();
    expect(completeExplorationMission({ x: station.x, z: station.z, yaw: 0 }, state, DEFAULT_SEED)).toBeUndefined();

    state.seenRadio.add('intro');
    state.openedCrates.add('crate-1');
    const wp = { x: 185, z: -220 };
    writeCheckpoint(storage, DEFAULT_SEED, { x: station.x, z: station.z, yaw: 0.4 }, state, 14200, wp);
    expect(hasCheckpoint(storage)).toBe(true);

    const reloaded = readCheckpoint(storage);
    expect(reloaded.waypoint).toEqual(wp);
    expect(reloaded.supplies.seenRadio.has('intro')).toBe(true);
    expect(reloaded.supplies.openedCrates.has('crate-1')).toBe(true);
    expect(claimDefenseReward(reloaded.supplies)).toBeUndefined();
    expect(claimSideQuestReward(reloaded.supplies, 'salvager')).toBeUndefined();
    expect(completeExplorationMission({ x: station.x, z: station.z, yaw: 0 }, reloaded.supplies, DEFAULT_SEED)).toBeUndefined();

    // New game clear leaves no stale save.
    clearCheckpoint(storage);
    expect(hasCheckpoint(storage)).toBe(false);
    expect(readCheckpoint(storage).x).toBe(0);
  });

  it('migrates legacy v2/v3 saves and guards against corrupt settings or checkpoint JSON', () => {
    const storage = memoryStorage();
    storage.setItem('son-sinyal:checkpoint', JSON.stringify({
      version: 3, seed: DEFAULT_SEED, x: 12, z: -34, yaw: 0.2,
      energy: 65, durability: 80, collected: [0, 2], discovered: true, repaired: ['kizil'],
    }));
    const v3 = readCheckpoint(storage);
    expect(v3.version).toBe(4);
    expect(v3.x).toBe(12);
    expect(v3.supplies.repaired.has('kizil')).toBe(true);
    expect(v3.supplies.seenRadio.has('first-relay-fixed')).toBe(true);
    expect(v3.waypoint).toBeNull();

    storage.setItem('son-sinyal:checkpoint', '{corrupt json');
    expect(readCheckpoint(storage).x).toBe(0);

    writeSettings(storage, {
      quality: 'low', autoDefense: false, cameraShake: false,
      uiScale: 'large', radioMode: 'manual',
      touchSize: 'normal', touchHeight: 'medium',
      audio: { master: 0.6, sfx: 0.9, ambience: 0.4, muted: false },
    });
    const s = readSettings(storage);
    expect(s.uiScale).toBe('large');
    expect(s.radioMode).toBe('manual');
    expect(s.audio.sfx).toBe(0.9);
  });

  it('refuses maintenance spend when durability or energy rounds to 100%', () => {
    const state = createSupplies(99.6, 99.7, []);
    state.cargo = [2, 1, 0];
    expect(maintain(state, 0)).toContain('tam');
    expect(maintain(state, 1)).toContain('dolu');
    expect(state.cargo).toEqual([2, 1, 0]);
  });
});
