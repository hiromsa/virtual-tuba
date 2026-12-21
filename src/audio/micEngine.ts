import { PitchDetector, type PitchResult } from './pitchDetector';

export type MicCallback = (result: PitchResult) => void;

export class MicEngine {
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private detector: PitchDetector | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private active = false;
  private gateThreshold = 0.008;
  private echoCancellation = false;
  private onResult: MicCallback | null = null;

  get isActive(): boolean {
    return this.active;
  }

  setGateThreshold(value: number): void {
    this.gateThreshold = Math.max(0.0015, Math.min(0.06, value));
  }

  setEchoCancellation(enabled: boolean): void {
    this.echoCancellation = enabled;
  }

  async start(ctx: AudioContext, onResult: MicCallback): Promise<void> {
    if (this.active) return;

    if (!window.isSecureContext) {
      throw new Error(
        'HTTPS環境でアクセスしてください（http:// ではマイクが使えません）。'
      );
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error(
        'このブラウザはマイク入力に対応していません。Chrome などの標準ブラウザでお試しください。'
      );
    }

    let stream: MediaStream;
    try {
      // Off by default because Android WebRTC echoCancellation periodically ducks/cuts sustained humming
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: this.echoCancellation,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (firstErr) {
      const name = firstErr instanceof Error ? firstErr.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        throw new Error(
          'マイクが拒否されています。アドレスバー左のアイコン →「権限」→「マイク」を許可して再読み込みしてください（SNS内ブラウザの場合は Chrome で開いてください）。'
        );
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        throw new Error('マイクデバイスが見つかりませんでした。');
      }
      // Fallback for Android/mobile devices that reject raw audio constraints
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (fallbackErr) {
        const fbName = fallbackErr instanceof Error ? fallbackErr.name : '';
        if (fbName === 'NotAllowedError' || fbName === 'PermissionDeniedError') {
          throw new Error(
            'マイクが拒否されています。アドレスバー左のアイコン →「権限」→「マイク」を許可して再読み込みしてください（SNS内ブラウザの場合は Chrome で開いてください）。'
          );
        }
        throw fallbackErr;
      }
    }

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;

    source.connect(analyser);

    this.stream = stream;
    this.source = source;
    this.analyser = analyser;
    this.timeBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
    this.detector = new PitchDetector(ctx.sampleRate, analyser.fftSize, 65, 880);
    this.onResult = onResult;
    this.active = true;

    const tick = () => {
      if (!this.active || !this.analyser || !this.timeBuffer || !this.detector) {
        return;
      }
      this.analyser.getFloatTimeDomainData(this.timeBuffer);
      const res = this.detector.detect(this.timeBuffer, this.gateThreshold);
      this.onResult?.(res);
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.analyser = null;
    this.timeBuffer = null;
    this.detector?.reset();
    this.detector = null;
  }
}
