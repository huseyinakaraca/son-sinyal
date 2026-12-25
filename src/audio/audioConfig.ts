export type AudioCategory =
  | 'engine'
  | 'pickup'
  | 'charge'
  | 'turret'
  | 'drone'
  | 'explosion'
  | 'damage'
  | 'weather'
  | 'radar'
  | 'radio'
  | 'relay'
  | 'hit_enemy'
  | 'hit_shield'
  | 'hit_crit'
  | 'collision'
  | 'collision_heavy'
  | 'telegraph'
  | 'boss_phase'
  | 'upgrade'
  | 'achievement'
  | 'ui'
  | 'quest'
  | 'finale'
  | 'warning';

export type AudioBus = 'sfx' | 'ambience';

export interface AudioSettings {
  master: number;
  sfx: number;
  ambience: number;
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.7,
  sfx: 0.8,
  ambience: 0.55,
  muted: false,
};

export const MAX_CONCURRENT_VOICES = 8;

export const CATEGORY_COOLDOWN_MS: Partial<Record<AudioCategory, number>> = {
  hit_enemy: 55,
  hit_shield: 65,
  hit_crit: 65,
  collision: 140,
  collision_heavy: 180,
  ui: 45,
  warning: 450,
  telegraph: 300,
  turret: 60,
  drone: 90,
};

export const AUDIO_BUS: Record<AudioCategory, AudioBus> = {
  engine: 'ambience',
  weather: 'ambience',
  pickup: 'sfx',
  charge: 'sfx',
  turret: 'sfx',
  drone: 'sfx',
  explosion: 'sfx',
  damage: 'sfx',
  radar: 'sfx',
  radio: 'sfx',
  relay: 'sfx',
  hit_enemy: 'sfx',
  hit_shield: 'sfx',
  hit_crit: 'sfx',
  collision: 'sfx',
  collision_heavy: 'sfx',
  telegraph: 'sfx',
  boss_phase: 'sfx',
  upgrade: 'sfx',
  achievement: 'sfx',
  ui: 'sfx',
  quest: 'sfx',
  finale: 'sfx',
  warning: 'sfx',
};

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}
