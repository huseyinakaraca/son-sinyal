import { describe, expect, it } from 'vitest';
import { DRIVE_STEP, TOP_SPEED, createRoverState, recoverRoverPose, stepDrive, type DriveInput } from '../../src/game/drive';
import { readDriveInput } from '../../src/game/input';
import { WORLD_LIMIT } from '../../src/world/terrain';

const parked = () => createRoverState({ x: 0, z: 0, yaw: 0 });

describe('rover driving', () => {
  it('accelerates to top speed and stops after releasing the throttle', () => {
    const rover = parked();
    for (let tick = 0; tick < 240; tick++) stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP);
    expect(rover.speed).toBe(TOP_SPEED);
    expect(rover.z).toBeLessThan(-30);
    for (let tick = 0; tick < 240; tick++) stepDrive(rover, { throttle: 0, steer: 0 }, DRIVE_STEP);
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

  it('brakes more firmly than coasting and passes through a stop before reversing', () => {
    const coasting = { ...parked(), speed: TOP_SPEED };
    const braking = { ...coasting };
    for (let tick = 0; tick < 60; tick++) {
      stepDrive(coasting, { throttle: 0, steer: 0 }, DRIVE_STEP);
      stepDrive(braking, { throttle: -1, steer: 0 }, DRIVE_STEP);
    }
    expect(braking.speed).toBeGreaterThan(0);
    expect(braking.speed).toBeLessThan(coasting.speed);
    for (let tick = 0; tick < 60; tick++) stepDrive(braking, { throttle: -1, steer: 0 }, DRIVE_STEP);
    expect(braking.speed).toBeLessThan(0);
  });

  it('ramps in the steering and limits wheel angle at higher speeds', () => {
    const slow = parked();
    const fast = { ...parked(), speed: TOP_SPEED };
    stepDrive(slow, { throttle: 0, steer: 1 }, DRIVE_STEP);
    expect(slow.yaw).toBe(0);
    expect(slow.steering).toBeLessThan(0);
    expect(Math.abs(slow.steering)).toBeLessThan(0.15);
    for (let tick = 0; tick < 30; tick++) {
      stepDrive(slow, { throttle: 0, steer: 1 }, DRIVE_STEP);
      stepDrive(fast, { throttle: 1, steer: 1 }, DRIVE_STEP);
    }
    expect(Math.abs(slow.steering)).toBeGreaterThan(Math.abs(fast.steering) * 5);
  });

  it('stops at a rock under throttle and can reverse away', () => {
    const rover = { ...parked(), speed: TOP_SPEED };
    const obstacles = [{ x: 0, z: -8, radius: 1 }];
    for (let tick = 0; tick < 120; tick++) stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP, obstacles);
    expect(rover.z).toBeCloseTo(-4.82, 2);
    expect(rover.speed).toBe(0);
    for (let tick = 0; tick < 60; tick++) stepDrive(rover, { throttle: -1, steer: 0 }, DRIVE_STEP, obstacles);
    expect(rover.z).toBeGreaterThan(-4);
  });

  it('slides around a glancing rock contact', () => {
    const rover = { ...parked(), speed: TOP_SPEED };
    const obstacles = [{ x: 1.58, z: -8, radius: 1 }];
    for (let tick = 0; tick < 120; tick++) stepDrive(rover, { throttle: 1, steer: 0 }, DRIVE_STEP, obstacles);
    expect(rover.x).toBeLessThan(-0.6);
    expect(rover.z).toBeLessThan(-8);
    expect(rover.speed).toBeGreaterThan(4);
  });

  it('moves an old save out of a rock or the relay foundation', () => {
    const atRock = parked();
    const atRelay = parked();
    recoverRoverPose(atRock, [{ x: 0, z: 0, radius: 1 }]);
    recoverRoverPose(atRelay, [{ x: 0, z: 0, halfWidth: 3.4, halfDepth: 2.65 }]);
    expect(Math.hypot(atRock.x, atRock.z)).toBeGreaterThan(2.34);
    expect(Math.abs(atRelay.x) > 4.73 || Math.abs(atRelay.z) > 3.98).toBe(true);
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
