import { RELAYS } from '../world/obstacles';
import { structuresForSeed } from '../world/structures';
import { DAY_TICKS, solarPower } from './clock';
import type { CombatState } from './combat';
import type { Pose } from './drive';
import { ENERGY_CONFIG } from './energyConfig';
import { maxEnergyFor } from './upgrades';
import { type SupplyState } from './supplies';

export type ChargeSource = 'none' | 'solar' | 'relay' | 'station';

export interface ChargePoint {
  name: string;
  x: number;
  z: number;
  distance: number;
  bearing: number;
  cap: number;
  kind: 'station' | 'relay';
}

export function isInActiveCombat(combat: CombatState): boolean {
  for (const enemy of combat.enemies) {
    if (enemy.alive && (enemy.ai === 'alert' || enemy.ai === 'chase' || enemy.ai === 'attack')) {
      return true;
    }
  }
  for (const proj of combat.projectiles) {
    if (proj.active && !proj.fromPlayer) return true;
  }
  return false;
}

export function detectChargeSource(
  pose: Pose,
  state: SupplyState,
  seed: number,
  inCombat: boolean,
  sunlight: boolean,
  throttle: number,
  speed: number,
): ChargeSource {
  if (throttle !== 0 || Math.abs(speed) >= 0.8) return 'none';

  const maxE = maxEnergyFor(state.upgrades, state.modules);
  const station = structuresForSeed(seed).find(s => s.kind === 'station');
  if (station && state.energy < maxE) {
    if (Math.hypot(station.x - pose.x, station.z - pose.z) <= ENERGY_CONFIG.stationChargeRange) {
      return 'station';
    }
  }

  if (sunlight && state.energy < maxE) {
    return 'solar';
  }

  if (!inCombat && state.energy < ENERGY_CONFIG.relayChargeCap) {
    for (const relay of RELAYS) {
      if (!state.repaired.has(relay.id)) continue;
      if (Math.hypot(relay.x - pose.x, relay.z - pose.z) <= ENERGY_CONFIG.relayChargeRange) {
        return 'relay';
      }
    }
  }

  return 'none';
}

export function nearestChargePoint(pose: Pose, state: SupplyState, seed: number): ChargePoint {
  const station = structuresForSeed(seed).find(s => s.kind === 'station')!;
  let best: ChargePoint = {
    name: station.name,
    x: station.x,
    z: station.z,
    distance: Math.hypot(station.x - pose.x, station.z - pose.z),
    bearing: (Math.round(Math.atan2(station.x - pose.x, pose.z - station.z) * 180 / Math.PI) + 360) % 360,
    cap: ENERGY_CONFIG.stationChargeCap,
    kind: 'station',
  };

  for (const relay of RELAYS) {
    if (!state.repaired.has(relay.id)) continue;
    const distance = Math.hypot(relay.x - pose.x, relay.z - pose.z);
    if (distance < best.distance) {
      best = {
        name: relay.name,
        x: relay.x,
        z: relay.z,
        distance,
        bearing: (Math.round(Math.atan2(relay.x - pose.x, pose.z - relay.z) * 180 / Math.PI) + 360) % 360,
        cap: ENERGY_CONFIG.relayChargeCap,
        kind: 'relay',
      };
    }
  }
  return best;
}

export function canWaitForDawn(
  pose: Pose,
  tick: number,
  seed: number,
  inCombat: boolean,
): { allowed: boolean; reason: string } {
  if (solarPower(tick)) return { allowed: false, reason: 'Gündüz beklenemez' };
  if (inCombat) return { allowed: false, reason: 'Çatışmada beklenemez' };
  const inSafeZone = Math.hypot(pose.x, pose.z) <= ENERGY_CONFIG.waitSafeRadius;
  const station = structuresForSeed(seed).find(s => s.kind === 'station');
  const atStation = station !== undefined &&
    Math.hypot(station.x - pose.x, station.z - pose.z) <= ENERGY_CONFIG.waitStationRange;
  if (!inSafeZone && !atStation) return { allowed: false, reason: 'Güvenli alan veya servis gerekli' };
  return { allowed: true, reason: '' };
}

export function dawnTick(): number {
  return Math.round(ENERGY_CONFIG.dawnHour * (DAY_TICKS / 24));
}

export function isEnergyStranded(
  state: SupplyState,
  tick: number,
  chargeSource: ChargeSource,
  pose?: Pose,
  seed?: number,
  inCombat = false,
): boolean {
  if (state.energy > 0 || solarPower(tick) || chargeSource !== 'none') return false;
  if (pose && seed !== undefined) {
    const station = structuresForSeed(seed).find(s => s.kind === 'station');
    if (station && Math.hypot(station.x - pose.x, station.z - pose.z) <= ENERGY_CONFIG.stationChargeRange) {
      return false;
    }
    if (!inCombat) {
      for (const relay of RELAYS) {
        if (!state.repaired.has(relay.id)) continue;
        if (Math.hypot(relay.x - pose.x, relay.z - pose.z) <= ENERGY_CONFIG.relayChargeRange) {
          return false;
        }
      }
    }
  }
  return true;
}

export function estimateChargeRate(source: ChargeSource, solarMultiplier = 1): number {
  if (source === 'station') return ENERGY_CONFIG.stationChargeRate;
  if (source === 'relay') return ENERGY_CONFIG.relayChargeRate;
  if (source === 'solar') return ENERGY_CONFIG.solarChargeRate * solarMultiplier;
  return 0;
}

export function estimateChargeSeconds(
  current: number,
  maxEnergy: number,
  source: ChargeSource,
  solarMultiplier = 1,
): number {
  const rate = estimateChargeRate(source, solarMultiplier);
  if (rate <= 0) return 0;
  const cap = source === 'relay' ? Math.min(maxEnergy, ENERGY_CONFIG.relayChargeCap) : maxEnergy;
  const missing = cap - current;
  if (missing <= 0) return 0;
  return Math.ceil(missing / rate);
}
