export type UpgradeKey = 'battery' | 'engine' | 'armor' | 'cargo' | 'radar' | 'solar' | 'turret';
export type ModuleKey = 'auxBattery' | 'sideArmor' | 'radarDish' | 'nightVision' | 'envShield';

export interface UpgradeLevels {
  battery: number;
  engine: number;
  armor: number;
  cargo: number;
  radar: number;
  solar: number;
  turret: number;
}

export interface InstalledModules {
  auxBattery: boolean;
  sideArmor: boolean;
  radarDish: boolean;
  nightVision: boolean;
  envShield: boolean;
}

export interface UpgradeTrackSpec {
  key: UpgradeKey;
  name: string;
  effect: string;
  costs: readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
}

export interface ModuleSpec {
  key: ModuleKey;
  name: string;
  effect: string;
  cost: readonly [number, number, number];
}

export const MAX_UPGRADE_LEVEL = 3;

export const UPGRADE_TRACKS: readonly UpgradeTrackSpec[] = [
  { key: 'battery', name: 'Batarya Kapasitesi', effect: '+25 maks enerji', costs: [[2, 1, 0], [3, 2, 1], [4, 3, 2]] },
  { key: 'engine', name: 'Motor Verimliliği', effect: '-%12 sürüş tüketimi', costs: [[2, 1, 1], [3, 2, 1], [4, 2, 2]] },
  { key: 'armor', name: 'Araç Zırhı', effect: '+25 maks dayanıklılık', costs: [[2, 0, 1], [4, 0, 2], [6, 1, 2]] },
  { key: 'cargo', name: 'Kargo Kapasitesi', effect: '+6 birim kapasite', costs: [[4, 0, 2], [5, 1, 2], [6, 2, 3]] },
  { key: 'radar', name: 'Radar Menzili', effect: '+18 m radar menzili', costs: [[2, 1, 1], [3, 1, 2], [4, 2, 3]] },
  { key: 'solar', name: 'Güneş Paneli', effect: '+%25 şarj hızı', costs: [[2, 1, 1], [3, 2, 2], [4, 3, 2]] },
  { key: 'turret', name: 'Taret Sistemi', effect: '+6 hasar · -%12 maliyet', costs: [[2, 1, 1], [4, 2, 2], [5, 2, 3]] },
];

export const MODULE_SPECS: readonly ModuleSpec[] = [
  { key: 'auxBattery', name: 'Ek Batarya Modülü', effect: '+35 maks enerji', cost: [3, 4, 2] },
  { key: 'sideArmor', name: 'Güçlendirilmiş Yan Zırh', effect: '-%22 alınan hasar', cost: [6, 1, 2] },
  { key: 'radarDish', name: 'Gelişmiş Radar Anteni', effect: '+25 m radar menzili', cost: [3, 2, 4] },
  { key: 'nightVision', name: 'Gece Görüş Desteği', effect: 'Gece güçlü far & görüş', cost: [2, 3, 3] },
  { key: 'envShield', name: 'Çevre Kalkanı', effect: '-%45 fırtına & lav etkisi', cost: [5, 3, 3] },
];

export function defaultUpgrades(): UpgradeLevels {
  return { battery: 0, engine: 0, armor: 0, cargo: 0, radar: 0, solar: 0, turret: 0 };
}

export function defaultModules(): InstalledModules {
  return { auxBattery: false, sideArmor: false, radarDish: false, nightVision: false, envShield: false };
}

export function maxEnergyFor(upgrades: UpgradeLevels, modules: InstalledModules): number {
  return 100 + upgrades.battery * 25 + (modules.auxBattery ? 35 : 0);
}

export function maxDurabilityFor(upgrades: UpgradeLevels): number {
  return 100 + upgrades.armor * 25;
}

export function cargoCapacityFor(upgrades: UpgradeLevels): number {
  return 18 + upgrades.cargo * 6;
}

export function radarRangeFor(upgrades: UpgradeLevels, modules: InstalledModules): number {
  return 60 + upgrades.radar * 18 + (modules.radarDish ? 25 : 0);
}

export function solarRateMultiplier(upgrades: UpgradeLevels): number {
  return 1 + upgrades.solar * 0.25;
}

export function engineDrainMultiplier(upgrades: UpgradeLevels): number {
  return Math.max(0.55, 1 - upgrades.engine * 0.12);
}

export function turretDamageBonus(upgrades: UpgradeLevels): number {
  return upgrades.turret * 6;
}

export function turretCostMultiplier(upgrades: UpgradeLevels): number {
  return Math.max(0.58, 1 - upgrades.turret * 0.12);
}

export function damageTakenMultiplier(modules: InstalledModules): number {
  return modules.sideArmor ? 0.78 : 1;
}

export function hazardMultiplier(modules: InstalledModules): number {
  return modules.envShield ? 0.55 : 1;
}
