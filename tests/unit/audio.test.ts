import { describe, it, expect, vi } from 'vitest';
import { AudioEngine } from '../../src/audio/engine';
import { synthesise } from '../../src/audio/sounds';
import { defaults, SOUNDS } from '../../src/model';
import { FakeAudioContext } from '../fakeAudio';
import { Timeline } from '../../src/rhythm';
const make = () => {
  const ctx = new FakeAudioContext(),
    notify = vi.fn();
  return { ctx, notify, engine: new AudioEngine(notify, () => ctx as unknown as AudioContext) };
};
describe('F05 local sound generation', () => {
  it('keeps the densest two-track mix below clipping at maximum volume', () => {
    for (const sound of SOUNDS) {
      const s = defaults();
      s.mode = 'polyrhythm';
      s.tempoBpm = 300;
      s.polyrhythm.a = 1;
      s.polyrhythm.b = 12;
      s.polyrhythm.trackA.levels = ['accent'];
      s.polyrhythm.trackB.levels = Array(12).fill('accent');
      s.polyrhythm.trackA.sound = sound;
      s.polyrhythm.trackB.sound = sound;
      const mixed = new Float32Array(48000),
        samples = synthesise(sound, 48000);
      for (const event of new Timeline(s, 0).events(0, 1)) {
        const offset = Math.round(event.time * 48000);
        for (let i = 0; i < samples.length && offset + i < mixed.length; i++)
          mixed[offset + i] += samples[i] * event.gain * 0.24;
      }
      expect(mixed.every((v) => Number.isFinite(v) && Math.abs(v) < 1)).toBe(true);
      expect(mixed.some((v) => Math.abs(v) > 0.05)).toBe(true);
    }
  });
  it.each(SOUNDS)('%s has bounded, finite, distinct samples and quiet edges', (sound) => {
    const a = synthesise(sound, 48000),
      b = synthesise(sound, 44100);
    expect(a.length).toBeGreaterThan(b.length);
    expect(a.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(true);
    expect(Math.abs(a[0])).toBe(0);
    expect(Math.abs(a.at(-1)!)).toBe(0);
    expect(a.some((v) => Math.abs(v) > 0.1)).toBe(true);
  });
  it('does not alias all sound options to the same waveform', () => {
    expect(new Set(SOUNDS.map((s) => JSON.stringify([...synthesise(s, 48000)].slice(0, 200)))).size).toBe(4);
  });
});
describe('F01 F02 F05 F10 audio lifecycle', () => {
  it('cleans up 100 complete playback sessions without multiplying timers', async () => {
    vi.useFakeTimers();
    const { engine, ctx } = make();
    for (let i = 0; i < 100; i++) {
      await engine.start(defaults());
      engine.stop();
    }
    expect(ctx.sources).toHaveLength(100);
    expect(vi.getTimerCount()).toBe(0);
    expect(ctx.sources.every((n) => n.stop.mock.calls.length === 1)).toBe(true);
    await engine.dispose();
  });
  it('starts once, schedules ahead and stops queued nodes', async () => {
    vi.useFakeTimers();
    const { engine, ctx } = make();
    await engine.start(defaults());
    await engine.start(defaults());
    expect(ctx.sources).toHaveLength(1);
    expect(ctx.sources[0].start).toHaveBeenCalledWith(0.045);
    ctx.currentTime = 0.47;
    engine.tick();
    expect(ctx.sources).toHaveLength(2);
    engine.stop();
    expect(ctx.sources.every((n) => n.stop.mock.calls.length > 0)).toBe(true);
    expect(engine.timeline).toBeNull();
    await vi.advanceTimersByTimeAsync(100);
    expect(ctx.sources).toHaveLength(2);
    await engine.dispose();
    expect(ctx.close).toHaveBeenCalled();
  });
  it('never resurrects a cancelled asynchronous start', async () => {
    const { engine, ctx } = make();
    let resolve!: () => void;
    ctx.resume.mockImplementation(
      () =>
        new Promise<void>((r) => {
          resolve = r;
        }),
    );
    const starting = engine.start(defaults());
    engine.stop();
    resolve();
    await starting;
    expect(engine.status).toBe('stopped');
    expect(ctx.sources).toHaveLength(0);
  });
  it('handles failure to resume and retry without duplicate clocks', async () => {
    const { engine, ctx } = make();
    ctx.resume.mockRejectedValueOnce(Error());
    await engine.start(defaults());
    expect(engine.status).toBe('error');
    await engine.start(defaults());
    expect(engine.status).toBe('playing');
    await engine.dispose();
  });
  it('rejects a resume that leaves the context suspended', async () => {
    const { engine, ctx } = make();
    ctx.resume.mockImplementation(async () => {
      ctx.state = 'suspended';
    });
    await engine.start(defaults());
    expect(engine.status).toBe('error');
    await engine.dispose();
  });
  it('interrupts when timing is missed instead of catch-up bursts', async () => {
    const { engine, ctx } = make();
    await engine.start(defaults());
    ctx.currentTime = 2;
    engine.tick();
    expect(engine.status).toBe('interrupted');
    expect(ctx.sources).toHaveLength(1);
    await engine.dispose();
  });
  it('handles operating system audio interruption', async () => {
    const { engine, ctx } = make();
    engine.interrupt('ignored');
    expect(engine.status).toBe('stopped');
    await engine.start(defaults());
    ctx.state = 'suspended';
    ctx.onstatechange?.();
    expect(engine.status).toBe('interrupted');
    await engine.dispose();
  });
  it('applies volume and track mute while retaining the timeline', async () => {
    const { engine, ctx } = make();
    const s = defaults();
    s.mode = 'polyrhythm';
    await engine.start(s);
    const timeline = engine.timeline;
    s.polyrhythm.trackB.muted = true;
    s.masterMuted = true;
    engine.update(s);
    expect(engine.timeline).toBe(timeline);
    expect(ctx.gains[0].gain.value).toBe(0);
    expect(ctx.gains[2].gain.value).toBe(0);
    await engine.dispose();
  });
  it('cancels and replaces already scheduled future sounds on update', async () => {
    const { engine, ctx } = make();
    const s = defaults();
    s.tempoBpm = 300;
    s.metronome.subdivision = 'four-per-beat';
    await engine.start(s);
    const previous = [...ctx.sources];
    engine.update({ ...s, metronome: { ...s.metronome, sound: 'cowbell' } });
    expect(previous.some((n) => n.stop.mock.calls.length)).toBe(true);
    ctx.sources[0].onended?.();
    await engine.dispose();
  });
  it('skips muted events but keeps playback running', async () => {
    const { engine, ctx } = make();
    const s = defaults();
    s.metronome.levels.fill('mute');
    await engine.start(s);
    expect(ctx.sources).toHaveLength(0);
    expect(engine.status).toBe('playing');
    await engine.dispose();
  });
  it('previews only when stopped and audible', async () => {
    const { engine, ctx } = make(),
      s = defaults();
    await engine.preview('click', { ...s, masterMuted: true });
    await engine.preview('click', { ...s, masterVolume: 0 });
    expect(ctx.sources).toHaveLength(0);
    await engine.preview('cowbell', s);
    expect(ctx.sources).toHaveLength(1);
    await engine.start(s);
    const count = ctx.sources.length;
    await engine.preview('click', s);
    expect(ctx.sources).toHaveLength(count);
    await engine.dispose();
  });
  it('handles preview failure and cancellation', async () => {
    const { engine, ctx } = make();
    ctx.resume.mockRejectedValueOnce(Error());
    await engine.preview('click', defaults());
    expect(engine.status).toBe('error');
    let done!: () => void;
    ctx.resume.mockImplementation(
      () =>
        new Promise<void>((r) => {
          done = r;
        }),
    );
    const p = engine.preview('click', defaults());
    engine.stop();
    done();
    await p;
    expect(ctx.sources).toHaveLength(0);
    await engine.dispose();
  });
  it('uses output timestamps for the visual cursor', async () => {
    const { engine, ctx } = make();
    await engine.start(defaults());
    ctx.currentTime = 0.6;
    ctx.getOutputTimestamp.mockReturnValue({ contextTime: 0.5, performanceTime: performance.now() });
    expect(engine.snapshot().a).toBe(0);
    await engine.dispose();
  });
  it('keeps visuals moving when an output timestamp has an invalid clock origin or value', async () => {
    const { engine, ctx } = make();
    await engine.start(defaults());
    ctx.currentTime = 0.6;
    const now = performance.now();
    for (const timestamp of [
      { contextTime: 0.5, performanceTime: now + 5300 },
      { contextTime: 0.5, performanceTime: Number.NaN },
      { contextTime: Number.NaN, performanceTime: now },
      { contextTime: 2, performanceTime: now },
      { contextTime: -1, performanceTime: now },
      { contextTime: 0.5, performanceTime: -1 },
      { contextTime: 0, performanceTime: 0 },
    ]) {
      ctx.getOutputTimestamp.mockReturnValue(timestamp);
      expect(engine.snapshot().a).toBe(1);
      expect(engine.snapshot().position).toBeGreaterThan(1);
    }
    await engine.dispose();
  });
  it('cleans up when scheduling fails and survives stopped-node exceptions', async () => {
    const { engine, ctx } = make();
    ctx.createBufferSource.mockImplementationOnce(() => {
      throw Error();
    });
    await engine.start(defaults());
    expect(engine.status).toBe('error');
    await engine.start(defaults());
    ctx.sources.forEach((n) =>
      n.stop.mockImplementation(() => {
        throw Error();
      }),
    );
    engine.stop();
    await engine.dispose();
  });
});
