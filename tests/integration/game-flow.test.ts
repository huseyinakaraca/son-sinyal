import { describe, expect, it } from 'vitest';
import { createWeatherState, stepWeather } from '../../src/game/weather';
import { interactWithStructure } from '../../src/game/mission';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { claimSideQuestReward, currentStoryStep, storySteps } from '../../src/game/story';
import { createSupplies, purchaseModule, purchaseUpgrade, recoverRoverSupplies } from '../../src/game/supplies';
import { biomeAt } from '../../src/world/biomes';
import { RELAYS } from '../../src/world/obstacles';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

function memoryStorage() {
  let raw = '';
  return { getItem: () => raw, setItem: (_k: string, v: string) => { raw = v; } };
}

describe('v0.9.0 end-to-end integration & QA', () => {
  it('supports a full progression from spawn to finale without deadlocks or duplicate exploits', () => {
    const store = memoryStorage();
    const state = createSupplies(100, 100, [0, 2, 3, 5, 6, 8]);
    const sites = structuresForSeed(DEFAULT_SEED);

    // 1. Repair all 3 relays
    for (const r of RELAYS) {
      state.repaired.add(r.id);
      state.cargo[0] = Math.max(0, state.cargo[0] - 1);
      state.cargo[2] = Math.max(0, state.cargo[2] - 1);
    }
    expect(currentStoryStep(state).id).toBe(2);

    // 2. Defeat drones & unlock story steps
    state.defeated = new Set(['scout-1', 'scout-2', 'scout-3', 'guardian-1', 'boss-1']);
    state.defenseRewarded = true;
    for (const kind of ['research', 'wreck', 'mine', 'crystalLab', 'lavaCore', 'northStation'] as const) {
      const site = sites.find(s => s.kind === kind)!;
      interactWithStructure({ x: site.x, z: site.z + 5, yaw: 0 }, state, DEFAULT_SEED, 0);
    }
    expect(biomeAt(400, 0, DEFAULT_SEED)).toBe('kristal');

    // 3. Upgrade rover & install module
    state.earned = [10, 10, 10];
    state.cargo = [10, 10, 10];
    expect(purchaseUpgrade(state, 'cargo')).toBe('');
    expect(purchaseModule(state, 'envShield')).toBe('');

    // 4. Send final signal
    const signalCenter = sites.find(s => s.kind === 'signalCenter')!;
    const end = interactWithStructure({ x: signalCenter.x, z: signalCenter.z + 5, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(end.finaleTriggered).toBe(true);
    expect(storySteps(state).every(s => s.done)).toBe(true);

    // 5. Weather simulation does not break recovery safety
    const weather = createWeatherState(DEFAULT_SEED, 0, 0);
    stepWeather(weather, { x: 0, z: 0, yaw: 0 }, DEFAULT_SEED, 1);
    state.durability = 0;
    state.energy = 0;
    recoverRoverSupplies(state);
    expect(state.durability).toBeGreaterThanOrEqual(45);
    expect(state.energy).toBeGreaterThanOrEqual(40);
    expect(state.signalSent).toBe(true);

    // 6. Claim side quest once, persist & verify no replay exploit
    expect(claimSideQuestReward(state, 'hunter')).toBeDefined();
    expect(claimSideQuestReward(state, 'hunter')).toBeUndefined();
    writeCheckpoint(store, DEFAULT_SEED, { x: signalCenter.x, z: signalCenter.z + 5, yaw: 0 }, state, 5000);
    const reloaded = readCheckpoint(store).supplies;
    expect(reloaded.signalSent).toBe(true);
    expect(reloaded.modules.envShield).toBe(true);
    expect(claimSideQuestReward(reloaded, 'hunter')).toBeUndefined();
  });

  it('gracefully handles corrupt saves and preserves v1 migration', () => {
    const fallback = readCheckpoint({ getItem: () => '{corrupt', setItem: () => {} });
    expect(fallback.x).toBe(0);
    expect(fallback.supplies.upgrades.cargo).toBe(0);
    const v1 = readCheckpoint({ getItem: () => JSON.stringify({ version: 1, seed: DEFAULT_SEED, x: 5, z: -3, yaw: 0 }), setItem: () => {} });
    expect(v1.x).toBe(5);
    expect(v1.supplies.repaired.size).toBe(0);
  });
});
