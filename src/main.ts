import './style.css';
import { MicEngine } from './audio/micEngine';
import {
  BASIC_FINGERING_CHART,
  TUBA_KEYS,
  TUBA_KEY_ORDER,
  formatFingering,
  freqToNoteInfo,
  getValveDrop,
  midiToFreq,
  snapToHarmonic,
  type TubaKey,
  type ValveStyle,
} from './audio/tubaData';
import { TubaSynth } from './audio/tubaSynth';
import { renderValvesMarkup } from './ui/valves';
import { tapHaptic } from './utils/haptics';

/**
 * Converts intuitive sensitivity percent (0..100, higher = more sensitive)
 * to RMS noise-gate threshold (lower = more sensitive).
 */
function sensitivityToGate(sensitivityPct: number): number {
  const s = Math.max(0, Math.min(100, sensitivityPct)) / 100;
  // Exponential mapping: 100% -> 0.0018, 70% -> 0.007, 50% -> 0.012, 0% -> 0.05
  return 0.05 * Math.pow(0.036, s);
}

interface AppState {
  key: TubaKey;
  valveStyle: ValveStyle;
  octaveShift: number;
  micSensitivity: number;
  echoCancellation: boolean;
  volume: number;
  referenceA4: number;
  pressedValves: [boolean, boolean, boolean, boolean];
  micActive: boolean;
  blowPressed: boolean;
  settingsOpen: boolean;
  helpOpen: boolean;
  lastVoiceFreq: number | null;
  lastPartial: number | null;
  errorMessage: string;
}

const state: AppState = {
  key: 'Bb',
  valveStyle: 'piston',
  octaveShift: -1,
  micSensitivity: 72,
  echoCancellation: false,
  volume: 0.8,
  referenceA4: 442,
  pressedValves: [false, false, false, false],
  micActive: false,
  blowPressed: false,
  settingsOpen: false,
  helpOpen: false,
  lastVoiceFreq: null,
  lastPartial: null,
  errorMessage: '',
};

const synth = new TubaSynth();
const mic = new MicEngine();

const pointerToValve = new Map<number, number>();

const app = document.querySelector<HTMLDivElement>('#app')!;

function renderShell(): void {
  app.innerHTML = `
    <div class="rotate-hint" role="status">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="6" y="3" width="12" height="18" rx="2.5"></rect>
        <path d="M12 17h.01"></path>
      </svg>
      <span>スマホを横向きにすると演奏しやすくなります</span>
    </div>

    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true"></span>
        <h1 class="brand-title">Virtual Tuba</h1>
        <span class="brand-note">※イヤホン/ヘッドホン必須</span>
      </div>

      <div class="topbar-controls">
        <div class="segmented" role="group" aria-label="調性選択" id="key-selector">
          ${TUBA_KEY_ORDER.map(
            (k) => `
              <button class="seg-btn ${state.key === k ? 'is-active' : ''}" data-key="${k}" type="button">
                ${TUBA_KEYS[k].label}
              </button>
            `
          ).join('')}
        </div>

        <div class="segmented" role="group" aria-label="バルブ形式" id="valve-style-selector">
          <button class="seg-btn ${state.valveStyle === 'piston' ? 'is-active' : ''}" data-style="piston" type="button">ピストン</button>
          <button class="seg-btn ${state.valveStyle === 'rotary' ? 'is-active' : ''}" data-style="rotary" type="button">ロータリー</button>
        </div>

        <button class="icon-btn" id="open-help" type="button" aria-label="使い方">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9.5"></circle>
            <path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 4"></path>
            <line x1="12" y1="17.2" x2="12.01" y2="17.2"></line>
          </svg>
        </button>

        <button class="icon-btn" id="open-settings" type="button" aria-label="設定と運指表">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <line x1="4" y1="21" x2="4" y2="14"></line>
            <line x1="4" y1="10" x2="4" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12" y2="3"></line>
            <line x1="20" y1="21" x2="20" y2="16"></line>
            <line x1="20" y1="12" x2="20" y2="3"></line>
            <line x1="1" y1="14" x2="7" y2="14"></line>
            <line x1="9" y1="8" x2="15" y2="8"></line>
            <line x1="17" y1="16" x2="23" y2="16"></line>
          </svg>
        </button>
      </div>
    </header>

    <main class="stage">
      <section class="monitor-panel" aria-label="音程モニター">
        <div class="monitor-head">
          <span class="key-badge" id="key-badge">${TUBA_KEYS[state.key].japaneseLabel}</span>
        </div>

        <div class="pitch-readout">
          <div class="note-display" id="note-display">—</div>

          <div class="cents-meter" aria-label="音程偏差">
            <div class="cents-track">
              <div class="cents-line"></div>
              <div class="cents-center-tick"></div>
              <div class="cents-needle" id="cents-needle"></div>
            </div>
            <div class="cents-scale">
              <span>-50</span>
              <span id="cents-value">0 ct</span>
              <span>+50</span>
            </div>
          </div>

          <div class="meta-row">
            <div class="meta-item">
              <span class="meta-label">周波数</span>
              <span id="freq-value">— Hz</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">運指</span>
              <span id="fingering-value">開放</span>
            </div>
            <div class="meta-item" id="partial-wrap">
              <span class="meta-label">倍音</span>
              <span id="partial-value">—</span>
            </div>
          </div>
        </div>

        <div class="breath-bar-wrap" aria-label="息のレベル">
          <span class="breath-label">息</span>
          <div class="breath-track">
            <div class="breath-fill" id="breath-fill"></div>
          </div>
        </div>

        <div class="oct-row" aria-label="声の高さ（オクターブ調整）">
          <span class="oct-label">声</span>
          <div class="mode-pills oct-pills" id="quick-octave-selector">
            <button class="pill-btn ${state.octaveShift === -2 ? 'is-active' : ''}" data-oct="-2" type="button" title="高い声向け（-2オクターブ）">-2</button>
            <button class="pill-btn ${state.octaveShift === -1 ? 'is-active' : ''}" data-oct="-1" type="button" title="標準・低めの声向け（-1オクターブ）">-1</button>
            <button class="pill-btn ${state.octaveShift === 0 ? 'is-active' : ''}" data-oct="0" type="button" title="そのままの音程">±0</button>
          </div>
        </div>

        <p class="quick-guide" id="quick-guide">イヤホン推奨 / マイク開始 → 声 → 運指</p>

        <div class="actions-row">
          <button class="mic-btn" id="mic-toggle" type="button">
            <span class="mic-dot"></span>
            <span id="mic-btn-label">マイク開始</span>
          </button>
          <button class="blow-btn" id="blow-btn" type="button" title="長押しで選択中の管の基音を鳴らす (Spaceキー可)">
            基音 ${TUBA_KEYS[state.key].label}
          </button>
        </div>

        <div class="error-line" id="error-line"></div>
      </section>

      <section class="valve-panel" aria-label="4バルブ操作エリア">
        <div class="valve-panel-top">
          <span class="valve-hint" id="valve-hint">4バルブ（右手でタップ / キー 1–4）</span>
          <span class="valve-active-label" id="valve-active-label">開放</span>
        </div>
        <div class="valves-container" id="valves-container">
          ${renderValvesMarkup(state.valveStyle)}
        </div>
      </section>
    </main>

    <div class="modal-backdrop" id="help-backdrop" aria-hidden="true">
      <section class="help-modal" role="dialog" aria-modal="true" aria-label="使い方ガイド">
        <div class="sheet-header">
          <h2 class="sheet-title">Virtual Tuba の使い方</h2>
          <button class="icon-btn" id="close-help" type="button" aria-label="閉じる">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <line x1="6" y1="6" x2="18" y2="18"></line>
              <line x1="18" y1="6" x2="6" y2="18"></line>
            </svg>
          </button>
        </div>

        <ol class="help-steps">
          <li>
            <strong>「マイク開始」を押す</strong>
            <span>ブラウザのマイク使用許可が出たら「許可」を選んでください。</span>
          </li>
          <li>
            <strong>右側の1–4番を押す</strong>
            <span>押したバルブの組み合わせで、出せる音（倍音列）が決まります。</span>
          </li>
          <li>
            <strong>声の高さで倍音を選ぶ</strong>
            <span>マイクに声を入れると、その高さに一番近い倍音がチューバの音で鳴ります。</span>
          </li>
        </ol>

        <div class="help-tips">
          <p class="help-tips-title">ご使用にあたって（イヤホン推奨）</p>
          <ul>
            <li><strong>本アプリはイヤホン使用を前提</strong>としています（スピーカー再生だとチューバの音をマイクが拾い直して音が止まらなくなることがあります）。</li>
            <li>小さな声で反応しない場合は、右上の設定から<strong>マイク感度</strong>を右（100%方向）へ上げてください。</li>
            <li>声の高さが合わない場合は、左パネルの<strong>声（-2 / -1 / ±0）</strong>でオクターブを調整してください。</li>
            <li>声を出せない場所でも<strong>「基音」ボタン長押し</strong>（PCは <code>Space</code>）で選択中の管の基音を確認できます。</li>
          </ul>
        </div>
      </section>
    </div>

    <div class="sheet-backdrop" id="settings-backdrop" aria-hidden="true">
      <aside class="sheet" role="dialog" aria-label="設定と運指表">
        <div class="sheet-header">
          <h2 class="sheet-title">設定・運指ガイド</h2>
          <button class="icon-btn" id="close-settings" type="button" aria-label="閉じる">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <line x1="6" y1="6" x2="18" y2="18"></line>
              <line x1="18" y1="6" x2="6" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="sheet-section">
          <div class="sheet-label-row">
            <span>声のオクターブ変換</span>
            <span class="sheet-value" id="octave-value">${formatOctave(state.octaveShift)}</span>
          </div>
          <div class="segmented" style="width: 100%;" id="octave-selector">
            <button class="seg-btn ${state.octaveShift === -2 ? 'is-active' : ''}" style="flex:1;" data-oct="-2" type="button">-2 oct</button>
            <button class="seg-btn ${state.octaveShift === -1 ? 'is-active' : ''}" style="flex:1;" data-oct="-1" type="button">-1 oct</button>
            <button class="seg-btn ${state.octaveShift === 0 ? 'is-active' : ''}" style="flex:1;" data-oct="0" type="button">そのまま</button>
          </div>
        </div>

        <div class="sheet-section">
          <div class="sheet-label-row">
            <span>音量</span>
            <span class="sheet-value" id="volume-value">${Math.round(state.volume * 100)}%</span>
          </div>
          <input class="range-input" id="volume-slider" type="range" min="0" max="1" step="0.01" value="${state.volume}" />
        </div>

        <div class="sheet-section">
          <div class="sheet-label-row">
            <span>マイク感度（右ほど高感度）</span>
            <span class="sheet-value" id="gate-value">${state.micSensitivity}%</span>
          </div>
          <input class="range-input" id="gate-slider" type="range" min="0" max="100" step="1" value="${state.micSensitivity}" />
          <p class="sheet-desc">小さな声で反応させたい場合は右へ、周囲の雑音で勝手に鳴る場合は左へ調整してください（イヤホン使用推奨）。</p>
        </div>

        <div class="sheet-section">
          <div class="sheet-label-row">
            <span>エコーキャンセル（スピーカー用）</span>
          </div>
          <div class="segmented" style="width: 100%;" id="aec-selector">
            <button class="seg-btn ${!state.echoCancellation ? 'is-active' : ''}" style="flex:1;" data-aec="off" type="button">OFF（推奨）</button>
            <button class="seg-btn ${state.echoCancellation ? 'is-active' : ''}" style="flex:1;" data-aec="on" type="button">ON</button>
          </div>
          <p class="sheet-desc">通常はOFFが安定します（ONにすると端末によっては伸ばし声が途切れることがあります）。マイク起動中に変更した場合は、停止→開始で反映されます。</p>
        </div>

        <div class="sheet-section">
          <div class="sheet-label-row">
            <span>基準ピッチ (A4)</span>
            <span class="sheet-value" id="a4-value">${state.referenceA4} Hz</span>
          </div>
          <div class="segmented" style="width: 100%;" id="a4-selector">
            <button class="seg-btn ${state.referenceA4 === 440 ? 'is-active' : ''}" style="flex:1;" data-a4="440" type="button">440 Hz</button>
            <button class="seg-btn ${state.referenceA4 === 442 ? 'is-active' : ''}" style="flex:1;" data-a4="442" type="button">442 Hz</button>
            <button class="seg-btn ${state.referenceA4 === 443 ? 'is-active' : ''}" style="flex:1;" data-a4="443" type="button">443 Hz</button>
          </div>
        </div>

        <div class="sheet-section">
          <div class="sheet-label-row">
            <span id="chart-title">${TUBA_KEYS[state.key].japaneseLabel} 基本運指表</span>
          </div>
          <table class="fingering-table">
            <thead>
              <tr>
                <th>実音</th>
                <th>推奨運指</th>
                <th>替え指</th>
              </tr>
            </thead>
            <tbody id="fingering-tbody"></tbody>
          </table>
        </div>
      </aside>
    </div>
  `;
}

function formatOctave(shift: number): string {
  if (shift === 0) return '±0 oct';
  return `${shift} oct`;
}

function updateFingeringTable(): void {
  const tbody = document.getElementById('fingering-tbody');
  const title = document.getElementById('chart-title');
  if (!tbody) return;
  const spec = TUBA_KEYS[state.key];
  if (title) {
    title.textContent = `${spec.japaneseLabel} 基本運指表`;
  }
  const lowTonicMidi = spec.openPedalMidi + 12; // 2nd partial
  tbody.innerHTML = BASIC_FINGERING_CHART.map((entry) => {
    const freq = midiToFreq(lowTonicMidi + entry.semitonesFromLowTonic, state.referenceA4);
    const info = freqToNoteInfo(freq, state.referenceA4);
    return `
      <tr>
        <td>${info.name}</td>
        <td>${entry.preferred}</td>
        <td>${entry.alt ?? ''}</td>
      </tr>
    `;
  }).join('');
}

function updateValveVisuals(): void {
  const units = document.querySelectorAll<SVGGElement>('.valve-unit');
  units.forEach((el) => {
    const idx = Number(el.dataset.valve);
    if (Number.isInteger(idx) && state.pressedValves[idx]) {
      el.classList.add('is-pressed');
    } else {
      el.classList.remove('is-pressed');
    }
  });

  const label = formatFingering(state.pressedValves);
  const fVal = document.getElementById('fingering-value');
  const activeLabel = document.getElementById('valve-active-label');
  if (fVal) fVal.textContent = label;
  if (activeLabel) activeLabel.textContent = label;
}

function updateKeyUI(): void {
  const spec = TUBA_KEYS[state.key];
  state.lastPartial = null;
  const badge = document.getElementById('key-badge');
  if (badge) badge.textContent = spec.japaneseLabel;

  const blowBtn = document.getElementById('blow-btn');
  if (blowBtn) blowBtn.textContent = `基音 ${spec.label}`;

  document.querySelectorAll<HTMLButtonElement>('#key-selector .seg-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.key === state.key);
  });

  updateFingeringTable();

  if (state.blowPressed) {
    playBlowTestNote();
  }
}

function updateModeUI(): void {
  const hint = document.getElementById('valve-hint');
  if (hint) {
    hint.textContent = '1–4番の運指 × 声の高さで倍音発音';
  }
}

function updateQuickGuide(isSounding: boolean): void {
  const el = document.getElementById('quick-guide');
  if (!el) return;
  if (!state.micActive && !state.blowPressed) {
    el.textContent = 'イヤホン推奨 / マイク開始 → 声 → 運指';
    el.classList.remove('is-quiet');
    return;
  }
  if (state.blowPressed) {
    el.textContent = `${TUBA_KEYS[state.key].label}管の基音を再生中`;
    el.classList.add('is-quiet');
    return;
  }
  if (isSounding) {
    el.textContent = 'バルブ倍音列で発音中';
    el.classList.add('is-quiet');
  } else {
    el.textContent = 'マイクに「あー」と声を出すと鳴ります';
    el.classList.remove('is-quiet');
  }
}

function updateDisplay(
  soundingFreq: number | null,
  level: number,
  partial: number | null = null,
  centsOverride: number | null = null
): void {
  const noteEl = document.getElementById('note-display');
  const needleEl = document.getElementById('cents-needle');
  const centsEl = document.getElementById('cents-value');
  const freqEl = document.getElementById('freq-value');
  const partialEl = document.getElementById('partial-value');
  const breathEl = document.getElementById('breath-fill');

  if (breathEl) {
    breathEl.style.width = `${Math.round(Math.max(0, Math.min(1, level)) * 100)}%`;
  }

  updateQuickGuide(soundingFreq !== null);

  if (soundingFreq === null) {
    if (noteEl) {
      noteEl.classList.remove('is-sounding');
      noteEl.innerHTML = '—';
    }
    if (needleEl) {
      needleEl.classList.remove('is-sounding', 'is-in-tune');
      needleEl.style.left = '50%';
    }
    if (centsEl) centsEl.textContent = '0 ct';
    if (freqEl) freqEl.textContent = '— Hz';
    if (partialEl) partialEl.textContent = '—';
    return;
  }

  const info = freqToNoteInfo(soundingFreq, state.referenceA4);
  const cents = centsOverride ?? info.cents;
  const clampedCents = Math.max(-50, Math.min(50, cents));
  const needlePct = 50 + (clampedCents / 50) * 46;

  if (noteEl) {
    noteEl.classList.add('is-sounding');
    noteEl.innerHTML = `${info.pitchClass}<span class="note-oct">${info.octave}</span>`;
  }
  if (needleEl) {
    needleEl.classList.add('is-sounding');
    needleEl.classList.toggle('is-in-tune', Math.abs(cents) <= 8);
    needleEl.style.left = `${needlePct}%`;
  }
  if (centsEl) {
    centsEl.textContent = `${cents > 0 ? '+' : ''}${cents} ct`;
  }
  if (freqEl) {
    freqEl.textContent = `${soundingFreq.toFixed(1)} Hz`;
  }
  if (partialEl) {
    partialEl.textContent = partial !== null ? `第${partial}` : '—';
  }
}

function getValveBrightness(): number {
  const drop = getValveDrop(state.pressedValves);
  // Longer tubing subtly warms the tone
  return Math.max(0.76, 1 - drop * 0.022);
}

function handleMicPitch(rawFreq: number | null, rms: number, active: boolean): void {
  if (state.blowPressed) return;

  const gate = sensitivityToGate(state.micSensitivity);
  const normalizedLevel = Math.max(0, Math.min(1, (rms - gate * 0.4) / 0.095));

  if (!active || rawFreq === null) {
    state.lastPartial = null;
    synth.release();
    updateDisplay(null, Math.min(1, rms / 0.14));
    return;
  }

  const shiftedFreq = rawFreq * Math.pow(2, state.octaveShift);
  state.lastVoiceFreq = shiftedFreq;

  const snapped = snapToHarmonic(
    shiftedFreq,
    state.key,
    state.pressedValves,
    state.referenceA4,
    state.lastPartial
  );
  state.lastPartial = snapped.partial;
  synth.updateNote(snapped.freq, normalizedLevel, getValveBrightness());
  updateDisplay(snapped.freq, normalizedLevel, snapped.partial, snapped.centsOff);
}

function playBlowTestNote(): void {
  const spec = TUBA_KEYS[state.key];
  // Always play the selected horn's open fundamental (2nd partial, Bb2 / C3 / Eb3 / F3)
  const midi = spec.openPedalMidi + 12;
  const freq = midiToFreq(midi, state.referenceA4);
  synth.updateNote(freq, 0.78, 1);
  updateDisplay(freq, 0.78, 2, 0);
}

async function toggleMic(): Promise<void> {
  const btn = document.getElementById('mic-toggle');
  const label = document.getElementById('mic-btn-label');
  const errorEl = document.getElementById('error-line');

  if (errorEl) errorEl.textContent = '';

  if (state.micActive) {
    mic.stop();
    synth.release();
    state.micActive = false;
    btn?.classList.remove('is-active');
    if (label) label.textContent = 'マイク開始';
    updateDisplay(null, 0);
    return;
  }

  try {
    const ctx = await synth.init();
    await mic.start(ctx, (res) => {
      handleMicPitch(res.freq, res.rms, res.active);
    });
    state.micActive = true;
    btn?.classList.add('is-active');
    if (label) label.textContent = 'マイク停止';
    updateQuickGuide(false);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'マイクへのアクセスに失敗しました。権限設定をご確認ください。';
    state.errorMessage = message;
    if (errorEl) errorEl.textContent = message;
  }
}

function setValvePressed(valveIdx: number, pressed: boolean): void {
  if (valveIdx < 0 || valveIdx > 3) return;
  if (state.pressedValves[valveIdx] === pressed) return;
  state.pressedValves[valveIdx] = pressed;
  state.lastPartial = null;
  if (pressed) {
    tapHaptic(6);
  }
  updateValveVisuals();
}

function bindValvePointers(): void {
  const container = document.getElementById('valves-container');
  if (!container) return;

  const findValveFromPoint = (clientX: number, clientY: number): number | null => {
    const target = document.elementFromPoint(clientX, clientY);
    if (!target) return null;
    const hit = target.closest('[data-valve]');
    if (!hit) return null;
    const idx = Number((hit as HTMLElement | SVGElement).dataset.valve);
    return Number.isInteger(idx) ? idx : null;
  };

  const syncPointers = () => {
    const next: [boolean, boolean, boolean, boolean] = [false, false, false, false];
    pointerToValve.forEach((vIdx) => {
      if (vIdx >= 0 && vIdx < 4) next[vIdx] = true;
    });
    for (let i = 0; i < 4; i++) {
      if (state.pressedValves[i] !== next[i]) {
        setValvePressed(i, next[i]);
      }
    }
  };

  container.addEventListener('pointerdown', (e) => {
    const idx = findValveFromPoint(e.clientX, e.clientY);
    if (idx === null) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointerToValve.set(e.pointerId, idx);
    syncPointers();
  });

  container.addEventListener('pointermove', (e) => {
    if (!pointerToValve.has(e.pointerId)) return;
    e.preventDefault();
    const idx = findValveFromPoint(e.clientX, e.clientY);
    if (idx === null) {
      pointerToValve.delete(e.pointerId);
    } else {
      pointerToValve.set(e.pointerId, idx);
    }
    syncPointers();
  });

  const endPointer = (e: PointerEvent) => {
    if (!pointerToValve.has(e.pointerId)) return;
    pointerToValve.delete(e.pointerId);
    syncPointers();
  };

  container.addEventListener('pointerup', endPointer);
  container.addEventListener('pointercancel', endPointer);
}

function setHelpOpen(open: boolean): void {
  state.helpOpen = open;
  const backdrop = document.getElementById('help-backdrop');
  if (!backdrop) return;
  backdrop.classList.toggle('is-open', open);
  backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
}

function setSettingsOpen(open: boolean): void {
  state.settingsOpen = open;
  const backdrop = document.getElementById('settings-backdrop');
  if (!backdrop) return;
  backdrop.classList.toggle('is-open', open);
  backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
}

function bindEvents(): void {
  // Key selector
  document.getElementById('key-selector')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-key]');
    if (!btn) return;
    const nextKey = btn.dataset.key as TubaKey;
    if (nextKey === state.key) return;
    state.key = nextKey;
    tapHaptic(8);
    updateKeyUI();
  });

  // Valve style selector
  document.getElementById('valve-style-selector')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-style]');
    if (!btn) return;
    const nextStyle = btn.dataset.style as ValveStyle;
    if (nextStyle === state.valveStyle) return;
    state.valveStyle = nextStyle;
    tapHaptic(8);
    document
      .querySelectorAll<HTMLButtonElement>('#valve-style-selector .seg-btn')
      .forEach((b) => b.classList.toggle('is-active', b.dataset.style === state.valveStyle));
    const container = document.getElementById('valves-container');
    if (container) {
      container.innerHTML = renderValvesMarkup(state.valveStyle);
      updateValveVisuals();
    }
  });

  // Mic toggle
  document.getElementById('mic-toggle')?.addEventListener('click', () => {
    void toggleMic();
  });

  // Audition / Blow button (pointer hold)
  const blowBtn = document.getElementById('blow-btn');
  const startBlow = async (e?: Event) => {
    e?.preventDefault();
    await synth.init();
    state.blowPressed = true;
    blowBtn?.classList.add('is-pressed');
    playBlowTestNote();
  };
  const stopBlow = () => {
    if (!state.blowPressed) return;
    state.blowPressed = false;
    blowBtn?.classList.remove('is-pressed');
    if (!state.micActive) {
      synth.release();
      updateDisplay(null, 0);
    }
  };
  blowBtn?.addEventListener('pointerdown', (e) => {
    void startBlow(e);
  });
  window.addEventListener('pointerup', stopBlow);
  window.addEventListener('pointercancel', stopBlow);

  // Help modal
  document.getElementById('open-help')?.addEventListener('click', () => setHelpOpen(true));
  document.getElementById('close-help')?.addEventListener('click', () => setHelpOpen(false));
  document.getElementById('help-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) setHelpOpen(false);
  });

  // Settings drawer
  document.getElementById('open-settings')?.addEventListener('click', () => setSettingsOpen(true));
  document.getElementById('close-settings')?.addEventListener('click', () => setSettingsOpen(false));
  document.getElementById('settings-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) setSettingsOpen(false);
  });

  // Octave shift (synced between left pane quick selector and settings sheet)
  const onOctaveClick = (e: Event) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-oct]');
    if (!btn) return;
    state.octaveShift = Number(btn.dataset.oct);
    tapHaptic(6);
    document
      .querySelectorAll<HTMLButtonElement>('[data-oct]')
      .forEach((b) => b.classList.toggle('is-active', Number(b.dataset.oct) === state.octaveShift));
    const el = document.getElementById('octave-value');
    if (el) el.textContent = formatOctave(state.octaveShift);
  };
  document.getElementById('quick-octave-selector')?.addEventListener('click', onOctaveClick);
  document.getElementById('octave-selector')?.addEventListener('click', onOctaveClick);

  // Volume
  document.getElementById('volume-slider')?.addEventListener('input', (e) => {
    const val = Number((e.target as HTMLInputElement).value);
    state.volume = val;
    synth.setVolume(val);
    const el = document.getElementById('volume-value');
    if (el) el.textContent = `${Math.round(val * 100)}%`;
  });

  // Mic sensitivity (0..100%, higher = more sensitive)
  document.getElementById('gate-slider')?.addEventListener('input', (e) => {
    const pct = Number((e.target as HTMLInputElement).value);
    state.micSensitivity = pct;
    mic.setGateThreshold(sensitivityToGate(pct));
    const el = document.getElementById('gate-value');
    if (el) el.textContent = `${pct}%`;
  });

  // Echo cancellation toggle
  document.getElementById('aec-selector')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-aec]');
    if (!btn) return;
    const enabled = btn.dataset.aec === 'on';
    state.echoCancellation = enabled;
    mic.setEchoCancellation(enabled);
    document
      .querySelectorAll<HTMLButtonElement>('#aec-selector .seg-btn')
      .forEach((b) => b.classList.toggle('is-active', (b.dataset.aec === 'on') === enabled));
  });

  // Reference A4
  document.getElementById('a4-selector')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-a4]');
    if (!btn) return;
    state.referenceA4 = Number(btn.dataset.a4);
    document
      .querySelectorAll<HTMLButtonElement>('#a4-selector .seg-btn')
      .forEach((b) => b.classList.toggle('is-active', Number(b.dataset.a4) === state.referenceA4));
    const el = document.getElementById('a4-value');
    if (el) el.textContent = `${state.referenceA4} Hz`;
    updateFingeringTable();
    if (state.blowPressed) playBlowTestNote();
  });

  // Desktop keyboard shortcuts (1-4 or A/S/D/F for valves, Space for audition blow)
  const keyToValve: Record<string, number> = {
    '1': 0,
    '2': 1,
    '3': 2,
    '4': 3,
    a: 0,
    s: 1,
    d: 2,
    f: 3,
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k in keyToValve) {
      setValvePressed(keyToValve[k], true);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      void startBlow();
      return;
    }
    if (e.key === 'Escape') {
      if (state.helpOpen) setHelpOpen(false);
      if (state.settingsOpen) setSettingsOpen(false);
    }
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k in keyToValve) {
      setValvePressed(keyToValve[k], false);
      return;
    }
    if (e.code === 'Space') {
      stopBlow();
    }
  });

  bindValvePointers();
}

renderShell();
mic.setGateThreshold(sensitivityToGate(state.micSensitivity));
updateFingeringTable();
updateModeUI();
updateValveVisuals();
bindEvents();
