export type TubaKey = 'Bb' | 'C' | 'Eb' | 'F';
export type ValveStyle = 'piston' | 'rotary';
export type PlayMode = 'voice' | 'valve';

export interface TubaKeySpec {
  id: TubaKey;
  label: string;
  japaneseLabel: string;
  /** Pedal (1st partial) open MIDI note */
  openPedalMidi: number;
  /** Typical comfortable octave shift for singing/humming into mic */
  defaultOctaveShift: number;
  /** Concert pitch name of open fundamental */
  fundamentalName: string;
  /** Approximate tube length in meters */
  tubeLengthM: string;
}

export const TUBA_KEYS: Record<TubaKey, TubaKeySpec> = {
  Bb: {
    id: 'Bb',
    label: 'B♭',
    japaneseLabel: 'B♭管（ベー管）',
    openPedalMidi: 34, // Bb1 (58.27 Hz)
    defaultOctaveShift: -1,
    fundamentalName: 'B♭1',
    tubeLengthM: '5.4m',
  },
  C: {
    id: 'C',
    label: 'C',
    japaneseLabel: 'C管（ツェー管）',
    openPedalMidi: 36, // C2 (65.41 Hz)
    defaultOctaveShift: -1,
    fundamentalName: 'C2',
    tubeLengthM: '4.9m',
  },
  Eb: {
    id: 'Eb',
    label: 'E♭',
    japaneseLabel: 'E♭管（エス管）',
    openPedalMidi: 39, // Eb2 (77.78 Hz)
    defaultOctaveShift: -1,
    fundamentalName: 'E♭2',
    tubeLengthM: '4.1m',
  },
  F: {
    id: 'F',
    label: 'F',
    japaneseLabel: 'F管（エフ管）',
    openPedalMidi: 41, // F2 (87.31 Hz)
    defaultOctaveShift: -1,
    fundamentalName: 'F2',
    tubeLengthM: '3.7m',
  },
};

export const TUBA_KEY_ORDER: TubaKey[] = ['Bb', 'C', 'Eb', 'F'];

/** Standard 4-valve tuba semitone drops: 1=-2, 2=-1, 3=-3, 4=-5 */
export const VALVE_SEMITONE_DROPS = [2, 1, 3, 5] as const;

export const VALVE_LABELS = ['1', '2', '3', '4'] as const;

const NOTE_NAMES_FLAT = [
  'C',
  'D♭',
  'D',
  'E♭',
  'E',
  'F',
  'G♭',
  'G',
  'A♭',
  'A',
  'B♭',
  'B',
] as const;

export function midiToFreq(midi: number, a4 = 442): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number, a4 = 442): number {
  return 69 + 12 * Math.log2(freq / a4);
}

export interface NoteInfo {
  midi: number;
  name: string;
  pitchClass: string;
  octave: number;
  cents: number;
  freq: number;
}

export function freqToNoteInfo(freq: number, a4 = 442): NoteInfo {
  const midiFloat = freqToMidi(freq, a4);
  const rounded = Math.round(midiFloat);
  const cents = Math.round((midiFloat - rounded) * 100);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const pitchClass = NOTE_NAMES_FLAT[pc];
  return {
    midi: rounded,
    name: `${pitchClass}${octave}`,
    pitchClass,
    octave,
    cents,
    freq,
  };
}

export function getValveDrop(pressedValves: readonly boolean[]): number {
  let drop = 0;
  for (let i = 0; i < 4; i++) {
    if (pressedValves[i]) {
      drop += VALVE_SEMITONE_DROPS[i];
    }
  }
  return drop;
}

/**
 * Computes the harmonic series frequencies available for the selected tuba key
 * and currently pressed valve combination.
 */
export function getHarmonicSeries(
  key: TubaKey,
  pressedValves: readonly boolean[],
  a4 = 442,
  maxPartial = 12
): { partial: number; freq: number; midiFloat: number }[] {
  const spec = TUBA_KEYS[key];
  const fundamentalMidi = spec.openPedalMidi - getValveDrop(pressedValves);
  const fundamentalFreq = midiToFreq(fundamentalMidi, a4);
  const series: { partial: number; freq: number; midiFloat: number }[] = [];
  for (let n = 1; n <= maxPartial; n++) {
    const freq = fundamentalFreq * n;
    series.push({
      partial: n,
      freq,
      midiFloat: freqToMidi(freq, a4),
    });
  }
  return series;
}

/**
 * Snaps an input frequency (after octave shift) to the closest partial in the
 * current valve's harmonic series.
 * When `stickyPartial` is provided (and valve/key did not just change), a small
 * hysteresis margin prevents rapid fluttering near partial boundaries.
 */
export function snapToHarmonic(
  targetFreq: number,
  key: TubaKey,
  pressedValves: readonly boolean[],
  a4 = 442,
  stickyPartial: number | null = null
): { freq: number; partial: number; centsOff: number } {
  const series = getHarmonicSeries(key, pressedValves, a4, 14);
  const targetMidi = freqToMidi(targetFreq, a4);
  let best = series[0];
  let bestScore = Infinity;

  for (const item of series) {
    const dist = Math.abs(item.midiFloat - targetMidi);
    // Favor the currently sounding partial slightly (~0.45 semitone margin)
    const score = item.partial === stickyPartial ? dist - 0.45 : dist;
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return {
    freq: best.freq,
    partial: best.partial,
    centsOff: Math.round((targetMidi - best.midiFloat) * 100),
  };
}

/** Returns a readable fingering string such as "1・3" or "開放" */
export function formatFingering(pressedValves: readonly boolean[]): string {
  const active: string[] = [];
  for (let i = 0; i < 4; i++) {
    if (pressedValves[i]) active.push(String(i + 1));
  }
  return active.length === 0 ? '開放' : active.join('・');
}

/**
 * Common suggested fingering rows for the compact reference sheet,
 * shown as semitone offsets relative to the selected key's 2nd partial (low tonic).
 */
export interface FingeringEntry {
  semitonesFromLowTonic: number;
  preferred: string;
  alt?: string;
}

export const BASIC_FINGERING_CHART: FingeringEntry[] = [
  { semitonesFromLowTonic: -12, preferred: '開放', alt: 'ペダル' },
  { semitonesFromLowTonic: -7, preferred: '開放', alt: '4 (低)' },
  { semitonesFromLowTonic: -5, preferred: '4', alt: '1・3' },
  { semitonesFromLowTonic: -4, preferred: '2・4' },
  { semitonesFromLowTonic: -3, preferred: '1・4' },
  { semitonesFromLowTonic: -2, preferred: '1・2・4', alt: '3・4' },
  { semitonesFromLowTonic: -1, preferred: '2・3・4' },
  { semitonesFromLowTonic: 0, preferred: '開放' },
  { semitonesFromLowTonic: 1, preferred: '2・3・4' },
  { semitonesFromLowTonic: 2, preferred: '1・2・4', alt: '1・3' },
  { semitonesFromLowTonic: 3, preferred: '1・4', alt: '3' },
  { semitonesFromLowTonic: 4, preferred: '2・4', alt: '1・2' },
  { semitonesFromLowTonic: 5, preferred: '4', alt: '1' },
  { semitonesFromLowTonic: 6, preferred: '2' },
  { semitonesFromLowTonic: 7, preferred: '開放' },
  { semitonesFromLowTonic: 8, preferred: '2・3' },
  { semitonesFromLowTonic: 9, preferred: '1・2' },
  { semitonesFromLowTonic: 10, preferred: '1' },
  { semitonesFromLowTonic: 11, preferred: '2' },
  { semitonesFromLowTonic: 12, preferred: '開放' },
];
