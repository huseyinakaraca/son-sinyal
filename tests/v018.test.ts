import { describe, expect, it } from 'vitest';
import type { InstancedMesh } from 'three';
import { AudioManager } from '../src/audio';
import { CATEGORY_COOLDOWN_MS, DEFAULT_AUDIO_SETTINGS } from '../src/game/audioConfig';
import { readCheckpoint, writeCheckpoint } from '../src/game/save';
import { readSettings, writeSettings } from '../src/game/settings';
import { cargoSize, createSupplies, discardResource, grantResource, recoverRoverSupplies } from '../src/game/supplies';
import { CombatFx } from '../src/render/combatFx';
import { DEFAULT_SEED } from '../src/world/terrain';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('v0.18.0 final optimization and release candidate checks', () => {
  it('hides idle CombatFx InstancedMesh pools and re-hides them after particles expire', () => {
    const fx = new CombatFx();
    const pools = fx.group.children as InstancedMesh[];
    expect(pools).toHaveLength(4);
    for (const pool of pools) {
      expect(pool.visible).toBe(false);
      expect(pool.count).toBe(0);
    }

    // Idle update must keep all pools hidden.
    fx.update([], 0.016, DEFAULT_SEED, 0);
    for (const pool of pools) {
      expect(pool.visible).toBe(false);
      expect(pool.count).toBe(0);
    }

    // Emit a destroyed event so flash + debris pools activate.
    fx.emit([{ type: 'destroyed', enemyId: 'test-scout', kind: 'scout', x: 0, y: 2, z: 0, loot: [0] }]);
    fx.update([], 0.016, DEFAULT_SEED, 0);
    expect(pools.some(p => p.visible && p.count > 0)).toBe(true);

    // Advance well past max particle lifetime so every pool empties and hides again.
    for (let i = 0; i < 160; i++) {
      fx.update([], 0.05, DEFAULT_SEED, 0);
    }
    for (const pool of pools) {
      expect(pool.visible).toBe(false);
      expect(pool.count).toBe(0);
    }
  });

  it('recovers stranded rover supplies without resetting inventory, relays, or reward flags', () => {
    const state = createSupplies(0, 0, new Set([0, 2]), ['kizil'], true);
    grantResource(state, 0, 2);
    grantResource(state, 1, 1);
    grantResource(state, 2, 3);
    state.defenseRewarded = true;
    state.explorationRewarded = true;
    state.signalSent = true;
    const beforeCargo = [...state.cargo];
    const beforeEarned = [...state.earned];

    recoverRoverSupplies(state);

    expect(state.energy).toBeGreaterThan(0);
    expect(state.durability).toBeGreaterThan(0);
    expect(state.cargo).toEqual(beforeCargo);
    expect(state.earned).toEqual(beforeEarned);
    expect(state.repaired.has('kizil')).toBe(true);
    expect(state.defenseRewarded).toBe(true);
    expect(state.explorationRewarded).toBe(true);
    expect(state.signalSent).toBe(true);
  });

  it('mutes audio while suspended, enforces category cooldowns, and disposes safely', () => {
    const audio = new AudioManager(DEFAULT_AUDIO_SETTINGS);
    expect(audio.effectiveGain('turret')).toBeGreaterThan(0);
    expect(audio.effectiveGain('engine')).toBeGreaterThan(0);

    audio.setSuspended(true);
    expect(audio.effectiveGain('turret')).toBe(0);
    expect(audio.effectiveGain('engine')).toBe(0);

    audio.setSuspended(false);
    expect(audio.effectiveGain('turret')).toBeGreaterThan(0);

    const collisionCd = CATEGORY_COOLDOWN_MS.collision ?? 0;
    expect(collisionCd).toBeGreaterThan(0);
    audio.markTriggered('collision', 1000);
    expect(audio.isOnCooldown('collision', 1000 + collisionCd - 1)).toBe(true);
    expect(audio.isOnCooldown('collision', 1000 + collisionCd + 1)).toBe(false);

    expect(() => audio.dispose()).not.toThrow();
  });

  it('migrates legacy v2/v3 checkpoints and preserves v4 cargo discard and v0.17.2 touch settings', () => {
    const storage = memoryStorage();
    storage.setItem('son-sinyal:checkpoint', JSON.stringify({
      version: 3,
      seed: DEFAULT_SEED,
      x: 12,
      z: -18,
      yaw: 0.4,
      energy: 65,
      durability: 80,
      collected: [0, 2, 10],
      discovered: true,
      repaired: ['kuzey'],
    }));
    const migrated = readCheckpoint(storage);
    expect(migrated.version).toBe(4);
    expect(migrated.x).toBe(12);
    expect(migrated.z).toBe(-18);
    expect(migrated.supplies.discovered).toBe(true);
    expect(migrated.supplies.collected.size).toBe(3);
    expect(migrated.supplies.repaired.has('kuzey')).toBe(true);

    // Grant resources, discard part of stack, verify round-trip save integrity.
    grantResource(migrated.supplies, 2, 5);
    const sizeBefore = cargoSize(migrated.supplies);
    const removed = discardResource(migrated.supplies, 2, 3);
    expect(removed).toBe(3);
    expect(cargoSize(migrated.supplies)).toBe(sizeBefore - 3);
    writeCheckpoint(storage, migrated.seed, { x: migrated.x, z: migrated.z, yaw: migrated.yaw }, migrated.supplies, migrated.tick, null);
    const reloaded = readCheckpoint(storage);
    expect(reloaded.supplies.cargo[2]).toBe(migrated.supplies.cargo[2]);
    expect(reloaded.supplies.repaired.has('kuzey')).toBe(true);

    // Verify v0.17.2 touch settings remain intact.
    writeSettings(storage, {
      quality: 'high',
      autoDefense: false,
      cameraShake: true,
      uiScale: 'normal',
      radioMode: 'long',
      touchSize: 'large',
      touchHeight: 'high',
      audio: DEFAULT_AUDIO_SETTINGS,
    });
    const settings = readSettings(storage, true);
    expect(settings.touchSize).toBe('large');
    expect(settings.touchHeight).toBe('high');
    expect(settings.radioMode).toBe('long');
  });
});
