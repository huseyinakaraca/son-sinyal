import { describe, expect, it } from 'vitest';
import { DAY_TICKS, START_TICK } from '../../src/game/clock';
import { createCombatState, stepCombat } from '../../src/game/combat';
import { DRIVE_STEP } from '../../src/game/drive';
import {
  canWaitForDawn,
  dawnTick,
  detectChargeSource,
  isEnergyStranded,
  isInActiveCombat,
  nearestChargePoint,
} from '../../src/game/energy';
import { ENERGY_CONFIG } from '../../src/game/energyConfig';
import { cargoSize, createSupplies, maintain, recoverRoverSupplies, stepSupplies } from '../../src/game/supplies';
import { RELAYS } from '../../src/world/obstacles';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED, groundHeight } from '../../src/world/terrain';

const NIGHT_TICK = Math.round(DAY_TICKS * 0.92);

describe('energy balance and charging stations', () => {
  it('charges slowly at repaired relays up to 60% and blocks charging during combat or at offline relays', () => {
    const relay = RELAYS[0];
    const pose = { x: relay.x, z: relay.z + 6, yaw: 0 };

    // Unrepaired relay provides no night charge.
    const offlineState = createSupplies(20);
    expect(detectChargeSource(pose, offlineState, DEFAULT_SEED, false, false, 0, 0)).toBe('none');

    // Repaired relay charges slowly at night up to 60%.
    const activeState = createSupplies(58, 100, [0, 2], [relay.id]);
    expect(detectChargeSource(pose, activeState, DEFAULT_SEED, false, false, 0, 0)).toBe('relay');
    stepSupplies(activeState, 0, 0, 5, false, 0, 'relay');
    expect(activeState.energy).toBe(ENERGY_CONFIG.relayChargeCap);
    expect(detectChargeSource(pose, activeState, DEFAULT_SEED, false, false, 0, 0)).toBe('none');

    // Combat blocks relay charging.
    activeState.energy = 30;
    expect(detectChargeSource(pose, activeState, DEFAULT_SEED, true, false, 0, 0)).toBe('none');
  });

  it('charges rapidly at the safe service station up to 100% even at night', () => {
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'station')!;
    const pose = { x: station.x, z: station.z + 5, yaw: 0 };
    const state = createSupplies(20);

    expect(detectChargeSource(pose, state, DEFAULT_SEED, false, false, 0, 0)).toBe('station');
    stepSupplies(state, 0, 0, 10, false, 0, 'station');
    expect(state.energy).toBe(100);
    expect(detectChargeSource(pose, state, DEFAULT_SEED, false, false, 0, 0)).toBe('none');
  });

  it('increases energy crystal recharge to 30 points and uses economic driving drain', () => {
    const state = createSupplies(40, 100, [1]);
    expect(maintain(state, 1)).toBe('');
    expect(state.energy).toBe(70);

    const lowSpeed = createSupplies(50);
    const highSpeed = createSupplies(50);
    stepSupplies(lowSpeed, 1, 0, 1, false, 0.1, 'none');
    stepSupplies(highSpeed, 1, 0, 1, false, 1.0, 'none');
    expect(lowSpeed.energy).toBeGreaterThan(highSpeed.energy);
  });

  it('reserves 10% energy by pausing auto-defense while keeping manual firing available', () => {
    const combat = createCombatState(DEFAULT_SEED);
    const scout = combat.enemies[0];
    scout.x = 0;
    scout.z = -60;
    scout.y = groundHeight(0, -60, DEFAULT_SEED) + 2.1;
    scout.homeX = 0;
    scout.homeZ = -60;
    scout.ai = 'chase';

    const rover = { x: 0, z: -42, yaw: 0 };
    const state = createSupplies(9.5, 100);

    // Aim turret first.
    for (let i = 0; i < 30; i++) {
      stepCombat(combat, rover, state, false, [], DEFAULT_SEED, DRIVE_STEP, true);
    }
    // Auto-defense must NOT fire below 10% energy.
    expect(state.energy).toBe(9.5);
    expect(isInActiveCombat(combat)).toBe(true);

    // Manual fire still works and costs 0.8 energy.
    expect(stepCombat(combat, rover, state, true, [], DEFAULT_SEED, DRIVE_STEP, true)).toBe(true);
    expect(state.energy).toBeCloseTo(9.5 - ENERGY_CONFIG.turretShotCost, 4);
  });
});

describe('night survival, wait-for-dawn and stranding recovery', () => {
  it('allows waiting until 06:00 only at night, out of combat, inside safe zone or station', () => {
    const station = structuresForSeed(DEFAULT_SEED).find(s => s.kind === 'station')!;
    expect(dawnTick()).toBe(Math.round(DAY_TICKS / 4));
    expect(canWaitForDawn({ x: 0, z: 0, yaw: 0 }, START_TICK, DEFAULT_SEED, false).allowed).toBe(false);
    expect(canWaitForDawn({ x: 0, z: 0, yaw: 0 }, NIGHT_TICK, DEFAULT_SEED, true).allowed).toBe(false);
    expect(canWaitForDawn({ x: 200, z: 200, yaw: 0 }, NIGHT_TICK, DEFAULT_SEED, false).allowed).toBe(false);
    expect(canWaitForDawn({ x: 0, z: 0, yaw: 0 }, NIGHT_TICK, DEFAULT_SEED, false).allowed).toBe(true);
    expect(canWaitForDawn({ x: station.x, z: station.z + 5, yaw: 0 }, NIGHT_TICK, DEFAULT_SEED, false).allowed).toBe(true);
  });

  it('finds the nearest active charge point and recovers energy-stranded rovers without duplicating cargo', () => {
    const relay = RELAYS[1];
    const state = createSupplies(0, 80, [0, 1, 2], [relay.id]);
    const nearRelay = nearestChargePoint({ x: relay.x + 10, z: relay.z, yaw: 0 }, state, DEFAULT_SEED);
    expect(nearRelay.kind).toBe('relay');
    expect(nearRelay.name).toBe(relay.name);

    const cargoBefore = cargoSize(state);
    expect(isEnergyStranded(state, NIGHT_TICK, 'none')).toBe(true);
    expect(isEnergyStranded(state, NIGHT_TICK, 'relay')).toBe(false);
    expect(isEnergyStranded(state, START_TICK, 'none')).toBe(false);

    recoverRoverSupplies(state);
    expect(state.energy).toBe(ENERGY_CONFIG.recoveryEnergy);
    expect(state.durability).toBe(80);
    expect(cargoSize(state)).toBe(cargoBefore);
    expect(state.repaired.has(relay.id)).toBe(true);
  });
});
