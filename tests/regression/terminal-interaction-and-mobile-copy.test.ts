import { describe, expect, it } from 'vitest';
import { archivedLoreIndices, interactWithStructure, terminalButtonLabel } from '../../src/game/mission';
import { getRadioBroadcast, getRadioText } from '../../src/game/radio';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { createSupplies } from '../../src/game/supplies';
import { LORE_LOGS, structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('v0.18.2 terminal interaction polish and mobile copy', () => {
  it('formats terminal button labels from 0/8 through 7/8 and hides the button at 8/8', () => {
    expect(terminalButtonLabel(0, 8)).toBe('Terminali oku (0/8)');
    expect(terminalButtonLabel(1, 8)).toBe('Sonraki kaydı oku (1/8)');
    expect(terminalButtonLabel(4, 8)).toBe('Sonraki kaydı oku (4/8)');
    expect(terminalButtonLabel(6, 8)).toBe('Sonraki kaydı oku (6/8)');
    expect(terminalButtonLabel(7, 8)).toBe('Son kaydı oku (7/8)');
    expect(terminalButtonLabel(8, 8)).toBeNull();
    expect(terminalButtonLabel(9, 8)).toBeNull();
  });

  it('reads all 8 logs sequentially without duplicates and reports completion on the 8th and after', () => {
    const research = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'research')!;
    const pose = { x: research.x, z: research.z + 5, yaw: 0 };
    const state = createSupplies();

    for (let i = 0; i < LORE_LOGS.length; i++) {
      const res = interactWithStructure(pose, state, DEFAULT_SEED, i)!;
      expect(res.kind).toBe('research');
      expect(res.message).toBe(LORE_LOGS[i]);
      expect(res.logNum).toBe(i + 1);
      expect(res.allLogsRead).toBe(false);
      expect(res.justCompletedAll).toBe(i === LORE_LOGS.length - 1);
      expect(state.readLogs.size).toBe(i + 1);
    }

    // Re-interacting after 8/8 never duplicates or rolls back.
    const extra = interactWithStructure(pose, state, DEFAULT_SEED, 0)!;
    expect(extra.allLogsRead).toBe(true);
    expect(extra.message).toBe('Tüm kayıtlar arşivlendi · 8/8');
    expect(state.readLogs.size).toBe(LORE_LOGS.length);
    expect(archivedLoreIndices(state)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('deduplicates archived logs when terminal reads overlap with story milestone unlocks', () => {
    const state = createSupplies();
    state.readLogs.add(0);
    state.readLogs.add(2);
    state.readLogs.add(3);
    state.terminalRead = true;
    state.wreckSalvaged = true; // overlaps index 2
    state.kristalSolved = true; // overlaps index 3
    state.karaCoreFound = true; // index 4
    state.kuzeySynced = true;   // indices 5, 6
    expect(archivedLoreIndices(state)).toEqual([0, 2, 3, 4, 5, 6]);
  });

  it('persists partial and complete readLogs across save/reload and migrates legacy terminalRead saves', () => {
    const storage = memoryStorage();
    const research = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'research')!;
    const pose = { x: research.x, z: research.z + 5, yaw: 0 };
    const state = createSupplies();

    // Read 3 logs, save, reload, verify next read is log 4.
    interactWithStructure(pose, state, DEFAULT_SEED, 0);
    interactWithStructure(pose, state, DEFAULT_SEED, 0);
    interactWithStructure(pose, state, DEFAULT_SEED, 0);
    writeCheckpoint(storage, DEFAULT_SEED, pose, state, 1200);
    const partial = readCheckpoint(storage);
    expect([...partial.supplies.readLogs]).toEqual([0, 1, 2]);
    expect(terminalButtonLabel(partial.supplies.readLogs.size, LORE_LOGS.length)).toBe('Sonraki kaydı oku (3/8)');

    const fourth = interactWithStructure(pose, partial.supplies, DEFAULT_SEED, 0)!;
    expect(fourth.logNum).toBe(4);
    expect(fourth.message).toBe(LORE_LOGS[3]);

    // Finish reading remaining logs, save, reload, confirm 8/8 persists.
    while (partial.supplies.readLogs.size < LORE_LOGS.length) {
      interactWithStructure(pose, partial.supplies, DEFAULT_SEED, 0);
    }
    writeCheckpoint(storage, DEFAULT_SEED, pose, partial.supplies, 1400);
    const complete = readCheckpoint(storage);
    expect(complete.supplies.readLogs.size).toBe(LORE_LOGS.length);
    expect(terminalButtonLabel(complete.supplies.readLogs.size, LORE_LOGS.length)).toBeNull();

    // Legacy v4 save with terminalRead: true and missing readLogs migrates cleanly to index 0.
    storage.setItem('son-sinyal:checkpoint', JSON.stringify({
      version: 4,
      seed: DEFAULT_SEED,
      x: 0,
      z: 0,
      yaw: 0,
      energy: 100,
      durability: 100,
      collected: [],
      discovered: false,
      repaired: [],
      spent: [0, 0, 0],
      earned: [0, 0, 0],
      terminalRead: true,
    }));
    const migrated = readCheckpoint(storage);
    expect([...migrated.supplies.readLogs]).toEqual([0]);
    expect(migrated.supplies.terminalRead).toBe(true);
    expect(archivedLoreIndices(migrated.supplies)).toEqual([0]);
  });

  it('omits keyboard shortcut wording from touch-mode radio broadcasts', () => {
    for (const id of ['first-relay-near', 'first-enemy']) {
      const b = getRadioBroadcast(id)!;
      const touchCopy = getRadioText(b, true);
      expect(touchCopy).not.toMatch(/\bE tuşuna\b|\bSpace\b/);
    }
  });
});
