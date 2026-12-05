/** Linear for ordinary transients, smoothly bounded for coincident voices. */
export function protectPeak(sample: number): number {
  const magnitude = Math.abs(sample);
  return magnitude <= 0.8
    ? sample
    : Math.sign(sample) * Math.min(0.95, 0.8 + 0.15 * Math.tanh((magnitude - 0.8) / 0.15));
}
export function protectionCurve(): Float32Array<ArrayBuffer> {
  // WaveShaper's domain is [-1, 1]. The input attenuation and curve expansion
  // cancel in the linear region and cover sums up to eight full-scale voices.
  return Float32Array.from({ length: 65537 }, (_, i) => protectPeak(((i / 65536) * 2 - 1) * 8));
}
// Gain before the protection curve, including its 1/8 input scaling.
export function inputGain(volume: number): number {
  return (2 + 1.5 * Math.max(0, (volume - 0.6) / 0.4)) / 8;
}
export function createOutput(context: BaseAudioContext) {
  const master = context.createGain();
  const tracks = { A: context.createGain(), B: context.createGain() };
  const headroom = context.createGain();
  const protection = context.createWaveShaper();
  headroom.gain.value = inputGain(0);
  protection.curve = protectionCurve();
  protection.oversample = 'none';
  tracks.A.connect(headroom);
  tracks.B.connect(headroom);
  headroom.connect(protection);
  protection.connect(master);
  master.connect(context.destination);
  return { master, tracks, headroom };
}
