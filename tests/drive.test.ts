import { describe, expect, it } from 'vitest';
import { DRIVE_STEP, TOP_SPEED, stepDrive, type DriveInput } from '../src/game/drive';
import { readDriveInput } from '../src/game/input';
import { WORLD_LIMIT } from '../src/world/terrain';

const parked = () => ({ x: 0, z: 0, yaw: 0, speed: 0 });

describe('rover driving', () => {
  it('accelerates to top speed and stops after releasing the throttle', () => {
    const rover = parked();
    for (let tick = 0; tick < 180; tick++) stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP);
    expect(rover.speed).toBe(TOP_SPEED);
    expect(rover.z).toBeLessThan(-30);
    for (let tick = 0; tick < 100; tick++) stepDrive(rover, { throttle: 0, steer: 0 }, DRIVE_STEP);
    expect(rover.speed).toBe(0);
    expect(rover.x).toBe(0);
  });

  it('turns right under forward throttle and reverses steering in reverse', () => {
    const forward = parked();
    const reverse = parked();
    for (let tick = 0; tick < 45; tick++) {
      stepDrive(forward, { throttle: 1, steer: 1 }, DRIVE_STEP);
      stepDrive(reverse, { throttle: -1, steer: 1 }, DRIVE_STEP);
    }
    expect(forward.yaw).toBeLessThan(0);
    expect(forward.x).toBeGreaterThan(0);
    expect(reverse.yaw).toBeGreaterThan(0);
    expect(reverse.z).toBeGreaterThan(0);
  });

  it('limits travel to the supported world coordinates', () => {
    const rover = { ...parked(), z: -WORLD_LIMIT, speed: TOP_SPEED };
    stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP);
    expect(rover.z).toBe(-WORLD_LIMIT);
  });
});

describe('drive input', () => {
  it('combines gas and steering, ignoring duplicate bindings', () => {
    const input: DriveInput = { throttle: 0, steer: 0 };
    readDriveInput(['forward', 'forward', 'right'], input);
    expect(input).toEqual({ throttle: 1, steer: 1 });
    readDriveInput(['forward', 'reverse', 'left', 'right'], input);
    expect(input).toEqual({ throttle: 0, steer: 0 });
    readDriveInput([], input);
    expect(input).toEqual({ throttle: 0, steer: 0 });
  });
});
