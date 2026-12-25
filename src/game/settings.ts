import { DEFAULT_AUDIO_SETTINGS, clampVolume, type AudioSettings } from '../audio/audioConfig';

export type Quality = 'low' | 'medium' | 'high';
export type UiScale = 'normal' | 'large';
export type RadioMode = 'normal' | 'long' | 'manual';
export type TouchSize = 'normal' | 'large';
export type TouchHeight = 'low' | 'medium' | 'high';

export interface QualityProfile {
  pixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  fogNear: number;
  fogFar: number;
  lowParticles: boolean;
}

export function resolveQualityProfile(quality: Quality, devicePixelRatio: number, isMobile: boolean): QualityProfile {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  if (quality === 'low') {
    return {
      pixelRatio: Math.min(dpr, isMobile ? 1.15 : 1.0),
      shadows: false,
      shadowMapSize: 512,
      fogNear: 68,
      fogFar: 135,
      lowParticles: true,
    };
  }
  if (quality === 'medium') {
    return {
      pixelRatio: Math.min(dpr, isMobile ? 1.75 : 1.5),
      shadows: true,
      shadowMapSize: 1024,
      fogNear: 72,
      fogFar: 168,
      lowParticles: false,
    };
  }
  return {
    pixelRatio: Math.min(dpr, isMobile ? 2.5 : 2.0),
    shadows: true,
    shadowMapSize: isMobile ? 1536 : 2048,
    fogNear: 76,
    fogFar: 195,
    lowParticles: false,
  };
}

export interface Settings {
  quality: Quality;
  autoDefense: boolean;
  cameraShake: boolean;
  uiScale: UiScale;
  radioMode: RadioMode;
  touchSize: TouchSize;
  touchHeight: TouchHeight;
  audio: AudioSettings;
}

const SLOT = 'son-sinyal:settings';

type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

function parseAudio(raw: unknown): AudioSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_AUDIO_SETTINGS };
  const a = raw as Partial<AudioSettings>;
  return {
    master: typeof a.master === 'number' ? clampVolume(a.master) : DEFAULT_AUDIO_SETTINGS.master,
    sfx: typeof a.sfx === 'number' ? clampVolume(a.sfx) : DEFAULT_AUDIO_SETTINGS.sfx,
    ambience: typeof a.ambience === 'number' ? clampVolume(a.ambience) : DEFAULT_AUDIO_SETTINGS.ambience,
    muted: typeof a.muted === 'boolean' ? a.muted : DEFAULT_AUDIO_SETTINGS.muted,
  };
}

export function readSettings(storage: SettingsStorage | undefined, isMobile = false): Settings {
  const defaultQuality: Quality = isMobile ? 'medium' : 'high';
  try {
    const raw = storage?.getItem(SLOT);
    const saved: unknown = raw ? JSON.parse(raw) : undefined;
    if (saved && typeof saved === 'object') {
      const { quality, autoDefense, cameraShake, uiScale, radioMode, touchSize, touchHeight, audio } = saved as Partial<Settings>;
      return {
        quality: quality === 'low' || quality === 'medium' || quality === 'high' ? quality : defaultQuality,
        autoDefense: typeof autoDefense === 'boolean' ? autoDefense : true,
        cameraShake: typeof cameraShake === 'boolean' ? cameraShake : true,
        uiScale: uiScale === 'large' ? 'large' : 'normal',
        radioMode: radioMode === 'long' || radioMode === 'manual' ? radioMode : 'normal',
        touchSize: touchSize === 'large' ? 'large' : 'normal',
        touchHeight: touchHeight === 'low' || touchHeight === 'high' ? touchHeight : 'medium',
        audio: parseAudio(audio),
      };
    }
  } catch {
    // Unreadable settings fall back to the default look.
  }
  return {
    quality: defaultQuality,
    autoDefense: true,
    cameraShake: true,
    uiScale: 'normal',
    radioMode: 'normal',
    touchSize: 'normal',
    touchHeight: 'medium',
    audio: { ...DEFAULT_AUDIO_SETTINGS },
  };
}

export function writeSettings(storage: SettingsStorage | undefined, settings: Settings): void {
  try {
    storage?.setItem(SLOT, JSON.stringify({
      quality: settings.quality,
      autoDefense: settings.autoDefense,
      cameraShake: settings.cameraShake,
      uiScale: settings.uiScale,
      radioMode: settings.radioMode,
      touchSize: settings.touchSize,
      touchHeight: settings.touchHeight,
      audio: settings.audio,
    }));
  } catch {
    // Storage limits must not interrupt the menu.
  }
}
