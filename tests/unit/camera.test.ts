import { describe, expect, it } from 'vitest';
import { cameraLimit } from '../../src/game/camera';

const flat = () => 0;
const from = { x: 0, y: 1.5, z: 0 };
const to = { x: 0, y: 1.5, z: 10 };
const clearance = 0.35;

describe('TPS camera clearance', () => {
  it('keeps the full boom length on a clear path and retracts before a rock', () => {
    const rock = { x: 0, y: 0.5, z: 6, size: 1.5, radius: 2.025, slot: 0 };
    expect(cameraLimit(from, to, flat, [], [], clearance)).toBe(1);
    expect(cameraLimit(from, to, flat, [rock], [], clearance)).toBeCloseTo(0.3625, 4);
    expect(cameraLimit({ ...from, y: 3 }, { ...to, y: 3 }, flat, [rock], [], clearance)).toBe(1);
  });

  it('clips before the first wall even when the final camera position is clear', () => {
    const wall = { min: { x: -1, y: 0, z: 4 }, max: { x: 1, y: 4, z: 4.2 } };
    expect(cameraLimit(from, to, flat, [], [wall], clearance)).toBeCloseTo(0.365, 4);
  });

  it('keeps the boom above a ridge that blocks the middle of the path', () => {
    const ridge = (_x: number, z: number) => Math.max(0, 2 - Math.abs(z - 5));
    const result = cameraLimit(from, to, ridge, [], [], clearance);
    expect(result).toBeGreaterThan(0.39);
    expect(result).toBeLessThan(0.4);
    expect(from.y - ridge(0, result * to.z)).toBeGreaterThanOrEqual(clearance + 0.18);
  });
});
