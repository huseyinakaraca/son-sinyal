export type Quality = 'low' | 'high';

export interface Settings {
  quality: Quality;
}

const SLOT = 'son-sinyal:settings';

type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readSettings(storage: SettingsStorage | undefined): Settings {
  try {
    const raw = storage?.getItem(SLOT);
    const saved: unknown = raw ? JSON.parse(raw) : undefined;
    const quality = (saved as Partial<Settings> | null)?.quality;
    if (quality === 'low' || quality === 'high') return { quality };
  } catch {
    // Unreadable settings fall back to the default look.
  }
  return { quality: 'high' };
}

export function writeSettings(storage: SettingsStorage | undefined, settings: Settings): void {
  try {
    storage?.setItem(SLOT, JSON.stringify({ quality: settings.quality }));
  } catch {
    // Storage limits must not interrupt the menu.
  }
}
