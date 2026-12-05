import type { Sound, Subdivision } from './model';
export const soundNames: Record<Sound, string> = {
  click: 'Click',
  woodblock: 'Woodblock',
  cowbell: 'Cowbell',
  hihat: 'Hi-hat',
  rimshot: 'Rimshot',
  claves: 'Claves',
  snare: 'Snare',
  'low-tom': 'Low tom',
  shaker: 'Shaker',
  beep: 'Beep',
};
export const subdivisions: Record<Subdivision, { name: string; help: string }> = {
  offbeat: { name: 'Offbeat', help: 'Rest on the first half of each beat; play on the second half.' },
  'triplets-rest-1': { name: 'Triplets · rest 1', help: 'Rest on the first third of each beat.' },
  'triplets-rest-2': { name: 'Triplets · rest 2', help: 'Rest on the middle third of each beat.' },
  'triplets-rest-3': { name: 'Triplets · rest 3', help: 'Rest on the final third of each beat.' },
  none: { name: 'None', help: 'One pulse per beat.' },
  'two-per-beat': { name: 'Two per beat', help: 'Two evenly spaced pulses per beat.' },
  triplets: { name: 'Triplets', help: 'Three evenly spaced pulses per beat.' },
  'four-per-beat': { name: 'Four per beat', help: 'Four evenly spaced pulses per beat.' },
  'dotted-long-short': { name: 'Dotted long–short', help: 'A long–short pattern with a 3:1 duration ratio.' },
  'dotted-short-long': { name: 'Dotted short–long', help: 'A short–long pattern with a 1:3 duration ratio.' },
};
export const unitNames: Record<number, string> = { 2: 'Minim', 4: 'Crotchet', 8: 'Quaver', 16: 'Semiquaver' };
export const help = [
  [
    'What does BPM mean?',
    'BPM means beats per minute. In Metronome mode, the beat unit follows the bottom number of the time signature. For example, 4/4 uses crotchets and 6/8 uses quavers. In Polyrhythm mode, BPM always follows Track A.',
  ],
  [
    'What are subdivisions?',
    'Subdivisions add pulses within each beat. Triplets divide a beat into three equal parts. Dotted patterns divide the beat into long and short parts. The first beat of each bar or shared cycle sounds higher. Subdivisions keep their usual sound, even when the first beat is silent.',
  ],
  [
    'How does 3:2 work?',
    'Track A plays three evenly spaced pulses in the same time that Track B plays two. Both tracks start each shared cycle together. At 120 BPM, Track A has a pulse every half-second, and the shared cycle lasts 1.5 seconds.',
  ],
  [
    'How does the pendulum work?',
    'The pendulum reaches one side on each beat. A full swing from one side to the other and back takes two beats. In Polyrhythm mode, it follows Track A.',
  ],
  [
    'Can I use it in the background?',
    'Keep the page visible during practice. Playback stops when you leave the page. If available, Keep screen awake can help prevent the screen from dimming while you practise.',
  ],
  [
    'Can I use it offline?',
    'Once this page has fully loaded, its practice controls do not need an internet connection. Opening or reloading the app offline is not guaranteed.',
  ],
  [
    'Why can’t I hear anything?',
    'Check the app volume, your device volume and your audio output. Muted beats and muted tracks continue to keep time.',
  ],
  [
    'Is everything free?',
    'Yes. All features in Metronome are free to use. No account or subscription is required.',
  ],
];
export const titleCase = (s: string) => s[0].toUpperCase() + s.slice(1);
