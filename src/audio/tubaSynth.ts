/**
 * Procedural Web Audio API brass synthesizer modeled after a low-register tuba.
 * Layered saw/triangle oscillators + breath-coupled resonant lowpass filter +
 * subtle bell warmth peaking filter + procedural small-hall convolution reverb.
 */
export class TubaSynth {
  private ctx: AudioContext | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscDetune: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private warmth: BiquadFilterNode | null = null;
  private envGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private isRunning = false;
  private isPlaying = false;
  private currentFreq = 110;
  private volume = 0.8;

  ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
    }
    return this.ctx;
  }

  async init(): Promise<AudioContext> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (this.isRunning) return ctx;

    // Master chain: envGain -> highpass -> filter -> warmth -> compressor -> (dry + reverb) -> masterGain
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 34;
    highpass.Q.value = 0.7;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.6;

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'peaking';
    warmth.frequency.value = 230;
    warmth.gain.value = 4.5;
    warmth.Q.value = 1.0;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.14;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.92;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.12;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createHallImpulse(ctx, 1.35, 2.4);

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.volume;

    const envGain = ctx.createGain();
    envGain.gain.value = 0;

    // Oscillators
    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.value = this.currentFreq;
    const mainGain = ctx.createGain();
    mainGain.gain.value = 0.56;

    const oscDetune = ctx.createOscillator();
    oscDetune.type = 'sawtooth';
    oscDetune.frequency.value = this.currentFreq;
    oscDetune.detune.value = 3.2;
    const detuneGain = ctx.createGain();
    detuneGain.gain.value = 0.18;

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.value = this.currentFreq;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.42;

    // Connect oscillators -> envGain
    oscMain.connect(mainGain);
    mainGain.connect(envGain);

    oscDetune.connect(detuneGain);
    detuneGain.connect(envGain);

    oscSub.connect(subGain);
    subGain.connect(envGain);

    // Connect FX chain
    envGain.connect(highpass);
    highpass.connect(filter);
    filter.connect(warmth);
    warmth.connect(compressor);

    compressor.connect(dryGain);
    dryGain.connect(masterGain);

    compressor.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(masterGain);

    masterGain.connect(ctx.destination);

    oscMain.start();
    oscDetune.start();
    oscSub.start();

    this.oscMain = oscMain;
    this.oscDetune = oscDetune;
    this.oscSub = oscSub;
    this.filter = filter;
    this.warmth = warmth;
    this.envGain = envGain;
    this.masterGain = masterGain;
    this.isRunning = true;

    return ctx;
  }

  private createHallImpulse(
    ctx: AudioContext,
    durationSec: number,
    decay: number
  ): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        // Slightly mellow noise tail
        const raw = (Math.random() * 2 - 1) * env;
        data[i] = i > 0 ? data[i - 1] * 0.35 + raw * 0.65 : raw;
      }
    }
    return impulse;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  /**
   * Updates the playing pitch and breath intensity.
   * @param freq Target frequency in Hz
   * @param intensity Normalized breath level in [0, 1]
   * @param valveBrightness Optional subtle timbre shift from valve tubing length
   */
  updateNote(freq: number, intensity: number, valveBrightness = 1): void {
    if (!this.ctx || !this.oscMain || !this.oscDetune || !this.oscSub || !this.filter || !this.envGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const clampedFreq = Math.max(27.5, Math.min(520, freq));
    const level = Math.max(0, Math.min(1, intensity));

    // Minimal glide so harmonic/valve transitions snap crisply instead of sounding like portamento
    const glide = this.isPlaying ? 0.008 : 0.004;
    this.currentFreq = clampedFreq;

    this.oscMain.frequency.setTargetAtTime(clampedFreq, now, glide);
    this.oscDetune.frequency.setTargetAtTime(clampedFreq, now, glide);
    this.oscSub.frequency.setTargetAtTime(clampedFreq, now, glide);

    // Brass filter opens noticeably with louder breath and slightly scales with pitch
    const baseCutoff = clampedFreq * 2.2 + 120;
    const breathCutoff = (260 + level * 1150) * valveBrightness;
    const targetCutoff = Math.min(2600, Math.max(140, baseCutoff + breathCutoff * 0.65));

    const attackTime = this.isPlaying ? 0.035 : 0.045;
    this.filter.frequency.setTargetAtTime(targetCutoff, now, attackTime);
    this.filter.Q.setTargetAtTime(1.2 + level * 1.1, now, 0.06);

    if (this.warmth) {
      this.warmth.frequency.setTargetAtTime(Math.min(340, Math.max(120, clampedFreq * 2)), now, 0.08);
    }

    // Soft brass envelope gain
    const gainTarget = Math.pow(level, 0.85) * 0.72;
    this.envGain.gain.cancelScheduledValues(now);
    this.envGain.gain.setTargetAtTime(gainTarget, now, this.isPlaying ? 0.028 : 0.045);
    this.isPlaying = true;
  }

  release(): void {
    if (!this.ctx || !this.envGain || !this.filter) return;
    if (!this.isPlaying) return;

    const now = this.ctx.currentTime;
    const currentGain = this.envGain.gain.value;
    this.envGain.gain.cancelScheduledValues(now);
    this.envGain.gain.setValueAtTime(currentGain, now);
    this.envGain.gain.linearRampToValueAtTime(0, now + 0.045);
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setTargetAtTime(160, now, 0.04);
    this.isPlaying = false;
  }

  dispose(): void {
    this.release();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.isRunning = false;
  }
}
