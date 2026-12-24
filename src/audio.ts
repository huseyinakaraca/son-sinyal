import {
  AUDIO_MANIFEST,
  DEFAULT_AUDIO_SETTINGS,
  MAX_CONCURRENT_VOICES,
  clampVolume,
  type AudioCategory,
  type AudioSettings,
} from './game/audioConfig';

// Modular audio engine ready for user-supplied open-license files in public/audio/.
// Stays completely silent with zero runtime errors when no audio assets are installed.
export class AudioManager {
  private settings: AudioSettings;
  private context: AudioContext | null = null;
  private unlocked = false;
  private suspended = false;
  private activeVoices = 0;
  private readonly loaded = new Set<AudioCategory>();
  readonly missingAssets: string[] = AUDIO_MANIFEST.map(a => a.file);

  constructor(initial: AudioSettings = DEFAULT_AUDIO_SETTINGS) {
    this.settings = {
      master: clampVolume(initial.master),
      sfx: clampVolume(initial.sfx),
      ambience: clampVolume(initial.ambience),
      muted: Boolean(initial.muted),
    };
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  updateSettings(next: Partial<AudioSettings>): void {
    if (next.master !== undefined) this.settings.master = clampVolume(next.master);
    if (next.sfx !== undefined) this.settings.sfx = clampVolume(next.sfx);
    if (next.ambience !== undefined) this.settings.ambience = clampVolume(next.ambience);
    if (next.muted !== undefined) this.settings.muted = Boolean(next.muted);
  }

  effectiveGain(category: AudioCategory): number {
    if (this.settings.muted || this.suspended) return 0;
    const spec = AUDIO_MANIFEST.find(a => a.id === category);
    const bus = spec?.bus === 'ambience' ? this.settings.ambience : this.settings.sfx;
    return this.settings.master * bus;
  }

  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const Ctx = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
      if (Ctx && !this.context) this.context = new Ctx();
      if (this.context && this.context.state === 'suspended' && !this.suspended) {
        void this.context.resume().catch(() => {});
      }
    } catch {
      // Browser blocked Web Audio; stay silently inactive.
    }
  }

  setSuspended(paused: boolean): void {
    this.suspended = paused;
    if (!this.context) return;
    try {
      if (paused && this.context.state === 'running') void this.context.suspend().catch(() => {});
      else if (!paused && this.unlocked && this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch {
      // Ignore suspend/resume failures on restricted devices.
    }
  }

  canTriggerVoice(category: AudioCategory): boolean {
    if (!this.loaded.has(category)) return false;
    if (this.effectiveGain(category) <= 0.001) return false;
    return this.activeVoices < MAX_CONCURRENT_VOICES;
  }

  play(category: AudioCategory): boolean {
    if (!this.canTriggerVoice(category)) return false;
    // Hook ready for decoding & playing user-supplied AudioBuffer assets.
    this.activeVoices++;
    setTimeout(() => { this.activeVoices = Math.max(0, this.activeVoices - 1); }, 180);
    return true;
  }

  dispose(): void {
    if (!this.context) return;
    try {
      void this.context.close().catch(() => {});
    } catch {
      // Ignore close error.
    }
    this.context = null;
    this.activeVoices = 0;
  }
}
