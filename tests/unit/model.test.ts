import { describe, it, expect } from 'vitest';
import {
  defaults,
  validateSettings,
  parseInteger,
  changeRatio,
  changeSignature,
  defaultLevels,
  nextLevel,
  silenceReason,
  structure,
  SOUNDS,
  SUBDIVISIONS,
} from '../../src/model';
describe('F02–F11 settings contracts', () => {
  it('round-trips defaults and strips unknown keys', () => {
    expect(validateSettings({ ...defaults(), unknown: 'discard' })).toEqual(defaults());
  });
  it.each(['', '1.2', 'NaN', '-5', '301', '19', '2e2', 'Infinity'])('rejects invalid tempo %s', (text) =>
    expect(parseInteger(text, 20, 300)).toBeNull(),
  );
  it.each(['20', '120', '300', ' 120 '])('accepts %s', (text) =>
    expect(parseInteger(text, 20, 300)).toBe(Number(text)),
  );
  it.each([
    null,
    [],
    {},
    { ...defaults(), schemaVersion: 3 },
    { ...defaults(), tempoBpm: 0 },
    { ...defaults(), masterVolume: NaN },
    { ...defaults(), theme: 'bad' },
    { ...defaults(), keyboardShortcuts: 'yes' },
  ])('rejects invalid persisted configuration %#', (data) => expect(validateSettings(data)).toBeNull());
  it('validates every rhythm field and track independently', () => {
    for (const invalid of [
      { numerator: 17 },
      { denominator: 3 },
      { levels: ['accent'] },
      { sound: 'bad' },
      { subdivision: '__proto__' },
    ])
      expect(
        validateSettings({ ...defaults(), metronome: { ...defaults().metronome, ...invalid } }),
      ).toBeNull();
    for (const invalid of [
      { a: 0 },
      { b: 13 },
      { trackA: {} },
      { trackB: { ...defaults().polyrhythm.trackB, volume: 2 } },
    ])
      expect(
        validateSettings({ ...defaults(), polyrhythm: { ...defaults().polyrhythm, ...invalid } }),
      ).toBeNull();
    expect(validateSettings({ ...defaults(), polyrhythm: null })).toBeNull();
  });
  it('accepts all sounds, subdivisions and legal edge values', () => {
    for (const sound of SOUNDS)
      for (const subdivision of Object.keys(SUBDIVISIONS)) {
        const s = changeSignature(defaults(), 16, 16);
        s.metronome.sound = sound;
        s.metronome.subdivision = subdivision as keyof typeof SUBDIVISIONS;
        expect(validateSettings(s)).toEqual(s);
      }
    expect(validateSettings(changeRatio(defaults(), 1, 12))).not.toBeNull();
  });
  it('cycles all four levels and resets levels on signature/ratio change', () => {
    expect(['accent', 'normal', 'soft', 'mute'].map((l) => nextLevel(l as 'accent'))).toEqual([
      'normal',
      'soft',
      'mute',
      'accent',
    ]);
    expect(changeSignature(defaults(), 3, 8).metronome.levels).toEqual(defaultLevels(3));
    expect(changeRatio(defaults(), 6, 4).polyrhythm.trackA.levels).toHaveLength(6);
  });
  it('distinguishes all silent states without confusing silence with stop', () => {
    const s = defaults();
    expect(silenceReason(s)).toBe('');
    s.masterMuted = true;
    expect(silenceReason(s)).toContain('muted');
    s.masterMuted = false;
    s.masterVolume = 0;
    expect(silenceReason(s)).toContain('zero');
    s.masterVolume = 1;
    s.metronome.levels.fill('mute');
    expect(silenceReason(s)).toBe('All beats are muted.');
    s.mode = 'polyrhythm';
    expect(silenceReason(s)).toBe('');
    s.polyrhythm.trackA.muted = true;
    s.polyrhythm.trackB.volume = 0;
    expect(silenceReason(s)).toBe('Both tracks are muted.');
  });
  it('does not treat theme and sound as structural edits', () => {
    const s = defaults();
    expect(structure(s)).toBe(
      structure({ ...s, theme: 'dark', metronome: { ...s.metronome, sound: 'hihat' } }),
    );
  });
});
