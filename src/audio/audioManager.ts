import type { BiomeId } from '../world/biomes';
import type { WeatherKind } from '../game/weatherConfig';
import {
  AUDIO_BUS,
  CATEGORY_COOLDOWN_MS,
  DEFAULT_AUDIO_SETTINGS,
  MAX_CONCURRENT_VOICES,
  clampVolume,
  type AudioCategory,
  type AudioSettings,
} from './audioConfig';

// Zero-asset layered Web Audio procedural synthesizer.
// Safely stays inactive in headless/test environments without AudioContext.
export class AudioManager {
  private settings: AudioSettings;
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private surfaceSrc: AudioBufferSourceNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private unlocked = false;
  private suspended = false;
  private ambiencePaused = false;
  private activeVoices = 0;
  private readonly lastTriggerMs = new Map<AudioCategory, number>();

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
    if (AUDIO_BUS[category] === 'ambience' && this.ambiencePaused) return 0;
    const bus = AUDIO_BUS[category] === 'ambience' ? this.settings.ambience : this.settings.sfx;
    return this.settings.master * bus;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted || this.suspended ? 0 : this.settings.master, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.ambiencePaused ? 0 : this.settings.ambience, now, 0.06);
  }

  setAmbiencePaused(paused: boolean): void {
    if (this.ambiencePaused === paused) return;
    this.ambiencePaused = paused;
    this.applyGains();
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
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.12;
      this.sfxGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      this.masterGain.gain.value = this.settings.muted || this.suspended ? 0 : this.settings.master;
      this.sfxGain.gain.value = this.settings.sfx;
      this.ambienceGain.gain.value = this.ambiencePaused ? 0 : this.settings.ambience;

      // Shared 2s white noise buffer reused by surface, wind, explosions, and transients.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      // Continuous rover engine synth (sawtooth + sub triangle -> lowpass).
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ambienceGain);

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 44;
      this.engineOsc.connect(this.engineFilter);
      this.engineOsc.start();

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'triangle';
      this.engineSub.frequency.value = 28;
      this.engineSub.connect(this.engineFilter);
      this.engineSub.start();

      // Continuous tire-on-surface loop.
      this.surfaceSrc = this.ctx.createBufferSource();
      this.surfaceSrc.buffer = buf;
      this.surfaceSrc.loop = true;
      this.surfaceFilter = this.ctx.createBiquadFilter();
      this.surfaceFilter.type = 'bandpass';
      this.surfaceFilter.frequency.value = 420;
      this.surfaceFilter.Q.value = 1.1;
      this.surfaceGain = this.ctx.createGain();
      this.surfaceGain.gain.value = 0;
      this.surfaceSrc.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.ambienceGain);
      this.surfaceSrc.start();

      // Continuous biome & storm ambience loop.
      this.windSrc = this.ctx.createBufferSource();
      this.windSrc.buffer = buf;
      this.windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 260;
      this.windFilter.Q.value = 0.8;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = this.settings.muted || this.suspended || this.ambiencePaused ? 0 : 0.04;
      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.ambienceGain);
      this.windSrc.start();

      if (this.suspended && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!this.suspended && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      this.ctx = null;
    }
  }

  updateContinuous(
    speedRatio: number,
    biome: BiomeId,
    weatherIntensity: number,
    weatherKind: WeatherKind,
    accel = 0,
    reverse = false,
  ): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineGain || !this.surfaceFilter || !this.surfaceGain || !this.windFilter || !this.windGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1, speedRatio));
    const load = Math.max(-1, Math.min(1, accel / 6));
    const revShift = reverse ? -6 : 0;
    this.engineOsc.frequency.setTargetAtTime(Math.max(30, 42 + s * 68 + load * 9 + revShift), now, 0.08);
    this.engineSub.frequency.setTargetAtTime(Math.max(20, 26 + s * 32 + load * 4 + revShift * 0.5), now, 0.08);
    if (this.engineFilter) {
      this.engineFilter.frequency.setTargetAtTime(155 + s * 140 + Math.max(0, load) * 90, now, 0.09);
    }
    this.engineGain.gain.setTargetAtTime(0.025 + s * 0.088 + Math.abs(load) * 0.015, now, 0.1);

    const surfFreq = biome === 'kuzey' ? 1400 : biome === 'kristal' ? 920 : biome === 'kara' ? 300 : 520;
    this.surfaceFilter.frequency.setTargetAtTime(surfFreq + s * 280, now, 0.12);
    this.surfaceGain.gain.setTargetAtTime(s * 0.055, now, 0.1);

    const biomeFreq = biome === 'kristal' ? 620 : biome === 'kuzey' ? 940 : biome === 'kara' ? 135 : 310;
    const biomeQ = biome === 'kristal' ? 2.8 : biome === 'kuzey' ? 1.5 : biome === 'kara' ? 0.65 : 0.7;
    const stormFreq = weatherKind === 'emp' ? 680 : weatherKind === 'blizzard' ? 880 : weatherKind === 'ashstorm' ? 220 : 340;
    const targetFreq = biomeFreq + (stormFreq - biomeFreq) * weatherIntensity + weatherIntensity * 220;
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.25);
    this.windFilter.Q.setTargetAtTime(biomeQ + (0.8 - biomeQ) * weatherIntensity, now, 0.3);
    const biomeGain = biome === 'kara' ? 0.036 : biome === 'kuzey' ? 0.032 : 0.026;
    this.windGain.gain.setTargetAtTime(biomeGain + weatherIntensity * 0.13, now, 0.25);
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

  canTriggerVoice(category: AudioCategory, nowMs = Date.now()): boolean {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return false;
    if (this.effectiveGain(category) <= 0.001) return false;
    if (this.isOnCooldown(category, nowMs)) return false;
    return this.activeVoices < MAX_CONCURRENT_VOICES;
  }

  isOnCooldown(category: AudioCategory, nowMs = Date.now()): boolean {
    const cd = CATEGORY_COOLDOWN_MS[category] ?? 0;
    if (cd <= 0) return false;
    const last = this.lastTriggerMs.get(category);
    return last !== undefined && nowMs - last < cd;
  }

  markTriggered(category: AudioCategory, nowMs = Date.now()): void {
    this.lastTriggerMs.set(category, nowMs);
  }

  play(category: AudioCategory): boolean {
    const nowMs = Date.now();
    if (!this.canTriggerVoice(category, nowMs)) return false;
    this.markTriggered(category, nowMs);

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
    } else if (category === 'collision_heavy') {
      this.playTone(85, 30, 0.24, 'triangle', 0.22);
      this.playNoise(220, 0.75, 0.22, 0.16);
      this.trackVoice(0.24);
    } else if (category === 'telegraph') {
      this.playTone(540, 820, 0.14, 'triangle', 0.07);
      this.trackVoice(0.15);
    } else if (category === 'boss_phase') {
      this.playTone(140, 48, 0.48, 'sawtooth', 0.16);
      this.playTone(330, 660, 0.52, 'triangle', 0.11);
      this.playNoise(480, 1.1, 0.36, 0.1);
      this.trackVoice(0.55);
    } else if (category === 'upgrade') {
      this.playTone(440, 659, 0.18, 'triangle', 0.12);
      this.playTone(880, 880, 0.24, 'sine', 0.09);
      this.trackVoice(0.25);
    } else if (category === 'achievement') {
      this.playTone(523, 659, 0.24, 'triangle', 0.12);
      this.playTone(659, 784, 0.32, 'sine', 0.1);
      this.playTone(1046, 1046, 0.4, 'sine', 0.08);
      this.trackVoice(0.42);
    } else if (category === 'ui') {
      this.playTone(620, 480, 0.06, 'sine', 0.07);
      this.trackVoice(0.06);
    } else if (category === 'quest') {
      this.playTone(440, 659, 0.34, 'triangle', 0.14);
      this.playTone(554, 880, 0.38, 'sine', 0.11);
      this.trackVoice(0.4);
    } else if (category === 'finale') {
      this.playTone(262, 523, 0.9, 'triangle', 0.14);
      this.playTone(392, 784, 1.05, 'sine', 0.11);
      this.playTone(523, 1046, 1.15, 'sine', 0.08);
      this.trackVoice(1.15);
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
      this.surfaceSrc?.stop();
      this.windSrc?.stop();
      this.engineOsc?.disconnect();
      this.engineSub?.disconnect();
      this.engineFilter?.disconnect();
      this.engineGain?.disconnect();
      this.surfaceSrc?.disconnect();
      this.surfaceFilter?.disconnect();
      this.surfaceGain?.disconnect();
      this.windSrc?.disconnect();
      this.windFilter?.disconnect();
      this.windGain?.disconnect();
      this.sfxGain?.disconnect();
      this.ambienceGain?.disconnect();
      this.masterGain?.disconnect();
      this.compressor?.disconnect();
      void this.ctx.close().catch(() => {});
    } catch {
      // Ignore close failures.
    }
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.sfxGain = null;
    this.ambienceGain = null;
    this.engineFilter = null;
    this.surfaceSrc = null;
    this.windSrc = null;
    this.noiseBuffer = null;
    this.activeVoices = 0;
  }
}
