import { SOUNDS, type Sound } from '../model';
export const soundInfo: Record<Sound, { family: string; duration: number }> = {
  click: { family: 'Precise', duration: 0.035 },
  woodblock: { family: 'Wood', duration: 0.055 },
  cowbell: { family: 'Metal', duration: 0.07 },
  hihat: { family: 'Metal', duration: 0.035 },
  rimshot: { family: 'Drum', duration: 0.045 },
  claves: { family: 'Wood', duration: 0.04 },
  snare: { family: 'Drum', duration: 0.09 },
  'low-tom': { family: 'Drum', duration: 0.12 },
  shaker: { family: 'Texture', duration: 0.075 },
  beep: { family: 'Electronic', duration: 0.055 },
};
export function synthesise(sound: Sound, sampleRate: number): Float32Array {
  const duration = soundInfo[sound].duration;
  const data = new Float32Array(Math.ceil(sampleRate * duration));
  let noise = 918273,
    previous = 0,
    low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate,
      attack = Math.min(1, t / 0.001);
    noise = (1664525 * noise + 1013904223) >>> 0;
    const random = (noise / 0x100000000) * 2 - 1;
    low += (random - low) * 0.15;
    const high = (random - previous) * 0.5;
    previous = random;
    const sine = (frequency: number) => Math.sin(2 * Math.PI * frequency * t);
    let value: number;
    switch (sound) {
      case 'click':
        value = sine(1800) * Math.exp(-t * 180);
        break;
      case 'woodblock':
        value = ((sine(850) + 0.4 * sine(1370)) / 1.4) * Math.exp(-t * 100);
        break;
      case 'cowbell':
        value = ((sine(560) + sine(845)) / 2) * Math.exp(-t * 65);
        break;
      case 'hihat':
        value = high * Math.exp(-t * 150);
        break;
      case 'rimshot':
        value = (0.55 * sine(1750) + 0.25 * sine(920) + 0.2 * high) * Math.exp(-t * 120);
        break;
      case 'claves':
        value = ((sine(2450) + 0.25 * sine(3870)) / 1.25) * Math.exp(-t * 140);
        break;
      case 'snare':
        value = (0.65 * random + 0.35 * sine(210)) * Math.exp(-t * 55);
        break;
      case 'low-tom': {
        const phase = 2 * Math.PI * (145 * t + (90 * (1 - Math.exp(-35 * t))) / 35);
        value =
          ((Math.sin(phase) + 0.5 * Math.sin(phase * 3) + 0.25 * Math.sin(phase * 5)) / 1.75) *
          Math.exp(-t * 40);
        break;
      }
      case 'shaker':
        value = (random - low) * Math.sin(Math.PI * Math.min(1, t / duration)) * Math.exp(-t * 25);
        break;
      case 'beep':
        value = sine(980) * Math.exp(-t * 65);
        break;
    }
    data[i] = value * attack * Math.min(1, (data.length - 1 - i) / (sampleRate * 0.003));
  }
  // Calibrate energy over the first 50 ms (including silence after short clicks),
  // while keeping single-voice accents in the linear region of the output stage.
  let peak = 0,
    energy = 0;
  const window = Math.round(sampleRate * 0.05);
  for (let i = 0; i < data.length; i++) {
    peak = Math.max(peak, Math.abs(data[i]));
    if (i < window) energy += data[i] ** 2;
  }
  const gain = Math.min(0.8 / peak, 0.15 / Math.sqrt(energy / window));
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  return data;
}
export function soundBuffers(context: BaseAudioContext): Record<Sound, AudioBuffer> {
  return Object.fromEntries(
    SOUNDS.map((sound) => {
      const data = synthesise(sound, context.sampleRate);
      const buffer = context.createBuffer(1, data.length, context.sampleRate);
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      return [sound, buffer];
    }),
  ) as Record<Sound, AudioBuffer>;
}
