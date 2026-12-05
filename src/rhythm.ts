import { cycleLength, structure, PATTERNS, type Level, type Settings, type Sound } from './model';
export const LEVEL_GAIN: Record<Level, number> = { accent: 1, normal: 0.65, soft: 0.35, mute: 0 };
export type RhythmEvent = {
  position: number;
  track: 'A' | 'B';
  beat: number;
  sub: number;
  isDownbeat: boolean;
  gain: number;
  sound: Sound;
};
export type TimedEvent = RhythmEvent & { time: number };
const EPS = 1e-8;
export function rhythmEvents(s: Settings, from: number, to: number, origin = 0): RhythmEvent[] {
  const length = cycleLength(s),
    result: RhythmEvent[] = [];
  const push = (e: RhythmEvent) => {
    if (e.position >= from - EPS && e.position < to - EPS) result.push(e);
  };
  for (let c = Math.max(0, Math.floor((from - origin) / length)); origin + c * length < to - EPS; c++) {
    const base = origin + c * length;
    if (s.mode === 'metronome') {
      for (let beat = 0; beat < length; beat++)
        PATTERNS[s.metronome.subdivision].forEach(
          (step, sub) =>
            step.audible &&
            push({
              position: base + beat + step.offset,
              track: 'A',
              beat,
              sub,
              isDownbeat: beat === 0 && step.offset === 0,
              gain: LEVEL_GAIN[s.metronome.levels[beat]] * (step.offset === 0 ? 1 : 0.45),
              sound: s.metronome.sound,
            }),
        );
    } else {
      for (const id of ['A', 'B'] as const) {
        const count = id === 'A' ? s.polyrhythm.a : s.polyrhythm.b;
        const track = s.polyrhythm[id === 'A' ? 'trackA' : 'trackB'];
        for (let beat = 0; beat < count; beat++)
          push({
            position: base + (beat * length) / count,
            track: id,
            beat,
            sub: 0,
            isDownbeat: beat === 0,
            gain: LEVEL_GAIN[track.levels[beat]],
            sound: track.sound,
          });
      }
    }
  }
  return result.sort((a, b) => a.position - b.position || a.track.localeCompare(b.track));
}
export type Segment = { time: number; position: number; origin: number; settings: Settings };
export class Timeline {
  segments: Segment[];
  constructor(settings: Settings, start: number) {
    this.segments = [{ settings, time: start, position: 0, origin: 0 }];
  }
  at(time: number): Segment {
    return this.segments.findLast((s) => s.time <= time + EPS) ?? this.segments[0];
  }
  position(time: number) {
    const s = this.at(time);
    return s.position + ((time - s.time) * s.settings.tempoBpm) / 60;
  }
  update(target: Settings, now: number): number {
    const boundary = Math.max(now + 0.02, this.segments[0].time);
    const active = this.at(boundary),
      position = this.position(boundary);
    const old = active.settings;
    // Preserve the sounding rhythm until its musical boundary; sound choices change earlier.
    let settings: Settings = {
      ...target,
      tempoBpm: old.tempoBpm,
      metronome: { ...old.metronome, sound: target.metronome.sound },
      polyrhythm: {
        ...old.polyrhythm,
        trackA: { ...target.polyrhythm.trackA, levels: old.polyrhythm.trackA.levels },
        trackB: { ...target.polyrhythm.trackB, levels: old.polyrhythm.trackB.levels },
      },
    };
    const changes: { position: number; kind: 'tempo' | 'structure' }[] = [];
    if (old.tempoBpm !== target.tempoBpm)
      changes.push({ position: Math.ceil(position - EPS), kind: 'tempo' });
    if (structure(old) !== structure(target)) {
      const length = cycleLength(old);
      changes.push({
        position: active.origin + Math.ceil((position - active.origin - EPS) / length) * length,
        kind: 'structure',
      });
    }
    changes.sort((a, b) => a.position - b.position);
    this.segments = this.segments.filter((s) => s.time < boundary - EPS);
    let segment: Segment = { time: boundary, position, origin: active.origin, settings };
    this.segments.push(segment);
    for (const change of changes) {
      const time = segment.time + ((change.position - segment.position) * 60) / settings.tempoBpm;
      settings =
        change.kind === 'tempo'
          ? { ...settings, tempoBpm: target.tempoBpm }
          : { ...target, tempoBpm: settings.tempoBpm };
      segment = {
        time,
        position: change.position,
        origin: change.kind === 'structure' ? change.position : segment.origin,
        settings,
      };
      this.segments.push(segment);
    }
    return boundary;
  }
  events(from: number, to: number): TimedEvent[] {
    const result: TimedEvent[] = [];
    this.segments.forEach((segment, i) => {
      const end = Math.min(to, this.segments[i + 1]?.time ?? Infinity),
        start = Math.max(from, segment.time);
      if (end - start < EPS) return;
      const scale = segment.settings.tempoBpm / 60;
      const beginPos = segment.position + (start - segment.time) * scale;
      const endPos = segment.position + (end - segment.time) * scale;
      result.push(
        ...rhythmEvents(segment.settings, beginPos, endPos, segment.origin).map((e) => ({
          ...e,
          time: segment.time + (e.position - segment.position) / scale,
        })),
      );
    });
    return result;
  }
  prune(now: number) {
    const index = this.segments.findLastIndex((s) => s.time <= now - 2);
    if (index > 0) this.segments.splice(0, index);
  }
}
export function visualPosition(timeline: Timeline | null, time: number) {
  if (!timeline || time < timeline.segments[0].time)
    return { position: -1, a: -1, b: -1, progress: 0, sub: -1, swing: 0 };
  const s = timeline.at(time),
    position = timeline.position(time),
    length = cycleLength(s.settings);
  const local = (((position - s.origin) % length) + length) % length;
  const a = Math.floor(local + EPS),
    b = Math.floor((local / length) * s.settings.polyrhythm.b + EPS);
  const fractions = PATTERNS[s.settings.metronome.subdivision];
  return {
    position,
    a,
    b,
    progress: local / length,
    sub: fractions.findLastIndex((f) => f.offset <= (local % 1) + EPS),
    swing: -Math.cos(position * Math.PI) * 28,
  };
}
