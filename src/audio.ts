import type { BiomeId } from './world/biomes';
import type { WeatherKind } from './game/weatherConfig';
import {
  AUDIO_BUS,
  DEFAULT_AUDIO_SETTINGS,
  MAX_CONCURRENT_VOICES,
  clampVolume,
  type AudioCategory,
  type AudioSettings,
} from './game/audioConfig';

// Zero-asset layered Web Audio procedural synthesizer.
// Safely stays inactive in headless/test environments without AudioContext.
export class AudioManager {
  private settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private unlocked = false;
  private suspended = false;
  private activeVoices = 0;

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
    this.applyGains();
  }

  effectiveGain(category: AudioCategory): number {
    if (this.settings.muted || this.suspended) return 0;
    const bus = AUDIO_BUS[category] === 'ambience' ? this.settings.ambience : this.settings.sfx;
    return this.settings.master * bus;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted || this.suspended ? 0 : this.settings.master, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambience, now, 0.06);
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended' && !this.suspended) {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    this.unlocked = true;
    try {
      const Ctx = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyGains();

      // Shared 2s white noise buffer reused by surface, wind, explosions, and transients.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      // Continuous rover engine synth (triangle + sub sine -> lowpass).
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ambienceGain);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 44;
      this.engineOsc.connect(engineFilter);
      this.engineOsc.start();

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'triangle';
      this.engineSub.frequency.value = 28;
      this.engineSub.connect(engineFilter);
      this.engineSub.start();

      // Continuous tire-on-surface loop.
      const surfSrc = this.ctx.createBufferSource();
      surfSrc.buffer = buf;
      surfSrc.loop = true;
      this.surfaceFilter = this.ctx.createBiquadFilter();
      this.surfaceFilter.type = 'bandpass';
      this.surfaceFilter.frequency.value = 420;
      this.surfaceFilter.Q.value = 1.1;
      this.surfaceGain = this.ctx.createGain();
      this.surfaceGain.gain.value = 0;
      surfSrc.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.ambienceGain);
      surfSrc.start();

      // Continuous biome & storm ambience loop.
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 260;
      this.windFilter.Q.value = 0.8;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.04;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambienceGain);
      windSrc.start();

      if (!this.suspended && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      this.ctx = null;
    }
  }

  updateContinuous(speedRatio: number, biome: BiomeId, weatherIntensity: number, weatherKind: WeatherKind): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain || !this.surfaceFilter || !this.surfaceGain || !this.windFilter || !this.windGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1, speedRatio));
    this.engineOsc.frequency.setTargetAtTime(42 + s * 68, now, 0.08);
    this.engineSub.frequency.setTargetAtTime(26 + s * 32, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.025 + s * 0.095, now, 0.1);

    const surfFreq = biome === 'kuzey' ? 1400 : biome === 'kristal' ? 920 : biome === 'kara' ? 300 : 520;
    this.surfaceFilter.frequency.setTargetAtTime(surfFreq + s * 280, now, 0.12);
    this.surfaceGain.gain.setTargetAtTime(s * 0.055, now, 0.1);

    const windBase = weatherKind === 'emp' ? 680 : weatherKind === 'blizzard' ? 880 : weatherKind === 'ashstorm' ? 220 : 340;
    this.windFilter.frequency.setTargetAtTime(windBase + weatherIntensity * 260, now, 0.25);
    this.windGain.gain.setTargetAtTime(0.025 + weatherIntensity * 0.14, now, 0.25);
  }

  setSuspended(paused: boolean): void {
    if (this.suspended === paused) return;
    this.suspended = paused;
    this.applyGains();
    if (!this.ctx) return;
    try {
      if (paused && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
      else if (!paused && this.unlocked && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch {
      // Ignore restricted context transitions.
    }
  }

  private trackVoice(durationSec: number): void {
    this.activeVoices++;
    setTimeout(() => { this.activeVoices = Math.max(0, this.activeVoices - 1); }, Math.ceil(durationSec * 1000) + 20);
  }

  private playTone(freqStart: number, freqEnd: number, duration: number, type: OscillatorType, gainPeak: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(freq: number, q: number, duration: number, gainPeak: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.onended = () => { src.disconnect(); filter.disconnect(); g.disconnect(); };
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  canTriggerVoice(category: AudioCategory): boolean {
    if (!this.ctx || !this.sfxGain) return false;
    if (this.effectiveGain(category) <= 0.001) return false;
    return this.activeVoices < MAX_CONCURRENT_VOICES;
  }

  play(category: AudioCategory): boolean {
    if (!this.canTriggerVoice(category)) return false;

    if (category === 'turret') {
      this.playTone(980, 190, 0.14, 'sawtooth', 0.14);
      this.playNoise(1800, 1.4, 0.07, 0.08);
      this.trackVoice(0.16);
    } else if (category === 'drone') {
      this.playTone(420, 110, 0.18, 'square', 0.08);
      this.trackVoice(0.18);
    } else if (category === 'explosion') {
      this.playTone(135, 32, 0.48, 'triangle', 0.28);
      this.playNoise(280, 0.7, 0.44, 0.24);
      this.trackVoice(0.48);
    } else if (category === 'damage') {
      this.playTone(180, 58, 0.22, 'sawtooth', 0.18);
      this.playNoise(650, 1.2, 0.18, 0.14);
      this.trackVoice(0.22);
    } else if (category === 'pickup') {
      this.playTone(523, 784, 0.16, 'sine', 0.15);
      this.trackVoice(0.18);
    } else if (category === 'charge') {
      this.playTone(260, 520, 0.28, 'sine', 0.09);
      this.trackVoice(0.28);
    } else if (category === 'warning') {
      this.playTone(440, 392, 0.22, 'triangle', 0.11);
      this.trackVoice(0.22);
    } else if (category === 'radar') {
      this.playTone(880, 660, 0.2, 'sine', 0.06);
      this.trackVoice(0.2);
    } else if (category === 'radio') {
      this.playNoise(1450, 2.2, 0.14, 0.08);
      this.playTone(1040, 1320, 0.09, 'sine', 0.06);
      this.trackVoice(0.16);
    } else if (category === 'relay') {
      this.playTone(262, 523, 0.55, 'triangle', 0.14);
      this.playTone(392, 659, 0.65, 'sine', 0.12);
      this.playTone(523, 784, 0.75, 'sine', 0.09);
      this.trackVoice(0.75);
    } else if (category === 'hit_enemy') {
      this.playTone(760, 420, 0.06, 'triangle', 0.09);
      this.trackVoice(0.07);
    } else if (category === 'hit_shield') {
      this.playTone(1240, 920, 0.12, 'sine', 0.11);
      this.playNoise(2600, 4.0, 0.08, 0.05);
      this.trackVoice(0.13);
    } else if (category === 'hit_crit') {
      this.playTone(520, 160, 0.14, 'sawtooth', 0.12);
      this.playTone(1040, 660, 0.12, 'triangle', 0.09);
      this.trackVoice(0.15);
    } else if (category === 'collision') {
      this.playTone(115, 42, 0.14, 'triangle', 0.16);
      this.playNoise(260, 0.9, 0.11, 0.11);
      this.trackVoice(0.14);
    } else if (category === 'ui') {
      this.playTone(620, 480, 0.06, 'sine', 0.07);
      this.trackVoice(0.06);
    } else if (category === 'quest') {
      this.playTone(440, 659, 0.34, 'triangle', 0.14);
      this.playTone(554, 880, 0.38, 'sine', 0.11);
      this.trackVoice(0.4);
    } else if (category === 'finale') {
      this.playTone(262, 523, 0.9, 'triangle', 0.16);
      this.playTone(392, 784, 1.1, 'sine', 0.12);
      this.trackVoice(1.1);
    } else {
      return false;
    }
    return true;
  }

  dispose(): void {
    if (!this.ctx) return;
    try {
      this.engineOsc?.stop();
      this.engineSub?.stop();
      void this.ctx.close().catch(() => {});
    } catch {
      // Ignore close failures.
    }
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.noiseBuffer = null;
    this.activeVoices = 0;
  }
}
