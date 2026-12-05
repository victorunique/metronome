import { describe, it, expect } from 'vitest';
import { defaults, changeSignature, changeRatio, SUBDIVISIONS, type Subdivision } from '../../src/model';
import { rhythmEvents, Timeline, visualPosition } from '../../src/rhythm';
describe('F03 F04 F08 F09 rhythm mathematics', () => {
  it('4/4 and 6/8 use denominator beats with half-open bar boundaries', () => {
    expect(new Timeline(defaults(), 0).events(0, 2).map((e) => e.time)).toEqual([0, 0.5, 1, 1.5]);
    expect(new Timeline(changeSignature(defaults(), 6, 8), 0).events(0, 3).map((e) => e.time)).toEqual([
      0, 0.5, 1, 1.5, 2, 2.5,
    ]);
  });
  it.each(Object.keys(SUBDIVISIONS) as Subdivision[])(
    'generates exact %s positions without extra clicks',
    (subdivision) => {
      const s = defaults();
      s.metronome.subdivision = subdivision;
      expect(rhythmEvents(s, 0, 1).map((e) => e.position)).toEqual(SUBDIVISIONS[subdivision]);
    },
  );
  it('inherits beat levels into all subdivisions', () => {
    const s = defaults();
    s.metronome.subdivision = 'triplets';
    s.metronome.levels = ['accent', 'mute', 'soft', 'normal'];
    const events = rhythmEvents(s, 0, 4);
    expect(events.slice(0, 3).map((e) => e.gain)).toEqual([1, 0.45, 0.45]);
    expect(events.slice(3, 6).every((e) => e.gain === 0)).toBe(true);
    expect(events[6].gain).toBe(0.35);
    expect(events[9].gain).toBe(0.65);
  });
  it('3:2 shares its origin and never duplicates the next cycle', () => {
    const s = defaults();
    s.mode = 'polyrhythm';
    const t = new Timeline(s, 0);
    expect(
      t
        .events(0, 1.5)
        .filter((e) => e.track === 'A')
        .map((e) => e.time),
    ).toEqual([0, 0.5, 1]);
    expect(
      t
        .events(0, 1.5)
        .filter((e) => e.track === 'B')
        .map((e) => e.time),
    ).toEqual([0, 0.75]);
    expect(t.events(1.5, 1.51)).toHaveLength(2);
  });
  it('handles every ratio 1–12 without simplifying equal/common-factor ratios', () => {
    for (let a = 1; a <= 12; a++)
      for (let b = 1; b <= 12; b++) {
        const s = changeRatio(defaults(), a, b);
        s.mode = 'polyrhythm';
        const events = rhythmEvents(s, 0, a);
        expect(events.filter((e) => e.track === 'A')).toHaveLength(a);
        expect(events.filter((e) => e.track === 'B')).toHaveLength(b);
        expect(events.every((e) => e.position < a)).toBe(true);
      }
  });
  it('does not accumulate rounding drift over 10 minutes', () => {
    const t = new Timeline(defaults(), 0);
    const e = t.events(0, 600);
    expect(e).toHaveLength(1200);
    expect(e.at(-1)?.time).toBe(599.5);
  });
});
describe('F02 phase-preserving live changes', () => {
  it('preserves the B phase while changing tempo at A pulse 2 (AC11)', () => {
    const s = defaults();
    s.mode = 'polyrhythm';
    const t = new Timeline(s, 0);
    t.update({ ...s, tempoBpm: 60 }, 0.2);
    expect(t.events(0.5, 2.51).map((e) => [e.track, e.time])).toEqual([
      ['A', 0.5],
      ['B', 1],
      ['A', 1.5],
      ['A', 2.5],
      ['B', 2.5],
    ]);
  });
  it('applies structural edits at the next bar and keeps only latest targets', () => {
    const s = defaults(),
      t = new Timeline(s, 0);
    t.update(changeSignature(s, 3, 8), 0.1);
    t.update(changeSignature(s, 5, 4), 0.2);
    expect(t.at(1).settings.metronome.numerator).toBe(4);
    expect(t.at(2).settings.metronome.numerator).toBe(5);
    expect(t.events(2, 4.5)).toHaveLength(5);
  });
  it('combines pending structure and tempo at correct musical positions', () => {
    const s = defaults(),
      t = new Timeline(s, 0),
      next = changeSignature({ ...s, tempoBpm: 60 }, 3, 4);
    t.update(next, 0.2);
    expect(t.at(3.49).settings.metronome.numerator).toBe(4);
    expect(t.at(3.5).settings.metronome.numerator).toBe(3);
    expect(t.events(3.5, 6.5).map((e) => e.time)).toEqual([3.5, 4.5, 5.5]);
  });
  it('bounds historical state during repeated edits', () => {
    const t = new Timeline(defaults(), 0);
    for (let i = 0; i < 100; i++) {
      t.update({ ...defaults(), tempoBpm: i % 2 ? 120 : 121 }, i);
      t.prune(i);
    }
    expect(t.segments.length).toBeLessThan(12);
  });
});
describe('F06 F07 visual phase', () => {
  it('starts neutral, follows continuous odd-bar phase, and tracks subdivisions', () => {
    expect(visualPosition(null, 0).a).toBe(-1);
    const s = changeSignature(defaults(), 3, 4);
    s.metronome.subdivision = 'triplets';
    const t = new Timeline(s, 1);
    expect(visualPosition(t, 0).swing).toBe(0);
    expect(visualPosition(t, 1).swing).toBe(-28);
    expect(visualPosition(t, 2.5).swing).toBe(28);
    expect(visualPosition(t, 1.2).sub).toBe(1);
  });
});
it('rest slots remain visual positions without promoting the first sound to a downbeat', () => {
  const s = defaults();
  for (const id of ['offbeat', 'triplets-rest-1', 'triplets-rest-2', 'triplets-rest-3'] as const) {
    s.metronome.subdivision = id;
    const events = rhythmEvents(s, 0, 1);
    for (const e of events) expect(e.gain).toBe(e.position === 0 ? 1 : 0.45);
    if (id === 'offbeat' || id === 'triplets-rest-1') expect(events[0].position).toBeGreaterThan(0);
    expect(visualPosition(new Timeline(s, 0), 0).sub).toBe(0);
    s.metronome.levels[0] = 'mute';
    expect(rhythmEvents(s, 0, 1).every((e) => e.gain === 0)).toBe(true);
    s.metronome.levels[0] = 'accent';
  }
});

it.each([1, 3, 4])('marks only the bar origin in repeating %i-beat bars', (length) => {
  const s = changeSignature(defaults(), length, 4);
  s.metronome.subdivision = 'triplets';
  s.metronome.levels.fill('accent');
  s.metronome.levels[0] = 'soft';
  const events = rhythmEvents(s, 0, length * 3);
  expect(events.filter((e) => e.isDownbeat).map((e) => e.position)).toEqual([0, length, length * 2]);
  s.metronome.subdivision = 'offbeat';
  expect(rhythmEvents(s, 0, length * 3).some((e) => e.isDownbeat)).toBe(false);
});

it('moves the cue to the new bar boundary after a live tempo and meter edit', () => {
  const s = defaults(),
    timeline = new Timeline(s, 0);
  timeline.update(changeSignature({ ...s, tempoBpm: 60 }, 3, 4), 0.2);
  expect(
    timeline
      .events(0, 7)
      .filter((e) => e.isDownbeat)
      .map((e) => e.time),
  ).toEqual([0, 3.5, 6.5]);
});
