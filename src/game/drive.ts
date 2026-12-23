import { WORLD_LIMIT } from '../world/terrain';

export const DRIVE_STEP = 1 / 60;
export const TOP_SPEED = 16;

export interface DriveInput {
  throttle: number;
  steer: number;
}

export interface Pose {
  x: number;
  z: number;
  yaw: number;
}

export interface RoverState extends Pose {
  speed: number;
}

function approach(value: number, target: number, amount: number): number {
  return value + Math.max(-amount, Math.min(amount, target - value));
}

export function wrapAngle(angle: number): number {
  const turn = Math.PI * 2;
  return ((angle + Math.PI) % turn + turn) % turn - Math.PI;
}

export function stepDrive(rover: RoverState, input: DriveInput, dt: number): void {
  const { throttle, steer } = input;
  const targetSpeed = throttle * (throttle >= 0 ? TOP_SPEED : 6);
  const braking = throttle === 0 || Math.sign(targetSpeed) !== Math.sign(rover.speed);
  rover.speed = approach(rover.speed, targetSpeed, dt * (braking ? 14 : 9));
  const steeringRate = Math.min(Math.abs(rover.speed) / 2.8, 1);
  rover.yaw = wrapAngle(rover.yaw - steer * 1.5 * steeringRate * Math.sign(rover.speed) * dt);
  const dx = -Math.sin(rover.yaw) * rover.speed * dt;
  const dz = -Math.cos(rover.yaw) * rover.speed * dt;
  rover.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, rover.x + dx));
  rover.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, rover.z + dz));
}
