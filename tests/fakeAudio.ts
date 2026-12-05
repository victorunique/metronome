import { vi } from 'vitest';
export class FakeParam {
  value = 1;
  cancelScheduledValues = vi.fn();
  setValueAtTime = vi.fn((value: number) => {
    this.value = value;
  });
  linearRampToValueAtTime = vi.fn((value: number) => {
    this.value = value;
  });
}
export class FakeNode {
  gain = new FakeParam();
  connect = vi.fn();
  disconnect = vi.fn();
  playbackRate = new FakeParam();
  buffer: unknown = null;
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
}
export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state = 'running';
  currentTime = 0;
  sampleRate = 48000;
  destination = new FakeNode();
  sources: FakeNode[] = [];
  gains: FakeNode[] = [];
  onstatechange: (() => void) | null = null;
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  close = vi.fn(async () => {
    this.state = 'closed';
  });
  getOutputTimestamp = vi.fn(() => ({ contextTime: 0, performanceTime: 0 }));
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  createBuffer = vi.fn((_channels: number, length: number) => ({ copyToChannel: vi.fn(), length }));
  createGain = vi.fn(() => {
    const n = new FakeNode();
    this.gains.push(n);
    return n;
  });
  createWaveShaper = vi.fn(() => Object.assign(new FakeNode(), { curve: null, oversample: 'none' }));
  createBufferSource = vi.fn(() => {
    const n = new FakeNode();
    this.sources.push(n);
    return n;
  });
}
