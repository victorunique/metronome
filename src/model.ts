export const LEVELS = ['accent', 'normal', 'soft', 'mute'] as const;
export const SOUNDS = [
  'click',
  'woodblock',
  'cowbell',
  'hihat',
  'rimshot',
  'claves',
  'snare',
  'low-tom',
  'shaker',
  'beep',
] as const;
export type RhythmStep = { offset: number; audible: boolean };
const steps = (offsets: number[], rests: number[] = []): RhythmStep[] =>
  offsets.map((offset, i) => ({ offset, audible: !rests.includes(i) }));
export const PATTERNS = {
  none: steps([0]),
  'two-per-beat': steps([0, 1 / 2]),
  triplets: steps([0, 1 / 3, 2 / 3]),
  'four-per-beat': steps([0, 1 / 4, 1 / 2, 3 / 4]),
  'dotted-long-short': steps([0, 3 / 4]),
  'dotted-short-long': steps([0, 1 / 4]),
  offbeat: steps([0, 1 / 2], [0]),
  'triplets-rest-1': steps([0, 1 / 3, 2 / 3], [0]),
  'triplets-rest-2': steps([0, 1 / 3, 2 / 3], [1]),
  'triplets-rest-3': steps([0, 1 / 3, 2 / 3], [2]),
} as const;
// Audible offsets remain available to schedule consumers; the step registry
// retains rests for notation and visual time, including silent downbeats.
export const SUBDIVISIONS = Object.fromEntries(
  Object.entries(PATTERNS).map(([id, pattern]) => [
    id,
    pattern.filter((s) => s.audible).map((s) => s.offset),
  ]),
) as Record<keyof typeof PATTERNS, number[]>;
export type Level = (typeof LEVELS)[number];
export type Sound = (typeof SOUNDS)[number];
export type Subdivision = keyof typeof SUBDIVISIONS;
export type Track = { sound: Sound; volume: number; muted: boolean; levels: Level[] };
export type Settings = {
  schemaVersion: 2;
  mode: 'metronome' | 'polyrhythm';
  tempoBpm: number;
  metronome: {
    numerator: number;
    denominator: number;
    levels: Level[];
    subdivision: Subdivision;
    sound: Sound;
  };
  polyrhythm: { a: number; b: number; trackA: Track; trackB: Track };
  masterVolume: number;
  masterMuted: boolean;
  visualMode: 'colour' | 'pendulum';
  theme: 'system' | 'light' | 'dark';
  reducedMotion: 'system' | 'on' | 'off';
  keyboardShortcuts: boolean;
  keepScreenAwake: boolean;
};
export const defaultLevels = (n: number): Level[] =>
  Array.from({ length: n }, (_, i) => (i === 0 ? 'accent' : 'normal'));
export const defaults = (): Settings => ({
  schemaVersion: 2,
  mode: 'metronome',
  tempoBpm: 120,
  metronome: { numerator: 4, denominator: 4, levels: defaultLevels(4), subdivision: 'none', sound: 'click' },
  polyrhythm: {
    a: 3,
    b: 2,
    trackA: { sound: 'click', volume: 0.7, muted: false, levels: defaultLevels(3) },
    trackB: { sound: 'woodblock', volume: 0.7, muted: false, levels: defaultLevels(2) },
  },
  masterVolume: 0.6,
  masterMuted: false,
  visualMode: 'colour',
  theme: 'system',
  reducedMotion: 'system',
  keyboardShortcuts: true,
  keepScreenAwake: false,
});
export const integerInRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
export const parseInteger = (text: string, min: number, max: number): number | null =>
  /^\d+$/.test(text.trim()) && integerInRange(Number(text), min, max) ? Number(text) : null;
const record = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const member = <T extends string>(x: unknown, list: readonly T[]): x is T =>
  typeof x === 'string' && list.includes(x as T);
const volume = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1;
const validLevels = (x: unknown, n: number): x is Level[] =>
  Array.isArray(x) && x.length === n && x.every((v) => member(v, LEVELS));
function track(x: unknown, n: number): Track | null {
  if (
    !record(x) ||
    !member(x.sound, SOUNDS) ||
    !volume(x.volume) ||
    typeof x.muted !== 'boolean' ||
    !validLevels(x.levels, n)
  )
    return null;
  return { sound: x.sound, volume: x.volume, muted: x.muted, levels: [...x.levels] };
}
export function validateSettings(x: unknown): Settings | null {
  if (
    !record(x) ||
    x.schemaVersion !== 2 ||
    !member(x.mode, ['metronome', 'polyrhythm']) ||
    !integerInRange(x.tempoBpm, 20, 300)
  )
    return null;
  const m = x.metronome,
    p = x.polyrhythm;
  if (
    !record(m) ||
    !integerInRange(m.numerator, 1, 16) ||
    ![2, 4, 8, 16].includes(m.denominator as number) ||
    !validLevels(m.levels, m.numerator) ||
    !member(m.sound, SOUNDS) ||
    !member(m.subdivision, Object.keys(SUBDIVISIONS) as Subdivision[])
  )
    return null;
  if (!record(p) || !integerInRange(p.a, 1, 12) || !integerInRange(p.b, 1, 12)) return null;
  const a = track(p.trackA, p.a),
    b = track(p.trackB, p.b);
  if (
    !a ||
    !b ||
    !volume(x.masterVolume) ||
    typeof x.masterMuted !== 'boolean' ||
    !member(x.visualMode, ['colour', 'pendulum']) ||
    !member(x.theme, ['system', 'light', 'dark']) ||
    !member(x.reducedMotion, ['system', 'on', 'off']) ||
    typeof x.keyboardShortcuts !== 'boolean' ||
    typeof x.keepScreenAwake !== 'boolean'
  )
    return null;
  return {
    schemaVersion: 2,
    mode: x.mode,
    tempoBpm: x.tempoBpm,
    metronome: {
      numerator: m.numerator,
      denominator: m.denominator as number,
      levels: [...m.levels],
      sound: m.sound,
      subdivision: m.subdivision,
    },
    polyrhythm: { a: p.a, b: p.b, trackA: a, trackB: b },
    masterVolume: x.masterVolume,
    masterMuted: x.masterMuted,
    visualMode: x.visualMode,
    theme: x.theme,
    reducedMotion: x.reducedMotion,
    keyboardShortcuts: x.keyboardShortcuts,
    keepScreenAwake: x.keepScreenAwake,
  };
}
export const nextLevel = (level: Level): Level => LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];
export const cycleLength = (s: Settings) => (s.mode === 'metronome' ? s.metronome.numerator : s.polyrhythm.a);
export function structure(s: Settings): string {
  return JSON.stringify(
    s.mode === 'metronome'
      ? [s.mode, s.metronome.numerator, s.metronome.denominator, s.metronome.levels, s.metronome.subdivision]
      : [s.mode, s.polyrhythm.a, s.polyrhythm.b, s.polyrhythm.trackA.levels, s.polyrhythm.trackB.levels],
  );
}
export function changeSignature(s: Settings, numerator: number, denominator: number): Settings {
  return { ...s, metronome: { ...s.metronome, numerator, denominator, levels: defaultLevels(numerator) } };
}
export function changeRatio(s: Settings, a: number, b: number): Settings {
  return {
    ...s,
    polyrhythm: {
      ...s.polyrhythm,
      a,
      b,
      trackA: { ...s.polyrhythm.trackA, levels: defaultLevels(a) },
      trackB: { ...s.polyrhythm.trackB, levels: defaultLevels(b) },
    },
  };
}
export function silenceReason(s: Settings): string {
  if (s.masterMuted) return 'Sound is muted.';
  if (s.masterVolume === 0) return 'Volume is set to zero.';
  if (s.mode === 'metronome')
    return s.metronome.levels.every((l) => l === 'mute') ? 'All beats are muted.' : '';
  return [s.polyrhythm.trackA, s.polyrhythm.trackB].every(
    (t) => t.muted || t.volume === 0 || t.levels.every((l) => l === 'mute'),
  )
    ? 'Both tracks are muted.'
    : '';
}
