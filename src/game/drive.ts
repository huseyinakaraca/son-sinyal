import { WORLD_LIMIT } from '../world/terrain';
import { SMALL_ROCK_SIZE, type Footprint, type Rock } from '../world/obstacles';

export const DRIVE_STEP = 1 / 60;
export const TOP_SPEED = 16;
export const FRONT_AXLE = -1.1;
export const REAR_AXLE = 1.08;
export const HALF_TRACK = 1.12;
export const WHEEL_RADIUS = 0.56;
const WHEELBASE = REAR_AXLE - FRONT_AXLE;
const ROVER_RADIUS = 1.34;
const BODY_CIRCLES = [-0.84, 0.82];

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
  steering: number;
  acceleration: number;
  yawRate: number;
}

export function createRoverState(pose: Pose): RoverState {
  return { x: pose.x, z: pose.z, yaw: pose.yaw, speed: 0, steering: 0, acceleration: 0, yawRate: 0 };
}

function approach(value: number, target: number, amount: number): number {
  return value + Math.max(-amount, Math.min(amount, target - value));
}

export function wrapAngle(angle: number): number {
  const turn = Math.PI * 2;
  return ((angle + Math.PI) % turn + turn) % turn - Math.PI;
}

function worldCoordinate(value: number): number {
  return Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, value));
}

function resolveContacts(rover: Pose, obstacles: readonly Footprint[]): boolean {
  const sin = Math.sin(rover.yaw);
  const cos = Math.cos(rover.yaw);
  for (let pass = 0; pass < 12; pass++) {
    let touching = false;
    for (const obstacle of obstacles) {
      for (const offset of BODY_CIRCLES) {
        let dx = rover.x + sin * offset - obstacle.x;
        let dz = rover.z + cos * offset - obstacle.z;
        const radius = ROVER_RADIUS + ('radius' in obstacle ? obstacle.radius : 0);
        if ('halfWidth' in obstacle) {
          const fromSide = Math.abs(dx) - obstacle.halfWidth;
          const fromEnd = Math.abs(dz) - obstacle.halfDepth;
          if (fromSide <= 0 && fromEnd <= 0) {
            if (fromSide > fromEnd) rover.x = worldCoordinate(rover.x + (radius - fromSide + 0.002) * (Math.sign(dx) || 1));
            else rover.z = worldCoordinate(rover.z + (radius - fromEnd + 0.002) * (Math.sign(dz) || 1));
            touching = true;
            continue;
          }
          dx = Math.sign(dx) * Math.max(0, fromSide);
          dz = Math.sign(dz) * Math.max(0, fromEnd);
        }
        const distanceSquared = dx * dx + dz * dz;
        if (distanceSquared >= radius * radius) continue;

        const distance = Math.sqrt(distanceSquared);
        const push = radius - distance + 0.002;
        rover.x = worldCoordinate(rover.x + (distance > 0 ? dx / distance : 1) * push);
        rover.z = worldCoordinate(rover.z + (distance > 0 ? dz / distance : 0) * push);
        touching = true;
      }
    }
    if (!touching) return true;
  }
  return false;
}

export function recoverRoverPose(rover: Pose, obstacles: readonly Footprint[]): void {
  const { x, z } = rover;
  if (resolveContacts(rover, obstacles)) return;

  // A legacy save could sit inside a newly added rock or monumental landmark collider.
  for (let radius = 2; radius <= 24; radius += 2) {
    for (let direction = 0; direction < 16; direction++) {
      const angle = direction * Math.PI / 8;
      rover.x = worldCoordinate(x + Math.cos(angle) * radius);
      rover.z = worldCoordinate(z + Math.sin(angle) * radius);
      if (resolveContacts(rover, obstacles)) return;
    }
  }
  // The launch site sits inside the rock-free trail.
  rover.x = 0;
  rover.z = 0;
}

export function stepDrive(rover: RoverState, input: DriveInput, dt: number, obstacles: readonly Footprint[] = [], traction = 1, slope = 0): number {
  const { x, z, yaw, speed } = rover;
  const clampedSlope = Math.max(-0.45, Math.min(0.45, slope));
  const gradeScale = input.throttle > 0 ? Math.max(0.68, 1 - clampedSlope * 0.55) : 1;
  const requestedSpeed = input.throttle * (input.throttle >= 0 ? TOP_SPEED * gradeScale : 6 * Math.max(0.7, 1 + clampedSlope * 0.4));
  const brake = requestedSpeed * speed < 0;
  const engine = (3.8 + 3.2 * (1 - Math.min(Math.abs(speed) / (Math.abs(requestedSpeed) || TOP_SPEED), 1))) * traction;
  const rate = (brake ? 13.5 : requestedSpeed === 0 ? 3.2 + Math.abs(speed) * 0.21 : engine) * Math.max(0.45, traction);
  const gravityAccel = -clampedSlope * 2.4;
  rover.speed = approach(speed, brake ? 0 : requestedSpeed, rate * dt);
  if (input.throttle === 0 && Math.abs(clampedSlope) > 0.04) {
    rover.speed = Math.max(-6, Math.min(TOP_SPEED, rover.speed + gravityAccel * dt * traction));
  }

  const speedRatio = rover.speed / TOP_SPEED;
  const steeringLimit = 0.61 / (1 + 7.5 * speedRatio * speedRatio);
  const turnBlend = 1 - Math.exp(-(Math.abs(rover.speed) < 5 ? 11.5 : 9) * Math.max(0.5, traction) * dt);
  rover.steering += (-input.steer * steeringLimit - rover.steering) * turnBlend;
  rover.steering = Math.max(-steeringLimit, Math.min(steeringLimit, rover.steering));
  const turn = rover.speed * Math.tan(rover.steering) / WHEELBASE * dt;
  const heading = yaw + turn / 2;
  const forwardX = -Math.sin(heading);
  const forwardZ = -Math.cos(heading);
  const travel = rover.speed * dt;
  const substeps = Math.abs(travel) > 0.5 ? Math.ceil(Math.abs(travel) / 0.45) : 1;
  let prevX = x;
  let prevZ = z;
  let prevYaw = yaw;
  const targetX = worldCoordinate(x + forwardX * travel);
  const targetZ = worldCoordinate(z + forwardZ * travel);
  const speedBeforeContact = Math.abs(rover.speed);
  const stepTurn = turn / substeps;
  const stepTravel = travel / substeps;

  for (let s = 1; s <= substeps; s++) {
    rover.yaw = wrapAngle(prevYaw + stepTurn);
    rover.x = worldCoordinate(prevX + forwardX * stepTravel);
    rover.z = worldCoordinate(prevZ + forwardZ * stepTravel);
    if (!resolveContacts(rover, obstacles)) {
      rover.x = prevX;
      rover.z = prevZ;
      rover.yaw = prevYaw;
      break;
    }
    prevX = rover.x;
    prevZ = rover.z;
    prevYaw = rover.yaw;
  }
  if (travel !== 0) {
    const progress = ((rover.x - x) * forwardX + (rover.z - z) * forwardZ) / travel;
    // Keep the tangential motion of a glancing hit while dissipating the impact.
    if (progress < 0.9999) rover.speed *= Math.sqrt(Math.max(0, progress));
  }
  rover.acceleration = (rover.speed - speed) / dt;
  rover.yawRate = wrapAngle(rover.yaw - yaw) / dt;
  return targetX === rover.x && targetZ === rover.z ? 0 : speedBeforeContact - Math.abs(rover.speed);
}

// Small rocks pass smoothly underneath with a suspension ripple; medium rocks apply gentle drag and nudge.
export function applySoftRockContacts(rover: RoverState, softRocks: readonly Rock[], dt: number): number {
  if (Math.abs(rover.speed) < 0.15) return 0;
  let bump = 0;
  for (const rock of softRocks) {
    const dx = rover.x - rock.x;
    const dz = rover.z - rock.z;
    const reach = ROVER_RADIUS + rock.radius * 0.78;
    const distSq = dx * dx + dz * dz;
    if (distSq > reach * reach) continue;
    const isMedium = rock.size >= SMALL_ROCK_SIZE;
    if (isMedium) {
      rover.speed *= Math.max(0.4, 1 - 1.8 * dt);
      const dist = Math.sqrt(distSq);
      if (dist > 0.01) {
        rover.x += (dx / dist) * 0.9 * dt;
        rover.z += (dz / dist) * 0.9 * dt;
      }
      bump = Math.max(bump, 0.85);
    } else {
      rover.speed *= Math.max(0.85, 1 - 0.15 * dt);
      bump = Math.max(bump, 0.45);
    }
  }
  return bump;
}
