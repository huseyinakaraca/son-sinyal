import { describe, expect, it } from 'vitest';
import { createRoverState, stepDrive } from '../../src/game/drive';
import { CARGO_CAPACITY, ResourceField, collectNearby, createSupplies, drivePower, stepSupplies } from '../../src/game/supplies';

describe('rover supplies', () => {
  it('drains energy while applying throttle and recharges when released', () => {
    const supplies = createSupplies(4);
    const input = { throttle: 1, steer: 0 };
    const powered = { ...input };
    stepSupplies(supplies, 1, 0, 2);
    drivePower(supplies, input, powered);
    expect(supplies.energy).toBe(0);
    expect(powered.throttle).toBe(0);
    stepSupplies(supplies, 0, 0, 30);
    expect(supplies.energy).toBe(100);
  });

  it('uses impact speed for damage and keeps a damaged rover mobile', () => {
    const rover = { ...createRoverState({ x: 0, z: 0, yaw: 0 }), speed: 12 };
    const impact = stepDrive(rover, { throttle: 1, steer: 0 }, 1 / 60, [{ x: 0, z: -3.21, radius: 1 }]);
    expect(impact).toBeGreaterThan(3);
    const supplies = createSupplies(100, 10);
    stepSupplies(supplies, 0, impact, 1 / 60);
    expect(supplies.durability).toBe(0);
    const output = { throttle: 0, steer: 0 };
    drivePower(supplies, { throttle: 1, steer: 0 }, output);
    expect(output.throttle).toBe(0.3);
  });

  it('keeps deposits stable and applies capacity and duplicate checks', () => {
    const field = new ResourceField(2038);
    field.update(0, 0);
    const starter = field.sites.find(site => site.x === 0.65 && site.z === -12)!;
    expect(starter.kind).toBe(0);
    const state = createSupplies();
    expect(collectNearby(state, [starter], { x: 0, z: -10, yaw: 0 })).toEqual(starter);
    field.update(130, 130);
    field.update(0, 0);
    expect(field.sites).toContainEqual(starter);
    expect(collectNearby(state, [starter], { ...starter, yaw: 0 })).toBeUndefined();
    expect(state.cargo).toEqual([1, 0, 0]);
    const full = createSupplies(100, 100, Array.from({ length: CARGO_CAPACITY }, (_, i) => i));
    expect(collectNearby(full, [starter], { ...starter, yaw: 0 })).toBeUndefined();
    expect(full.collected.size).toBe(CARGO_CAPACITY);
  });
});
