import { describe, expect, it } from 'vitest';
import { createCombatState, stepCombat } from '../../src/game/combat';
import { TURRET_CONFIG } from '../../src/game/combatConfig';
import { DRIVE_STEP } from '../../src/game/drive';
import { radioDurationMs } from '../../src/game/radio';
import { readSettings, writeSettings } from '../../src/game/settings';
import { RESOURCE_HINTS, RESOURCE_NAMES, createSupplies } from '../../src/game/supplies';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

describe('v0.13.0 readability, radio timing and active combat balance', () => {
  it('computes pause-aware radio durations for normal, long and manual modes', () => {
    const shortMsg = 'Kısa mesaj.';
    const longMsg = 'A'.repeat(160);
    expect(radioDurationMs(shortMsg, 'normal')).toBeGreaterThanOrEqual(7500);
    expect(radioDurationMs(longMsg, 'normal')).toBeGreaterThan(radioDurationMs(shortMsg, 'normal'));
    expect(radioDurationMs(longMsg, 'normal')).toBeLessThanOrEqual(15000);
    expect(radioDurationMs(shortMsg, 'long')).toBeGreaterThan(radioDurationMs(shortMsg, 'normal'));
    expect(radioDurationMs(longMsg, 'manual')).toBe(Number.POSITIVE_INFINITY);
  });

  it('persists uiScale and radioMode in settings and stays backward compatible with older settings', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    // Older settings object without uiScale / radioMode.
    store.set('son-sinyal:settings', JSON.stringify({ quality: 'low', autoDefense: false }));
    const migrated = readSettings(storage);
    expect(migrated.uiScale).toBe('normal');
    expect(migrated.radioMode).toBe('normal');
    expect(migrated.quality).toBe('low');

    writeSettings(storage, { ...migrated, uiScale: 'large', radioMode: 'manual' });
    const loaded = readSettings(storage);
    expect(loaded.uiScale).toBe('large');
    expect(loaded.radioMode).toBe('manual');
  });

  it('rewards active manual fire with higher damage and faster cooldown while sharing one turret cooldown', () => {
    const runShot = (manual: boolean) => {
      const combat = createCombatState(DEFAULT_SEED);
      const scout = combat.enemies.find(e => e.id === 'scout-1')!;
      scout.x = 0;
      scout.z = -58;
      scout.y = groundHeight(0, -58, DEFAULT_SEED) + 2.1;
      scout.homeX = 0;
      scout.homeZ = -58;
      scout.ai = 'attack';
      const rover = { x: 0, z: -40, yaw: 0 };
      const supplies = createSupplies(100, 100);
      stepCombat(combat, rover, supplies, manual, [], DEFAULT_SEED, DRIVE_STEP, true);
      const bolt = combat.projectiles.find(p => p.active && p.fromPlayer);
      return { damage: bolt?.damage ?? 0, cooldown: combat.turret.cooldown, energy: supplies.energy };
    };

    const autoShot = runShot(false);
    const manualShot = runShot(true);
    expect(manualShot.damage).toBeCloseTo(TURRET_CONFIG.damage * 1.25, 2);
    expect(autoShot.damage).toBeCloseTo(TURRET_CONFIG.damage * 0.85, 2);
    expect(manualShot.cooldown).toBeLessThan(autoShot.cooldown);
    expect(manualShot.energy).toBeCloseTo(autoShot.energy, 4);
  });

  it('provides source hints for every resource and attacker coordinates on player hits', () => {
    expect(RESOURCE_HINTS).toHaveLength(RESOURCE_NAMES.length);
    for (const h of RESOURCE_HINTS) expect(h.length).toBeGreaterThan(10);

    const combat = createCombatState(DEFAULT_SEED);
    const rover = { x: 0, z: -40, yaw: 0 };
    const supplies = createSupplies(100, 100);
    combat.projectiles[0] = {
      active: true, fromPlayer: false,
      x: 0.2, y: groundHeight(0, -40, DEFAULT_SEED) + 1.4, z: -40.5,
      vx: 0, vy: 0, vz: 30, damage: 10, life: 1,
    };
    stepCombat(combat, rover, supplies, false, [], DEFAULT_SEED, DRIVE_STEP, false);
    const hit = combat.events.find(e => e.type === 'hit' && e.isPlayer);
    expect(hit).toBeDefined();
    if (hit && hit.type === 'hit') {
      expect(typeof hit.sourceX).toBe('number');
      expect(typeof hit.sourceZ).toBe('number');
    }
  });
});
