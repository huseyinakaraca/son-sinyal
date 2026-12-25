import { describe, expect, it } from 'vitest';
import { createCombatState, stepCombat } from '../../src/game/combat';
import { DRIVE_STEP } from '../../src/game/drive';
import { RadioQueue, radioDurationMs, seedSeenForProgress } from '../../src/game/radio';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { SERVICES, createSupplies } from '../../src/game/supplies';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

describe('v0.12.0 experience, narrative and UX polish', () => {
  it('orders radio broadcasts by priority, deduplicates seen IDs, and persists seenRadio', () => {
    const queue = new RadioQueue();
    const seen = new Set<string>();
    expect(queue.enqueue('intro', seen)).toBe(true); // priority 1
    expect(queue.enqueue('first-relay-fixed', seen)).toBe(true); // priority 3
    expect(queue.enqueue('first-relay-near', seen)).toBe(true); // priority 2
    // Duplicate ignored.
    expect(queue.enqueue('intro', seen)).toBe(false);

    expect(queue.next()?.id).toBe('first-relay-fixed');
    expect(queue.next()?.id).toBe('first-relay-near');
    expect(queue.next()?.id).toBe('intro');
    expect(queue.next()).toBeUndefined();
    expect(radioDurationMs('Kısa telsiz')).toBeGreaterThanOrEqual(5800);

    // Save/load preserves seenRadio.
    const state = createSupplies();
    state.seenRadio.add('intro');
    state.seenRadio.add('first-relay-fixed');
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    writeCheckpoint(storage, DEFAULT_SEED, { x: 0, z: 0, yaw: 0 }, state, 1000);
    const loaded = readCheckpoint(storage);
    expect(loaded.supplies.seenRadio.has('intro')).toBe(true);
    expect(loaded.supplies.seenRadio.has('first-relay-fixed')).toBe(true);

    // Legacy completed save seeds already-passed milestones so reloads never spam.
    const raw = JSON.parse(store.get('son-sinyal:checkpoint')!);
    delete raw.seenRadio;
    raw.signalSent = true;
    store.set('son-sinyal:checkpoint', JSON.stringify(raw));
    const migrated = readCheckpoint(storage);
    expect(migrated.supplies.seenRadio.has('intro')).toBe(true);
    expect(migrated.supplies.seenRadio.has('all-relays-fixed')).toBe(true);
    expect(migrated.supplies.seenRadio.has('biome-kuzey')).toBe(true);

    const fresh = createSupplies();
    seedSeenForProgress(fresh);
    expect(fresh.seenRadio.size).toBe(0);
  });

  it('emits distinct hitKind events for shield, critical vulnerable core, and normal hits', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const boss = combat.enemies.find(e => e.id === 'boss-1')!;
    boss.x = 0;
    boss.z = -58;
    boss.y = groundHeight(0, -58, DEFAULT_SEED) + 3.5;
    boss.homeX = 0;
    boss.homeZ = -58;
    boss.yaw = Math.PI;
    boss.ai = 'attack';
    const rover = { x: 0, z: -36, yaw: 0 };
    const supplies = createSupplies(100, 100);

    // Normal hit.
    boss.shieldActive = false;
    boss.vulnerableTimer = 0;
    combat.projectiles[0] = { active: true, fromPlayer: true, x: boss.x, y: boss.y, z: boss.z + 0.1, vx: 0, vy: 0, vz: -20, damage: 10, life: 1 };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(combat.events.some(e => e.type === 'hit' && e.hitKind === 'normal')).toBe(true);

    // Shield hit.
    boss.hp = boss.maxHp * 0.6;
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    combat.projectiles[0] = { active: true, fromPlayer: true, x: boss.x, y: boss.y, z: boss.z + 0.1, vx: 0, vy: 0, vz: -20, damage: 10, life: 1 };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(combat.events.some(e => e.type === 'hit' && e.hitKind === 'shield')).toBe(true);

    // Critical vulnerable hit.
    boss.shieldActive = false;
    boss.vulnerableTimer = 2.0;
    combat.projectiles[0] = { active: true, fromPlayer: true, x: boss.x, y: boss.y, z: boss.z + 0.1, vx: 0, vy: 0, vz: -20, damage: 10, life: 1 };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    expect(combat.events.some(e => e.type === 'hit' && e.hitKind === 'crit')).toBe(true);
  });

  it('uses unified Zırh terminology across Maintenance services', () => {
    expect(SERVICES[0].name).toBe('Zırh +%25');
  });
});
