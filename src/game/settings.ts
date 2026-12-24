export type Quality = 'low' | 'high';

export interface Settings {
  quality: Quality;
  autoDefense: boolean;
}

const SLOT = 'son-sinyal:settings';

type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readSettings(storage: SettingsStorage | undefined): Settings {
  try {
    const raw = storage?.getItem(SLOT);
    const saved: unknown = raw ? JSON.parse(raw) : undefined;
    if (saved && typeof saved === 'object') {
      const { quality, autoDefense } = saved as Partial<Settings>;
      return {
        quality: quality === 'low' || quality === 'high' ? quality : 'high',
        autoDefense: typeof autoDefense === 'boolean' ? autoDefense : true,
      };
    }
  } catch {
    // Unreadable settings fall back to the default look.
  }
  return { quality: 'high', autoDefense: true };
}

export function writeSettings(storage: SettingsStorage | undefined, settings: Settings): void {
  try {
    storage?.setItem(SLOT, JSON.stringify({ quality: settings.quality, autoDefense: settings.autoDefense }));
  } catch {
    // Storage limits must not interrupt the menu.
  }
}
