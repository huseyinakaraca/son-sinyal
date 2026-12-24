export type AudioCategory = 'engine' | 'pickup' | 'charge' | 'turret' | 'drone' | 'damage' | 'weather' | 'ui' | 'quest' | 'warning';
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

export interface AudioAssetSpec {
  id: AudioCategory;
  bus: AudioBus;
  file: string;
  loop: boolean;
  label: string;
}

// Optional user-supplied open-license audio files under public/audio/.
// When absent, AudioManager remains silently armed without errors or downloads.
export const AUDIO_MANIFEST: readonly AudioAssetSpec[] = [
  { id: 'engine', bus: 'ambience', file: './audio/engine.ogg', loop: true, label: 'Motor ve tekerlek' },
  { id: 'weather', bus: 'ambience', file: './audio/weather.ogg', loop: true, label: 'Fırtına ve çevre ambiyansı' },
  { id: 'pickup', bus: 'sfx', file: './audio/pickup.ogg', loop: false, label: 'Kaynak toplama' },
  { id: 'charge', bus: 'sfx', file: './audio/charge.ogg', loop: false, label: 'Şarj başlangıcı' },
  { id: 'turret', bus: 'sfx', file: './audio/turret.ogg', loop: false, label: 'Taret atışı' },
  { id: 'drone', bus: 'sfx', file: './audio/drone.ogg', loop: false, label: 'Drone atışı ve imha' },
  { id: 'damage', bus: 'sfx', file: './audio/damage.ogg', loop: false, label: 'Hasar darbesi' },
  { id: 'ui', bus: 'sfx', file: './audio/ui.ogg', loop: false, label: 'Menü etkileşimi' },
  { id: 'quest', bus: 'sfx', file: './audio/quest.ogg', loop: false, label: 'Görev başarısı' },
  { id: 'warning', bus: 'sfx', file: './audio/warning.ogg', loop: false, label: 'Kritik uyarı' },
];

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}
