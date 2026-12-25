import { DEFAULT_AUDIO_SETTINGS, clampVolume, type AudioSettings } from './audioConfig';

export type Quality = 'low' | 'high';
export type UiScale = 'normal' | 'large';
export type RadioMode = 'normal' | 'long' | 'manual';

export interface Settings {
  quality: Quality;
  autoDefense: boolean;
  cameraShake: boolean;
  uiScale: UiScale;
  radioMode: RadioMode;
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

export function readSettings(storage: SettingsStorage | undefined): Settings {
  try {
    const raw = storage?.getItem(SLOT);
    const saved: unknown = raw ? JSON.parse(raw) : undefined;
    if (saved && typeof saved === 'object') {
      const { quality, autoDefense, cameraShake, uiScale, radioMode, audio } = saved as Partial<Settings>;
      return {
        quality: quality === 'low' || quality === 'high' ? quality : 'high',
        autoDefense: typeof autoDefense === 'boolean' ? autoDefense : true,
        cameraShake: typeof cameraShake === 'boolean' ? cameraShake : true,
        uiScale: uiScale === 'large' ? 'large' : 'normal',
        radioMode: radioMode === 'long' || radioMode === 'manual' ? radioMode : 'normal',
        audio: parseAudio(audio),
      };
    }
  } catch {
    // Unreadable settings fall back to the default look.
  }
  return {
    quality: 'high',
    autoDefense: true,
    cameraShake: true,
    uiScale: 'normal',
    radioMode: 'normal',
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
      audio: settings.audio,
    }));
  } catch {
    // Storage limits must not interrupt the menu.
  }
}
