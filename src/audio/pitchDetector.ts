export interface PitchResult {
  /** Detected fundamental frequency in Hz, or null when unvoiced / below gate */
  freq: number | null;
  /** Confidence in [0, 1] */
  confidence: number;
  /** Smoothed RMS amplitude in [0, 1] */
  rms: number;
  /** Whether audio level exceeds noise gate */
  active: boolean;
}

/**
 * Low-latency monophonic pitch detector using a YIN-inspired cumulative mean
 * normalized difference function (CMNDF) suited for human voice / humming.
 */
export class PitchDetector {
  private readonly sampleRate: number;
  private readonly minFreq: number;
  private readonly maxFreq: number;
  private readonly diffBuffer: Float32Array;
  private readonly cmndfBuffer: Float32Array;
  private readonly maxTau: number;
  private readonly minTau: number;

  private lastFreq: number | null = null;
  private smoothedRms = 0;
  private unvoicedFrames = 0;

  constructor(sampleRate: number, bufferSize = 2048, minFreq = 60, maxFreq = 900) {
    this.sampleRate = sampleRate;
    this.minFreq = minFreq;
    this.maxFreq = maxFreq;
    this.minTau = Math.max(2, Math.floor(sampleRate / this.maxFreq));
    this.maxTau = Math.min(
      Math.floor(bufferSize / 2),
      Math.ceil(sampleRate / this.minFreq)
    );
    this.diffBuffer = new Float32Array(this.maxTau + 1);
    this.cmndfBuffer = new Float32Array(this.maxTau + 1);
  }

  /**
   * @param buffer Time-domain audio samples (-1..1)
   * @param gateThreshold RMS noise gate threshold (0.005..0.08)
   */
  detect(buffer: Float32Array, gateThreshold = 0.028): PitchResult {
    // 1. Compute RMS energy
    let sumSq = 0;
    for (let i = 0; i < buffer.length; i++) {
      const s = buffer[i];
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / buffer.length);
    // Fast attack and fast release so sound stops promptly when voice stops
    const alpha = rms > this.smoothedRms ? 0.5 : 0.42;
    this.smoothedRms = this.smoothedRms + alpha * (rms - this.smoothedRms);

    // Gate on raw RMS immediately so lingering smoothed energy doesn't hold a note
    if (rms < gateThreshold || this.smoothedRms < gateThreshold) {
      this.lastFreq = null;
      this.unvoicedFrames = 0;
      return { freq: null, confidence: 0, rms: this.smoothedRms, active: false };
    }

    // 2. Difference function d(tau)
    const halfLen = Math.min(this.maxTau, Math.floor(buffer.length / 2));
    this.diffBuffer[0] = 0;
    for (let tau = 1; tau <= this.maxTau; tau++) {
      let sum = 0;
      for (let i = 0; i < halfLen; i++) {
        const delta = buffer[i] - buffer[i + tau];
        sum += delta * delta;
      }
      this.diffBuffer[tau] = sum;
    }

    // 3. Cumulative mean normalized difference function d'(tau)
    this.cmndfBuffer[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= this.maxTau; tau++) {
      runningSum += this.diffBuffer[tau];
      this.cmndfBuffer[tau] =
        runningSum > 0 ? (this.diffBuffer[tau] * tau) / runningSum : 1;
    }

    // 4. Find first dip below threshold
    const threshold = 0.14;
    let bestTau = -1;
    let minVal = 1;

    for (let tau = this.minTau; tau < this.maxTau; tau++) {
      const val = this.cmndfBuffer[tau];
      if (val < minVal) {
        minVal = val;
      }
      if (val < threshold) {
        while (tau + 1 < this.maxTau && this.cmndfBuffer[tau + 1] < this.cmndfBuffer[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    // Fallback to global minimum only if clearly periodic
    if (bestTau === -1 && minVal < 0.24) {
      for (let tau = this.minTau; tau < this.maxTau; tau++) {
        if (this.cmndfBuffer[tau] === minVal) {
          bestTau = tau;
          break;
        }
      }
    }

    if (bestTau === -1) {
      this.unvoicedFrames++;
      if (this.unvoicedFrames >= 2) {
        this.lastFreq = null;
        return {
          freq: null,
          confidence: 0,
          rms: this.smoothedRms,
          active: false,
        };
      }
      return {
        freq: this.lastFreq,
        confidence: 0,
        rms: this.smoothedRms,
        active: this.lastFreq !== null,
      };
    }

    // 5. Parabolic interpolation for sub-sample accuracy
    const prev = this.cmndfBuffer[Math.max(0, bestTau - 1)];
    const curr = this.cmndfBuffer[bestTau];
    const next = this.cmndfBuffer[Math.min(this.maxTau, bestTau + 1)];
    const denom = 2 * (2 * curr - prev - next);
    const refinedTau = denom !== 0 ? bestTau + (next - prev) / denom : bestTau;
    const rawFreq = this.sampleRate / refinedTau;

    if (rawFreq < this.minFreq || rawFreq > this.maxFreq || !Number.isFinite(rawFreq)) {
      this.unvoicedFrames++;
      if (this.unvoicedFrames >= 2) {
        this.lastFreq = null;
        return {
          freq: null,
          confidence: 0,
          rms: this.smoothedRms,
          active: false,
        };
      }
      return {
        freq: this.lastFreq,
        confidence: 0,
        rms: this.smoothedRms,
        active: this.lastFreq !== null,
      };
    }

    const confidence = Math.max(0, Math.min(1, 1 - curr));
    // Reject low-confidence noisy/unvoiced frames (prevents hanging on ambient noise)
    if (confidence < 0.72) {
      this.unvoicedFrames++;
      if (this.unvoicedFrames >= 2) {
        this.lastFreq = null;
        return {
          freq: null,
          confidence,
          rms: this.smoothedRms,
          active: false,
        };
      }
      return {
        freq: this.lastFreq,
        confidence,
        rms: this.smoothedRms,
        active: this.lastFreq !== null,
      };
    }

    this.unvoicedFrames = 0;

    // Gentle pitch smoothing to prevent jitter while preserving vibrato/portamento
    if (this.lastFreq !== null) {
      const ratio = rawFreq / this.lastFreq;
      // If very close (within ~1.5 semitones), smooth moderately
      if (ratio > 0.91 && ratio < 1.09) {
        this.lastFreq = this.lastFreq * 0.45 + rawFreq * 0.55;
      } else {
        // Larger jump: respond quickly
        this.lastFreq = rawFreq;
      }
    } else {
      this.lastFreq = rawFreq;
    }

    return {
      freq: this.lastFreq,
      confidence,
      rms: this.smoothedRms,
      active: true,
    };
  }

  reset(): void {
    this.lastFreq = null;
    this.smoothedRms = 0;
    this.unvoicedFrames = 0;
  }
}
