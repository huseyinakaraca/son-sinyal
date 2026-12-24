import { DRIVE_STEP } from './drive';

export const DAY_TICKS = Math.round(600 / DRIVE_STEP);
const HOUR = DAY_TICKS / 24;
export const START_TICK = 7 * HOUR;

export function nextTick(tick: number): number {
  return (tick + 1) % DAY_TICKS;
}

export function solarPower(tick: number): boolean {
  return tick >= 6 * HOUR && tick < 18 * HOUR;
}

export function clockText(tick: number): string {
  const minutes = Math.floor(tick * 1440 / DAY_TICKS);
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
  return hours + ':' + String(minutes % 60).padStart(2, '0');
}

export function sunAngle(tick: number): number {
  return (tick / DAY_TICKS - 0.25) * Math.PI * 2;
}
