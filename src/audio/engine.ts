import { type Settings, type Sound } from '../model';
import { Timeline, visualPosition } from '../rhythm';
import { soundBuffers } from './sounds';
import { createOutput, inputGain } from './output';
// A 200ms horizon tolerates short main-thread stalls while audio keeps accurate time.
// Updates still cancel/reschedule future nodes at their original musical boundary.
const SCHEDULE_AHEAD = 0.2;
export type Status = 'stopped' | 'starting' | 'playing' | 'interrupted' | 'error';
type Voice = { node: AudioBufferSourceNode; gain: GainNode; time: number };
export type EngineNotice = { status: Status; message: string };
export class AudioEngine {
  context: AudioContext | null = null;
  timeline: Timeline | null = null;
  status: Status = 'stopped';
  private buffers: Record<Sound, AudioBuffer> | null = null;
  private headroom: GainNode | null = null;
  private master: GainNode | null = null;
  private tracks: { A: GainNode; B: GainNode } | null = null;
  private voices = new Set<Voice>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private cursor = 0;
  private generation = 0;
  private target: Settings | null = null;
  constructor(
    private notify: (notice: EngineNotice) => void = () => {},
    private createContext: () => AudioContext = () => new AudioContext({ latencyHint: 'interactive' }),
  ) {}
  private state(status: Status, message = '') {
    this.status = status;
    this.notify({ status, message });
  }
  private ensureContext() {
    if (!this.context || this.context.state === 'closed') {
      this.context = this.createContext();
      this.buffers = soundBuffers(this.context);
      const output = createOutput(this.context);
      this.master = output.master;
      this.headroom = output.headroom;
      this.tracks = output.tracks;
      this.context.onstatechange = () => {
        if (this.status === 'playing' && this.context?.state !== 'running')
          this.interrupt('Audio was interrupted. Select Start to begin again.');
      };
    }
    return this.context;
  }
  async start(settings: Settings) {
    if (this.status === 'starting' || this.status === 'playing') return;
    const generation = ++this.generation;
    this.state('starting');
    this.target = settings;
    try {
      const context = this.ensureContext();
      await context.resume();
      if (generation !== this.generation) return;
      if (context.state !== 'running') throw new Error('Audio did not start');
      const current = this.target ?? settings;
      this.timeline = new Timeline(current, context.currentTime + 0.045);
      this.cursor = context.currentTime + 0.045;
      this.mix(current);
      this.state('playing');
      this.tick();
      if ((this.status as Status) === 'playing') this.timer = setInterval(() => this.tick(), 25);
    } catch {
      if (generation === this.generation) {
        this.stop();
        this.state('error', "Couldn't start audio. Select Try again.");
      }
    }
  }
  stop() {
    ++this.generation;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const now = this.context?.currentTime ?? 0;
    if (this.master) this.ramp(this.master, 0, now);
    for (const voice of this.voices) {
      try {
        voice.node.stop(voice.time > now ? now : now + 0.006);
      } catch {
        /* Already ended. */
      }
    }
    this.voices.clear();
    this.timeline = null;
    this.state('stopped');
  }
  interrupt(message: string) {
    if (this.status !== 'playing' && this.status !== 'starting') return;
    this.stop();
    this.state('interrupted', message);
  }
  private ramp(node: GainNode, value: number, now: number) {
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(value, now + 0.005);
  }
  private mix(s: Settings) {
    if (!this.master || !this.headroom || !this.tracks || !this.context) return;
    const now = this.context.currentTime;
    this.ramp(this.headroom, inputGain(s.masterVolume), now);
    this.ramp(this.master, s.masterMuted ? 0 : s.masterVolume, now);
    for (const id of ['A', 'B'] as const) {
      const track = s.polyrhythm[id === 'A' ? 'trackA' : 'trackB'];
      this.ramp(this.tracks[id], s.mode === 'metronome' ? 1 : track.muted ? 0 : track.volume, now);
    }
  }
  update(s: Settings) {
    this.target = s;
    if (this.status !== 'playing' || !this.timeline || !this.context) return;
    this.mix(s);
    const boundary = this.timeline.update(s, this.context.currentTime);
    for (const voice of this.voices)
      if (voice.time >= boundary - 1e-8) {
        voice.node.stop();
        voice.node.disconnect();
        voice.gain.disconnect();
        this.voices.delete(voice);
      }
    this.cursor = Math.min(this.cursor, boundary);
    this.tick();
  }
  tick() {
    if (!this.timeline || !this.context || this.status !== 'playing') return;
    const now = this.context.currentTime;
    if (this.cursor < now - 0.005 && this.timeline.events(this.cursor, now).length) {
      this.interrupt('Timing was interrupted. Select Start to begin again.');
      return;
    }
    try {
      for (const event of this.timeline.events(Math.max(this.cursor, now), now + SCHEDULE_AHEAD)) {
        if (!event.gain) continue;
        this.voice(event.sound, event.gain, event.time, event.track, event.isDownbeat);
      }
      this.cursor = now + SCHEDULE_AHEAD;
      this.timeline.prune(now);
    } catch {
      this.stop();
      this.state('error', 'Audio was interrupted. Select Start to begin again.');
    }
  }
  private voice(sound: Sound, volume: number, time: number, track: 'A' | 'B', isDownbeat = false) {
    const node = this.context!.createBufferSource(),
      gain = this.context!.createGain();
    node.buffer = this.buffers![sound];
    node.playbackRate.value = isDownbeat ? 1.5 : 1;
    gain.gain.value = volume;
    node.connect(gain);
    gain.connect(this.tracks![track]);
    const voice = { node, gain, time };
    this.voices.add(voice);
    node.onended = () => {
      node.disconnect();
      gain.disconnect();
      this.voices.delete(voice);
    };
    node.start(time);
  }
  async preview(sound: Sound, settings: Settings, track: 'A' | 'B' = 'A') {
    if (
      this.status === 'playing' ||
      this.status === 'starting' ||
      settings.masterMuted ||
      settings.masterVolume === 0
    )
      return;
    if (settings.mode === 'polyrhythm') {
      const selected = settings.polyrhythm[track === 'A' ? 'trackA' : 'trackB'];
      if (selected.muted || selected.volume === 0) return;
    }
    const generation = ++this.generation;
    try {
      const context = this.ensureContext();
      await context.resume();
      if (generation !== this.generation) return;
      this.mix(settings);
      this.voice(sound, 1, context.currentTime + 0.01, track);
    } catch {
      this.state('error', "Couldn't start audio. Select Try again.");
    }
  }
  snapshot() {
    let time = this.context?.currentTime ?? 0;
    if (this.context?.getOutputTimestamp) {
      const output = this.context.getOutputTimestamp();
      const contextTime = output.contextTime ?? 0;
      const performanceTime = output.performanceTime ?? 0;
      const now = performance.now();
      // Some WebKit backends return a future performanceTime with the wrong
      // clock origin. Only use a plausible timestamp; currentTime is the fallback.
      if (
        Number.isFinite(contextTime) &&
        Number.isFinite(performanceTime) &&
        contextTime > 0 &&
        contextTime <= time &&
        performanceTime > 0 &&
        performanceTime <= now
      )
        time = Math.min(time, contextTime + (now - performanceTime) / 1000);
    }
    return {
      ...visualPosition(this.timeline, time),
      active: this.timeline?.at(time).settings ?? this.target,
      status: this.status,
    };
  }
  async dispose() {
    this.stop();
    if (this.context) {
      this.context.onstatechange = null;
      await this.context.close();
    }
  }
}
