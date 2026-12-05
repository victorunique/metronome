import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/App';
import { FakeAudioContext } from '../fakeAudio';
import { STORAGE_KEY } from '../../src/storage';
import { defaults, SOUNDS } from '../../src/model';
import { soundNames, subdivisions } from '../../src/copy';
const mount = () => {
  render(<App />);
  return userEvent.setup();
};
type User = ReturnType<typeof userEvent.setup>;
const click = (u: User, name: string | RegExp) => u.click(screen.getByRole('button', { name }));
const done = (u: User) => click(u, 'Done');
const rhythms = (u: User) => click(u, 'Choose subdivision');
const sound = (u: User) => click(u, 'Open sound controls');
it('F01–F04 combines tempo, signature, beat editing, playback and mute', async () => {
  const u = mount();
  expect(FakeAudioContext.instances).toHaveLength(0);
  await click(u, 'Increase tempo');
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('121');
  await click(u, 'Decrease tempo');
  await click(u, 'Edit time signature');
  await click(u, '3/4');
  await done(u);
  await click(u, /Beat 2: Normal. Activate to change level./);
  expect(screen.getByRole('button', { name: /Beat 2: Soft/ })).toBeVisible();
  await click(u, 'Start');
  await screen.findByRole('button', { name: 'Stop' });
  expect(FakeAudioContext.instances[0].sources.length).toBeGreaterThan(0);
  await sound(u);
  await click(u, 'Mute sound');
  expect(screen.getByText('Sound is muted.')).toBeVisible();
  await click(u, 'Unmute sound');
  await done(u);
  await click(u, 'Stop');
});
it('F02 validates numeric entry, dial keys and custom time signatures', async () => {
  const u = mount(),
    field = screen.getByLabelText('Tempo in beats per minute');
  await u.clear(field);
  await u.type(field, '301');
  await click(u, 'Start');
  expect(FakeAudioContext.instances).toHaveLength(0);
  await u.click(field);
  await u.keyboard('{Escape}');
  fireEvent.keyDown(screen.getByRole('slider', { name: 'Tempo' }), { key: 'Home' });
  expect(screen.getByRole('button', { name: 'Decrease tempo' })).toBeDisabled();
  await click(u, 'Edit time signature');
  const n = screen.getByLabelText('Beats per bar');
  await u.clear(n);
  await u.type(n, '7{Enter}');
  await u.selectOptions(screen.getByLabelText('Beat unit'), '8');
  expect(screen.getByText('BPM counts quaver beats in this time signature.')).toBeVisible();
});
it('F05 F08 selects all ten patterns and all ten sounds with explicit preview', async () => {
  const u = mount();
  await rhythms(u);
  for (const data of Object.values(subdivisions)) {
    await click(u, data.name);
    expect(screen.getByRole('button', { name: data.name })).toHaveAttribute('aria-pressed', 'true');
  }
  await done(u);
  await sound(u);
  for (const id of SOUNDS) {
    await click(u, soundNames[id]);
    await click(u, 'Preview sound');
  }
  expect(FakeAudioContext.instances[0].sources).toHaveLength(10);
});
it('F09 F10 preserves patterns between modes and edits independent tracks', async () => {
  const u = mount();
  await rhythms(u);
  await click(u, 'Triplets');
  await done(u);
  await click(u, 'Polyrhythm');
  await click(u, 'Edit polyrhythm');
  expect(screen.getByText(/Track A plays 3 pulses while Track B plays 2/)).toBeVisible();
  await click(u, '5:4');
  for (const label of ['Track A pulses', 'Track B pulses']) {
    const field = screen.getByLabelText(label);
    await u.clear(field);
    await u.type(field, '1{Enter}');
  }
  expect(screen.getByText(/Both tracks play together/)).toBeVisible();
  await done(u);
  await click(u, /Track A, pulse 1: Accent. Activate to change level./);
  await click(u, /Track B, pulse 1: Accent. Activate to change level./);
  await sound(u);
  await click(u, 'Snare');
  fireEvent.change(screen.getByLabelText('Track A volume'), { target: { value: '30' } });
  await click(u, 'Track B');
  await click(u, 'Low tom');
  fireEvent.change(screen.getByLabelText('Track B volume'), { target: { value: '40' } });
  await done(u);
  await click(u, 'Mute Track A');
  await click(u, 'Mute Track B');
  expect(screen.getByText('Both tracks are muted.')).toBeVisible();
  await click(u, 'Unmute Track B');
  await click(u, 'Unmute Track A');
  await click(u, 'Metronome');
  await rhythms(u);
  expect(screen.getByRole('button', { name: 'Triplets' })).toHaveAttribute('aria-pressed', 'true');
});
it('F02 defers structure and tempo changes and can restart immediately', async () => {
  const u = mount();
  await click(u, 'Start');
  const ctx = FakeAudioContext.instances[0];
  ctx.currentTime = 0.08;
  await rhythms(u);
  await click(u, 'Triplets');
  await done(u);
  await screen.findByText('Applies next bar');
  await click(u, 'Restart now');
  await screen.findByRole('button', { name: 'Stop' });
  ctx.currentTime = 0.15;
  await click(u, 'Increase tempo');
  await screen.findByText('Applies next beat');
});
it('F06 F07 F12 F15 settings, reduced motion, reset and help remain reachable', async () => {
  const u = mount();
  await click(u, 'Settings');
  await click(u, 'Pendulum');
  await u.selectOptions(screen.getByLabelText('Theme'), 'dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  await u.selectOptions(screen.getByLabelText('Reduced motion'), 'on');
  await click(u, 'Reset settings');
  await click(u, 'Cancel');
  await click(u, 'Reset settings');
  await click(u, 'Reset settings');
  expect(screen.getByText('Default settings restored.')).toBeVisible();
  await click(u, 'Dismiss notification');
  await click(u, 'Settings');
  await click(u, 'Help & shortcuts');
  await u.click(screen.getByText('How does 3:2 work?'));
  expect(screen.getByText(/Track A plays three evenly/)).toBeVisible();
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('F12 global shortcuts avoid fields and can be disabled', async () => {
  const u = mount();
  fireEvent.keyDown(document.body, { key: 'ArrowUp', shiftKey: true });
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('125');
  fireEvent.keyDown(document.body, { key: 'ArrowDown' });
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('124');
  fireEvent.keyDown(document.body, { key: 'm' });
  expect(screen.getByText('Sound is muted.')).toBeVisible();
  fireEvent.keyDown(screen.getByLabelText('Tempo in beats per minute'), { key: 'ArrowUp' });
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('124');
  fireEvent.keyDown(document.body, { code: 'Space' });
  await screen.findByRole('button', { name: 'Stop' });
  fireEvent.keyDown(document.body, { code: 'Space' });
  await click(u, 'Settings');
  await u.click(screen.getByRole('switch', { name: 'Keyboard shortcuts' }));
  await done(u);
  fireEvent.keyDown(document.body, { key: 'ArrowUp' });
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('124');
});
it('F11 restores and saves preferences without autoplay', async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaults(), tempoBpm: 155, visualMode: 'pendulum' }));
  const u = mount();
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('155');
  expect(FakeAudioContext.instances).toHaveLength(0);
  await click(u, 'Increase tempo');
  await waitFor(() => expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tempoBpm).toBe(156));
});
it('F11 degrades gracefully for corrupt settings and write failure', async () => {
  localStorage.setItem(STORAGE_KEY, '{broken');
  const u = mount();
  expect(screen.getByText(/Saved settings couldn't/)).toBeVisible();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('quota');
  });
  await click(u, 'Increase tempo');
  await screen.findByText("Your settings couldn't be saved on this device.");
});
it('F01 page lifecycle stops and never auto-resumes', async () => {
  const u = mount();
  await click(u, 'Start');
  await screen.findByRole('button', { name: 'Stop' });
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.getByText(/Playback stopped while/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Start' })).toBeVisible();
  fireEvent(window, new Event('pagehide'));
});
it('F01 unsupported audio retains controls and explains why playback is disabled', () => {
  vi.stubGlobal('AudioContext', undefined);
  mount();
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
  expect(screen.getByText(/Audio playback is not supported/)).toBeVisible();
});
it('F14 wake lock follows playback', async () => {
  const release = vi.fn(async () => {}),
    request = vi.fn(async () => ({ release, addEventListener: vi.fn() }));
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
  const u = mount();
  await click(u, 'Settings');
  expect(screen.getByRole('switch', { name: 'Keep screen awake' })).toBeChecked();
  await done(u);
  await click(u, 'Start');
  await waitFor(() => expect(request).toHaveBeenCalled());
  await click(u, 'Stop');
  await waitFor(() => expect(release).toHaveBeenCalled());
  delete (navigator as any).wakeLock;
});
it('V1.1 tap sets tempo after four presses, expires and resets after manual input', () => {
  vi.useFakeTimers();
  mount();
  const tap = screen.getByRole('button', { name: 'Tap tempo' });
  for (let i = 0; i < 4; i++) {
    fireEvent.click(tap, { detail: 0 });
    if (i < 3) act(() => vi.advanceTimersByTime(600));
  }
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('100');
  expect(FakeAudioContext.instances).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Increase tempo' }), { detail: 0 });
  expect(screen.getByText('Tap four times')).toBeVisible();
  fireEvent.click(tap, { detail: 0 });
  act(() => vi.advanceTimersByTime(4001));
  expect(screen.getByText('Tap four times')).toBeVisible();
});
it('V1.1 muted selected track disables preview and the panel can stop playback', async () => {
  const u = mount();
  await click(u, 'Polyrhythm');
  await click(u, 'Mute Track A');
  await sound(u);
  expect(screen.getByRole('button', { name: 'Preview sound' })).toBeDisabled();
  await done(u);
  await click(u, 'Start');
  await sound(u);
  await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop' }));
  expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Stop' })).toBeNull();
});

it('retries a rejected or released wake lock during the same playback session', async () => {
  let systemRelease = () => {};
  const request = vi
    .fn(async () => ({
      release: vi.fn(),
      addEventListener: (_type: string, handler: () => void) => {
        systemRelease = handler;
      },
    }))
    .mockRejectedValueOnce(Error());
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
  try {
    const u = mount();
    await click(u, 'Start');
    await u.click(await screen.findByRole('button', { name: 'Retry screen wake lock' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry screen wake lock' })).toBeNull());
    act(() => systemRelease());
    await u.click(await screen.findByRole('button', { name: 'Retry screen wake lock' }));
    expect(request).toHaveBeenCalledTimes(3);
    await click(u, 'Stop');
  } finally {
    delete (navigator as any).wakeLock;
  }
});
