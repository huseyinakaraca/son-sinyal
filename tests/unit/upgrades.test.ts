import { describe, expect, it } from 'vitest';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';
import { cargoCapacity, createSupplies, purchaseModule, purchaseUpgrade } from '../../src/game/supplies';
import {
  damageTakenMultiplier,
  engineDrainMultiplier,
  hazardMultiplier,
  maxDurabilityFor,
  maxEnergyFor,
  radarRangeFor,
  turretCostMultiplier,
  turretDamageBonus,
} from '../../src/game/upgrades';
import { DEFAULT_SEED } from '../../src/world/terrain';

function memoryStorage() {
  let raw = '';
  return {
    getItem: () => raw,
    setItem: (_k: string, v: string) => { raw = v; },
  };
}

describe('rover upgrade tracks and modules', () => {
  it('upgrades tracks up to level 3, rejects insufficient resources, and blocks re-buying max', () => {
    const state = createSupplies(100, 100);
    // Insufficient resources -> no purchase.
    expect(purchaseUpgrade(state, 'battery')).toContain('Eksik');
    expect(state.upgrades.battery).toBe(0);

    // Fund 3 levels of battery (2+3+4=9 metal, 2+3+4=9 crystal, 0+1+2=3 elec).
    state.cargo = [12, 12, 6];
    expect(purchaseUpgrade(state, 'battery')).toBe('');
    expect(purchaseUpgrade(state, 'battery')).toBe('');
    expect(purchaseUpgrade(state, 'battery')).toBe('');
    expect(state.upgrades.battery).toBe(3);
    expect(maxEnergyFor(state.upgrades, state.modules)).toBe(175);
    expect(purchaseUpgrade(state, 'battery')).toContain('Maksimum');

    // Modules
    state.cargo = [20, 20, 20];
    expect(purchaseModule(state, 'auxBattery')).toBe('');
    expect(maxEnergyFor(state.upgrades, state.modules)).toBe(210);
    expect(purchaseModule(state, 'auxBattery')).toContain('zaten');
    expect(purchaseModule(state, 'sideArmor')).toBe('');
    expect(damageTakenMultiplier(state.modules)).toBeLessThan(1);
    expect(purchaseModule(state, 'envShield')).toBe('');
    expect(hazardMultiplier(state.modules)).toBeLessThan(1);
    expect(purchaseModule(state, 'radarDish')).toBe('');
    expect(radarRangeFor(state.upgrades, state.modules)).toBe(85);
    expect(engineDrainMultiplier(state.upgrades)).toBe(1);
    expect(turretDamageBonus(state.upgrades)).toBe(0);
    expect(turretCostMultiplier(state.upgrades)).toBe(1);
    expect(maxDurabilityFor(state.upgrades)).toBe(100);
  });

  it('migrates legacy v4 expanded cargo (upgraded: true) to cargo level 1 and persists all upgrades', () => {
    const store = memoryStorage();
    store.setItem('', JSON.stringify({
      version: 4,
      seed: DEFAULT_SEED,
      x: 0,
      z: 0,
      yaw: 0,
      energy: 90,
      durability: 90,
      collected: [0, 3, 6, 9, 2, 5],
      discovered: true,
      repaired: [],
      spent: [4, 0, 2],
      upgraded: true,
      tick: 500,
    }));
    const legacy = readCheckpoint(store);
    expect(legacy.supplies.upgrades.cargo).toBe(1);
    expect(cargoCapacity(legacy.supplies)).toBe(24);

    // Upgrade cargo further to level 2 (30 capacity) and save/reload.
    legacy.supplies.earned = [10, 10, 10];
    legacy.supplies.cargo = [10, 10, 10];
    expect(purchaseUpgrade(legacy.supplies, 'cargo')).toBe('');
    expect(cargoCapacity(legacy.supplies)).toBe(30);
    expect(purchaseModule(legacy.supplies, 'nightVision')).toBe('');
    writeCheckpoint(store, DEFAULT_SEED, legacy, legacy.supplies, legacy.tick);

    const reloaded = readCheckpoint(store);
    expect(reloaded.supplies.upgrades.cargo).toBe(2);
    expect(reloaded.supplies.modules.nightVision).toBe(true);
    expect(cargoCapacity(reloaded.supplies)).toBe(30);
  });
});
