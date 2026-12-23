import './style.css';
import { DRIVE_STEP, TOP_SPEED, createRoverState, recoverRoverPose, stepDrive, wrapAngle, type DriveInput } from './game/drive';
import { Controls } from './game/input';
import { readCheckpoint, writeCheckpoint } from './game/save';
import { GameScene } from './render/scene';
import { NearbyObstacles } from './world/obstacles';

const DIRECTIONS = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

function coordinate(axis: string, value: number): string {
  const whole = Math.round(value);
  return `${axis} ${whole < 0 ? '-' : '+'}${String(Math.abs(whole)).padStart(4, '0')}`;
}

function start(): void {
  let storage: Storage | undefined;
  try {
    storage = window.localStorage;
  } catch {
    // Driving is also available when the browser blocks storage access.
  }
  const savedPose = readCheckpoint(storage);
  const { seed } = savedPose;
  const obstacles = new NearbyObstacles(seed);
  const rover = createRoverState(savedPose);
  obstacles.update(rover.x, rover.z);
  recoverRoverPose(rover, obstacles.footprints);
  obstacles.update(rover.x, rover.z);
  const previous = { ...rover };
  const drawn = { ...rover };
  const scene = new GameScene(document.querySelector<HTMLElement>('#viewport')!, seed);
  const controls = new Controls(scene.canvas, (dx, dy) => scene.orbit(dx, dy));
  const drive: DriveInput = { throttle: 0, steer: 0 };

  document.querySelector('#center-camera')!.addEventListener('click', () => scene.centerCamera());
  const speed = document.querySelector<HTMLElement>('#speed')!;
  const speedFill = document.querySelector<HTMLElement>('#speed-fill')!;
  const bearing = document.querySelector<HTMLElement>('#bearing')!;
  const cardinal = document.querySelector<HTMLElement>('#cardinal')!;
  const coordinateX = document.querySelector<HTMLElement>('#coordinate-x')!;
  const coordinateZ = document.querySelector<HTMLElement>('#coordinate-z')!;

  const updateTelemetry = () => {
    const degrees = (Math.round(-rover.yaw * 180 / Math.PI) + 360) % 360;
    speed.textContent = String(Math.round(Math.abs(rover.speed) * 3.6)).padStart(2, '0');
    speedFill.style.transform = `scaleX(${Math.abs(rover.speed) / TOP_SPEED})`;
    bearing.textContent = `${String(degrees).padStart(3, '0')}°`;
    cardinal.textContent = DIRECTIONS[Math.round(degrees / 45) % DIRECTIONS.length];
    coordinateX.textContent = coordinate('X', rover.x);
    coordinateZ.textContent = coordinate('Z', rover.z);
  };

  const checkpoint = () => {
    if (savedPose.x === rover.x && savedPose.z === rover.z && savedPose.yaw === rover.yaw) return;
    writeCheckpoint(storage, seed, rover);
    savedPose.x = rover.x;
    savedPose.z = rover.z;
    savedPose.yaw = rover.yaw;
  };
  window.addEventListener('pagehide', checkpoint);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) checkpoint();
  });

  let accumulator = 0;
  let lastTime = performance.now();
  let telemetryAt = -Infinity;
  let checkpointAt = lastTime;
  const frame = (now: number) => {
    const delta = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    accumulator += delta;
    controls.sample(drive);
    while (accumulator >= DRIVE_STEP) {
      Object.assign(previous, rover);
      obstacles.update(rover.x, rover.z);
      stepDrive(rover, drive, DRIVE_STEP, obstacles.footprints);
      accumulator -= DRIVE_STEP;
    }
    const alpha = accumulator / DRIVE_STEP;
    drawn.x = previous.x + (rover.x - previous.x) * alpha;
    drawn.z = previous.z + (rover.z - previous.z) * alpha;
    drawn.yaw = previous.yaw + wrapAngle(rover.yaw - previous.yaw) * alpha;
    drawn.speed = previous.speed + (rover.speed - previous.speed) * alpha;
    drawn.steering = previous.steering + (rover.steering - previous.steering) * alpha;
    drawn.acceleration = rover.acceleration;
    drawn.yawRate = rover.yawRate;
    scene.draw(drawn, delta, obstacles.rocks);

    if (now - telemetryAt >= 80) {
      updateTelemetry();
      telemetryAt = now;
    }
    if (now - checkpointAt >= 3000) {
      checkpoint();
      checkpointAt = now;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

try {
  start();
} catch (error) {
  console.error(error);
  const message = document.querySelector<HTMLElement>('#game-error')!;
  message.textContent = 'Sahne başlatılamadı. WebGL 2 destekleyen ve donanım hızlandırması açık bir tarayıcıyla yeniden dene.';
  message.hidden = false;
}
