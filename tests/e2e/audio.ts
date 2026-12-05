import type { Page } from '@playwright/test';
export async function instrumentAudio(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__audio = [];
    w.__edges = [];
    w.__contexts = [];
    w.__ticks = [];
    const interval = window.setInterval;
    window.setInterval = ((handler: TimerHandler, delay?: number, ...args: any[]) => {
      if (delay !== 25 || typeof handler !== 'function') return interval(handler, delay, ...args);
      return interval(() => {
        w.__ticks.push({ wall: performance.now(), audio: w.__contexts[0]?.currentTime });
        if (w.__ticks.length > 40) w.__ticks.shift();
        handler(...args);
      }, delay);
    }) as typeof window.setInterval;
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: any[]) {
      if (this.context instanceof AudioContext && args[0] instanceof AudioNode)
        w.__edges.push([this, args[0]]);
      return (connect as any).apply(this, args);
    } as any;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args: Parameters<AudioBufferSourceNode['start']>) {
      if (this.context instanceof AudioContext && w.__audio.length < 1000)
        w.__audio.push({ node: this, time: args[0] ?? 0 });
      return start.apply(this, args);
    };
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function () {
      if (!w.__contexts.includes(this)) w.__contexts.push(this);
      return resume.call(this);
    };
  });
}
/** Clone the actual browser-created graph, including gain and protection curves.
 * We snapshot stable volume values during playback; the 5ms start ramp is omitted.
 */
export async function renderActualGraph(
  page: Page,
  limit = 1000,
  baseline: 'current' | 'v1.1' | 'fixed-2x' = 'current',
) {
  return page.evaluate(
    async ({ limit, baseline }) => {
      const w = window as any,
        records = w.__audio.slice(0, limit) as { node: AudioBufferSourceNode; time: number }[];
      const context = records[0].node.context,
        rate = context.sampleRate;
      const offline = new OfflineAudioContext(1, rate * 2, rate);
      const nodes = new Map<AudioNode, AudioNode>();
      nodes.set(context.destination, offline.destination);
      const edges = w.__edges as [AudioNode, AudioNode][];
      for (const [from, to] of edges)
        for (const node of [from, to]) {
          if (nodes.has(node)) continue;
          if (node instanceof GainNode) {
            const n = offline.createGain();
            // V1.1 used 1/8 before the same protection curve and unity playback rate.
            const feedsProtection = edges.some(([from, to]) => from === node && to instanceof WaveShaperNode);
            n.gain.value =
              feedsProtection && baseline !== 'current' ? (baseline === 'v1.1' ? 1 : 2) / 8 : node.gain.value;
            nodes.set(node, n);
          } else if (node instanceof WaveShaperNode) {
            const n = offline.createWaveShaper();
            n.curve = node.curve;
            n.oversample = node.oversample;
            nodes.set(node, n);
          } else if (node instanceof AudioBufferSourceNode) {
            const n = offline.createBufferSource();
            n.buffer = node.buffer;
            n.playbackRate.value = baseline === 'v1.1' ? 1 : node.playbackRate.value;
            nodes.set(node, n);
          }
        }
      for (const [from, to] of edges) nodes.get(from)!.connect(nodes.get(to)!);
      const origin = records[0].time;
      for (const r of records) (nodes.get(r.node) as AudioBufferSourceNode).start(r.time - origin);
      const rendered = (await offline.startRendering()).getChannelData(0);
      let sum = 0,
        peak = 0;
      for (const v of rendered) {
        sum += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
      return {
        peak,
        // Per-hit energy within the first 50 ms for comparisons of isolated pulses.
        hitEnergy: records.map((r) => {
          const offset = Math.round((r.time - origin) * rate);
          return rendered
            .subarray(offset, offset + Math.round(0.05 * rate))
            .reduce((sum, v) => sum + v * v, 0);
        }),
        rms: Math.sqrt(sum / rendered.length),
        playbackRates: records.map((r) => r.node.playbackRate.value),
        times: records.map((r) => r.time - origin),
        rate,
        hasProtection: [...nodes.keys()].some((n) => n instanceof WaveShaperNode),
        gains: [...nodes.keys()].filter((n) => n instanceof GainNode).map((n) => (n as GainNode).gain.value),
      };
    },
    { limit, baseline },
  );
}
export async function renderLegacyClick(page: Page, limit = 1000) {
  const rate = await page.evaluate(() => (window as any).__audio[0].node.buffer.sampleRate);
  const { legacySynthesise } = await import('../fixtures/legacy-audio');
  return page.evaluate(
    async ({ samples, limit }) => {
      const w = window as any,
        records = w.__audio.slice(0, limit) as { node: AudioBufferSourceNode; time: number }[];
      const context = records[0].node.context,
        rate = context.sampleRate;
      const offline = new OfflineAudioContext(1, rate * 2, rate);
      const buffer = offline.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(Float32Array.from(samples), 0);
      const edges = w.__edges as [AudioNode, AudioNode][];
      const master = edges.find((e) => e[1] === context.destination)![0] as GainNode;
      for (const r of records) {
        const voice = edges.find((e) => e[0] === r.node)![1] as GainNode;
        const track = edges.find((e) => e[0] === voice)![1] as GainNode;
        const source = offline.createBufferSource(),
          gain = offline.createGain();
        source.buffer = buffer;
        gain.gain.value = voice.gain.value * track.gain.value * master.gain.value * 0.24;
        source.connect(gain);
        gain.connect(offline.destination);
        source.start(r.time - records[0].time);
      }
      const rendered = (await offline.startRendering()).getChannelData(0);
      return Math.sqrt(rendered.reduce((sum, v) => sum + v * v, 0) / rendered.length);
    },
    { samples: [...legacySynthesise('click', rate)], limit },
  );
}
