import { describe, expect, it } from 'vitest';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { claimDefenseReward, repairRelay } from '../../src/game/mission';
import { claimSideQuestReward, evaluateAchievements, storySteps } from '../../src/game/story';
import { cargoCapacity, cargoSize, createSupplies, discardResource, grantResource } from '../../src/game/supplies';
import { RELAYS } from '../../src/world/obstacles';
import { DEFAULT_SEED } from '../../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe('v0.17.0 cargo management', () => {
  it('discards requested amounts and frees capacity immediately', () => {
    const state = createSupplies(100, 100, [0, 3, 6, 1, 4, 2]);
    // 3 metal, 2 crystal, 1 electronics = 6 items
    expect(cargoSize(state)).toBe(6);
    expect(discardResource(state, 0, 2)).toBe(2);
    expect(state.cargo).toEqual([1, 2, 1]);
    expect(state.spent).toEqual([2, 0, 0]);
    expect(cargoSize(state)).toBe(4);
    expect(cargoCapacity(state)).toBe(18);
  });

  it('guards against negative, zero, non-finite, invalid kind, and over-limit amounts', () => {
    const state = createSupplies(100, 100, [0, 3, 1]);
    expect(discardResource(state, -1, 1)).toBe(0);
    expect(discardResource(state, 3, 1)).toBe(0);
    expect(discardResource(state, 0, -5)).toBe(0);
    expect(discardResource(state, 0, 0)).toBe(0);
    expect(discardResource(state, 0, Number.NaN)).toBe(0);
    expect(discardResource(state, 0, Number.POSITIVE_INFINITY)).toBe(0);
    expect(state.cargo).toEqual([2, 1, 0]);

    // Over-limit clamps cleanly to available stock without going negative.
    expect(discardResource(state, 0, 99)).toBe(2);
    expect(state.cargo[0]).toBe(0);
    expect(state.spent[0]).toBe(2);
    expect(cargoSize(state)).toBe(1);
  });

  it('persists discarded world-collected and earned resources across save/reload without respawning', () => {
    const storage = memoryStorage();
    const state = createSupplies(90, 95, [0, 3, 6, 1, 2]);
    grantResource(state, 0, 2);
    grantResource(state, 2, 1);
    expect(state.cargo).toEqual([5, 1, 2]);

    expect(discardResource(state, 0, 4)).toBe(4);
    expect(discardResource(state, 2, 1)).toBe(1);
    expect(state.cargo).toEqual([1, 1, 1]);

    writeCheckpoint(storage, DEFAULT_SEED, { x: 10, z: -20, yaw: 0.3 }, state, 1200, null);
    const reloaded = readCheckpoint(storage);
    expect(reloaded.supplies.cargo).toEqual([1, 1, 1]);
    expect(reloaded.supplies.spent).toEqual([4, 0, 1]);
    expect(reloaded.supplies.collected.has(0)).toBe(true);
    expect(reloaded.supplies.collected.has(3)).toBe(true);
    expect(reloaded.supplies.collected.has(6)).toBe(true);
    expect(cargoSize(reloaded.supplies)).toBe(3);
  });

  it('resolves 23/24 electronics deadlock and preserves full 8-step progression without reward duplication', () => {
    const storage = memoryStorage();
    // 10 collected items: [4 metal, 3 crystal, 3 electronics]
    const state = createSupplies(100, 100, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    state.upgraded = true;
    state.upgrades.cargo = 1;
    // Spend 2 metal & 2 crystal, then add 17 electronics via rewards to reach [2, 1, 20] (23/24).
    state.cargo[0] -= 2; state.spent[0] += 2;
    state.cargo[1] -= 2; state.spent[1] += 2;
    expect(grantResource(state, 2, 17)).toBe(17);
    expect(state.cargo).toEqual([2, 1, 20]);
    expect(cargoSize(state)).toBe(23);
    expect(cargoCapacity(state)).toBe(24);
    expect(grantResource(state, 0, 4)).toBe(1);
    expect(cargoSize(state)).toBe(24);

    // Discard 10 electronics; immediately frees 10 slots for metal/crystal.
    expect(discardResource(state, 2, 10)).toBe(10);
    expect(cargoSize(state)).toBe(14);
    expect(grantResource(state, 0, 3)).toBe(3);
    expect(grantResource(state, 1, 2)).toBe(2);
    expect(cargoSize(state)).toBe(19);

    // Complete 8-step story, 3 side quests, and all 6 achievements cleanly with no reward duplication.
    RELAYS.forEach(r => repairRelay({ x: r.x, z: r.z, yaw: 0 }, state));
    state.defeated.add('scout-1');
    state.defeated.add('scout-2');
    state.defeated.add('scout-3');
    state.defeated.add('guardian-1');
    state.defeated.add('guardian-2');
    expect(claimDefenseReward(state)).toBeDefined();
    expect(claimDefenseReward(state)).toBeUndefined();

    state.discoveredSites.add('arastirma-1');
    state.discoveredSites.add('enkaz-1');
    state.discoveredSites.add('maden-1');
    state.discoveredSites.add('sinyal-merkezi');
    state.terminalRead = true;
    state.wreckSalvaged = true;
    state.mineHarvested = true;
    state.kristalSolved = true;
    state.karaCoreFound = true;
    state.kuzeySynced = true;
    state.signalSent = true;
    state.upgrades.battery = 1;
    state.upgrades.armor = 1;
    state.modules.envShield = true;

    expect(storySteps(state).every(s => s.done)).toBe(true);
    expect(claimSideQuestReward(state, 'salvager')).toBeDefined();
    discardResource(state, 2, 7);
    expect(claimSideQuestReward(state, 'hunter')).toBeDefined();
    discardResource(state, 0, 7);
    expect(claimSideQuestReward(state, 'engineer')).toBeDefined();
    expect(claimSideQuestReward(state, 'salvager')).toBeUndefined();
    expect(claimSideQuestReward(state, 'hunter')).toBeUndefined();
    expect(claimSideQuestReward(state, 'engineer')).toBeUndefined();

    const achs = evaluateAchievements(state);
    expect(achs.length).toBe(6);
    expect(achs.every(a => a.unlocked)).toBe(true);

    writeCheckpoint(storage, DEFAULT_SEED, { x: 0, z: 0, yaw: 0 }, state, 3600, null);
    const reloaded = readCheckpoint(storage);
    expect(storySteps(reloaded.supplies).every(s => s.done)).toBe(true);
    expect(evaluateAchievements(reloaded.supplies).every(a => a.unlocked)).toBe(true);
    expect(claimDefenseReward(reloaded.supplies)).toBeUndefined();
    expect(claimSideQuestReward(reloaded.supplies, 'engineer')).toBeUndefined();
    expect(reloaded.supplies.spent[2]).toBeGreaterThanOrEqual(10);
  });
});
