import { describe, expect, it } from 'vitest';
import { interactWithStructure } from '../../src/game/mission';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { claimSideQuestReward, currentStoryStep, evaluateAchievements, sideQuests, storySteps } from '../../src/game/story';
import { createSupplies } from '../../src/game/supplies';
import { RELAYS } from '../../src/world/obstacles';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

describe('story arc, side quests, finale and achievements', () => {
  it('progresses through all 8 story steps and requires the Final Guardian defeated before finale', () => {
    const sites = structuresForSeed(DEFAULT_SEED);
    const state = createSupplies();
    expect(currentStoryStep(state).id).toBe(1);

    for (const r of RELAYS) state.repaired.add(r.id);
    expect(currentStoryStep(state).id).toBe(2);

    state.defenseRewarded = true;
    state.terminalRead = true;
    state.wreckSalvaged = true;
    expect(currentStoryStep(state).id).toBe(4);

    const crystal = sites.find(s => s.kind === 'crystalLab')!;
    state.energy = 10;
    const denied = interactWithStructure({ x: crystal.x, z: crystal.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(denied.message).toContain('15 enerji');
    expect(state.kristalSolved).toBe(false);
    state.energy = 60;
    interactWithStructure({ x: crystal.x, z: crystal.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0);
    expect(state.kristalSolved).toBe(true);
    expect(state.energy).toBe(45);

    const lava = sites.find(s => s.kind === 'lavaCore')!;
    interactWithStructure({ x: lava.x, z: lava.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0);
    expect(state.karaCoreFound).toBe(true);

    const north = sites.find(s => s.kind === 'northStation')!;
    interactWithStructure({ x: north.x, z: north.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0);
    expect(state.kuzeySynced).toBe(true);

    const signal = sites.find(s => s.kind === 'signalCenter')!;
    const blocked = interactWithStructure({ x: signal.x, z: signal.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(blocked.finaleTriggered).toBeFalsy();
    expect(state.signalSent).toBe(false);

    // Defeat Final Guardian boss -> finale triggers.
    state.defeated.add('boss-1');
    const done = interactWithStructure({ x: signal.x, z: signal.z + 6, yaw: 0 }, state, DEFAULT_SEED, 0)!;
    expect(done.finaleTriggered).toBe(true);
    expect(state.signalSent).toBe(true);
    expect(storySteps(state).every(s => s.done)).toBe(true);

    // Save/reload preserves finale & prevents duplicate side quest rewards.
    state.upgrades.cargo = 3;
    state.upgraded = true;
    state.collected = new Set(Array.from({ length: 12 }, (_, i) => i));
    state.spent = [0, 0, 2];
    expect(sideQuests(state).find(q => q.id === 'salvager')!.ready).toBe(true);
    expect(claimSideQuestReward(state, 'salvager')).toBeDefined();
    expect(claimSideQuestReward(state, 'salvager')).toBeUndefined();
    expect(evaluateAchievements(state).some(a => a.id === 'finale' && a.unlocked)).toBe(true);

    let raw = '';
    const store = { getItem: () => raw, setItem: (_k: string, v: string) => { raw = v; } };
    writeCheckpoint(store, DEFAULT_SEED, { x: signal.x, z: signal.z + 6, yaw: 0 }, state, 3000);
    const loaded = readCheckpoint(store).supplies;
    expect(loaded.signalSent).toBe(true);
    expect(loaded.sideRewards.has('salvager')).toBe(true);
    expect(loaded.achievements.has('finale')).toBe(true);
  });
});
