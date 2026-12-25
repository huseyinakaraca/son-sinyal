import { describe, expect, it } from 'vitest';
import { clockText, DAY_TICKS, nextTick, solarPower, START_TICK, sunAngle } from '../../src/game/clock';
import { DRIVE_STEP } from '../../src/game/drive';
import { createSupplies, stepSupplies } from '../../src/game/supplies';
import { readCheckpoint, writeCheckpoint } from '../../src/game/save';

describe('solar cycle', () => {
  it('wraps at midnight and returns to the starting minute after exactly 600 seconds', () => {
    expect(clockText(START_TICK)).toBe('07:00');
    expect(clockText(DAY_TICKS - 1)).toBe('23:59');
    expect(clockText(nextTick(DAY_TICKS - 1))).toBe('00:00');
    let tick = START_TICK;
    for (let i = 0; i < 600 / DRIVE_STEP; i++) tick = nextTick(tick);
    expect(tick).toBe(START_TICK);
    expect(Math.sin(sunAngle(DAY_TICKS - 1))).toBeCloseTo(Math.sin(sunAngle(0)), 5);
  });

  it('charges from 06:00 until 18:00 and still consumes energy at night', () => {
    const state = createSupplies(10);
    for (const tick of [0, DAY_TICKS / 4 - 1, 3 * DAY_TICKS / 4, DAY_TICKS - 1]) {
      stepSupplies(state, 0, 0, 1, solarPower(tick));
      expect(state.energy).toBe(10);
    }
    for (const tick of [DAY_TICKS / 4, 3 * DAY_TICKS / 4 - 1]) stepSupplies(state, 0, 0, 1, solarPower(tick));
    expect(state.energy).toBe(20);
    stepSupplies(state, 1, 0, 1, solarPower(0));
    expect(state.energy).toBeCloseTo(16.4);
  });

  it('loads an old v4 checkpoint at sunrise and preserves exact night ticks on save', () => {
    let raw = JSON.stringify({ version: 4, seed: 1, x: 5, z: 2, yaw: 0, energy: 21, spent: [0, 0, 0] });
    const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
    const old = readCheckpoint(storage);
    expect(old.tick).toBe(START_TICK);
    writeCheckpoint(storage, old.seed, old, old.supplies, DAY_TICKS - 7);
    expect(readCheckpoint(storage).tick).toBe(DAY_TICKS - 7);
    raw = JSON.stringify({ ...JSON.parse(raw), tick: -1 });
    expect(readCheckpoint(storage)).toEqual(old);
  });
});
