import { RELAYS, type Relay } from '../world/obstacles';
import type { Pose } from './drive';
import type { SupplyState } from './supplies';

export const REPAIR_RANGE = 9;
export const DISCOVERY_RANGE = 25;

export function distanceTo(pose: Pose, relay: Relay): number {
  return Math.hypot(relay.x - pose.x, relay.z - pose.z);
}

export function bearingTo(pose: Pose, relay: Relay): number {
  return (Math.round(Math.atan2(relay.x - pose.x, pose.z - relay.z) * 180 / Math.PI) + 360) % 360;
}

export function nearestRelay(pose: Pose, state: SupplyState): Relay | undefined {
  let nearest: Relay | undefined;
  let best = Infinity;
  for (const relay of RELAYS) {
    if (state.repaired.has(relay.id)) continue;
    const distance = distanceTo(pose, relay);
    if (distance < best) {
      nearest = relay;
      best = distance;
    }
  }
  return nearest;
}

export function discoverRelay(pose: Pose, state: SupplyState): boolean {
  if (state.discovered || !RELAYS.some(relay => distanceTo(pose, relay) <= DISCOVERY_RANGE)) return false;
  state.discovered = true;
  return true;
}

export function repairRelay(pose: Pose, state: SupplyState): boolean {
  const target = nearestRelay(pose, state);
  if (!target || distanceTo(pose, target) > REPAIR_RANGE || state.cargo[0] < 1 || state.cargo[2] < 1) return false;
  state.cargo[0]--;
  state.cargo[2]--;
  state.repaired.add(target.id);
  state.discovered = true;
  return true;
}
