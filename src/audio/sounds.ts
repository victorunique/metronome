import { SOUNDS, type Sound } from '../model';
export function synthesise(sound: Sound, sampleRate: number): Float32Array {
  const duration = sound === 'cowbell' ? 0.07 : 0.035;
  const data = new Float32Array(Math.ceil(sampleRate * duration));
  let noise = 918273,
    previous = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate,
      attack = Math.min(1, t / 0.001);
    let value = 0;
    if (sound === 'click') value = Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t * 180);
    if (sound === 'woodblock')
      value =
        ((Math.sin(2 * Math.PI * 850 * t) + 0.4 * Math.sin(2 * Math.PI * 1370 * t)) / 1.4) *
        Math.exp(-t * 100);
    if (sound === 'cowbell')
      value = ((Math.sin(2 * Math.PI * 560 * t) + Math.sin(2 * Math.PI * 845 * t)) / 2) * Math.exp(-t * 65);
    if (sound === 'hihat') {
      noise = (1664525 * noise + 1013904223) >>> 0;
      const random = (noise / 0x100000000) * 2 - 1;
      value = (random - previous) * 0.5 * Math.exp(-t * 150);
      previous = random;
    }
    data[i] = value * attack * Math.min(1, (data.length - 1 - i) / (sampleRate * 0.003));
  }
  return data;
}
export function soundBuffers(context: BaseAudioContext): Record<Sound, AudioBuffer> {
  return Object.fromEntries(
    SOUNDS.map((sound) => {
      const data = synthesise(sound, context.sampleRate),
        buffer = context.createBuffer(1, data.length, context.sampleRate);
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      return [sound, buffer];
    }),
  ) as Record<Sound, AudioBuffer>;
}
