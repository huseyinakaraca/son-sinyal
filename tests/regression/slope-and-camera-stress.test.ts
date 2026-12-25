import { describe, expect, it } from 'vitest';
import { cameraLimit } from '../../src/game/camera';
import { DRIVE_STEP, createRoverState, stepDrive } from '../../src/game/drive';
import { structuresForSeed } from '../../src/world/structures';
import { DEFAULT_SEED } from '../../src/world/terrain';

describe('v0.9.7 driving slope and camera stress tests', () => {
  it('slows down on steep uphill grades and rolls gently faster downhill', () => {
    const flat = createRoverState({ x: 0, z: 0, yaw: 0 });
    const uphill = createRoverState({ x: 0, z: 0, yaw: 0 });
    const downhill = createRoverState({ x: 0, z: 0, yaw: 0 });
    for (let i = 0; i < 180; i++) {
      stepDrive(flat, { throttle: 1, steer: 0 }, DRIVE_STEP, [], 1, 0);
      stepDrive(uphill, { throttle: 1, steer: 0 }, DRIVE_STEP, [], 1, 0.35);
      stepDrive(downhill, { throttle: 1, steer: 0 }, DRIVE_STEP, [], 1, -0.3);
    }
    expect(uphill.speed).toBeLessThan(flat.speed);
    expect(downhill.speed).toBeGreaterThanOrEqual(flat.speed);
  });

  it('reduces braking & steering snap on icy ground without losing control', () => {
    const dry = createRoverState({ x: 0, z: 0, yaw: 0 });
    const ice = createRoverState({ x: 0, z: 0, yaw: 0 });
    dry.speed = 12;
    ice.speed = 12;
    for (let i = 0; i < 40; i++) {
      stepDrive(dry, { throttle: 0, steer: 1 }, DRIVE_STEP, [], 1.0, 0);
      stepDrive(ice, { throttle: 0, steer: 1 }, DRIVE_STEP, [], 0.58, 0);
    }
    expect(ice.speed).toBeGreaterThan(dry.speed);
    expect(Math.abs(ice.yaw)).toBeGreaterThan(0);
  });

  it('keeps TPS camera clear of all 8 structure bounding boxes', () => {
    for (const s of structuresForSeed(DEFAULT_SEED)) {
      const box = {
        min: { x: s.x - s.halfWidth, y: s.y - 1, z: s.z - s.halfDepth },
        max: { x: s.x + s.halfWidth, y: s.y + s.height, z: s.z + s.halfDepth },
      };
      const from = { x: s.x, y: s.y + 2, z: s.z + s.halfDepth + 1.5 };
      const to = { x: s.x, y: s.y + 2, z: s.z - s.halfDepth - 6 };
      const limit = cameraLimit(from, to, () => s.y, [], [box], 0.34);
      expect(limit).toBeLessThan(1);
    }
  });
});
