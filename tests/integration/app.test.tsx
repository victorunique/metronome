import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/App';
import { FakeAudioContext } from '../fakeAudio';
import { STORAGE_KEY } from '../../src/storage';
import { defaults } from '../../src/model';
const mount = () => {
  render(<App />);
  return userEvent.setup();
};
it('F01 F02 F03 F04 combines controls, audio start, mute and stop', async () => {
  const user = mount();
  expect(FakeAudioContext.instances).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Increase tempo' }));
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('121');
  await user.click(screen.getByRole('button', { name: 'Decrease tempo' }));
  await user.click(screen.getByRole('button', { name: '3/4' }));
  await user.click(screen.getByRole('button', { name: /Beat 2: Normal/ }));
  expect(screen.getByRole('button', { name: /Beat 2: Soft/ })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByRole('button', { name: 'Stop' });
  expect(FakeAudioContext.instances[0].sources.length).toBeGreaterThan(0);
  await user.click(screen.getByRole('button', { name: 'Mute sound' }));
  expect(screen.getByText('Sound is muted.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Unmute sound' }));
  await user.click(screen.getByRole('button', { name: 'Stop' }));
  expect(screen.getByRole('button', { name: 'Start' })).toBeVisible();
});
it('F02 blocks invalid start and supports slider, custom numerator and denominator', async () => {
  const user = mount(),
    field = screen.getByLabelText('Tempo in beats per minute');
  await user.clear(field);
  await user.type(field, '301');
  await user.click(screen.getByRole('button', { name: 'Start' }));
  expect(FakeAudioContext.instances).toHaveLength(0);
  await user.keyboard('{Escape}');
  fireEvent.change(screen.getByRole('slider', { name: 'Tempo' }), { target: { value: '20' } });
  expect(screen.getByRole('button', { name: 'Decrease tempo' })).toBeDisabled();
  const numerator = screen.getByLabelText('Beats per bar');
  await user.clear(numerator);
  await user.type(numerator, '7{Enter}');
  await user.selectOptions(screen.getByLabelText('Beat unit'), '8');
  expect(screen.getByText('BPM counts quaver beats in this time signature.')).toBeVisible();
});
it('F05 F08 selects every subdivision, all sounds and previews', async () => {
  const user = mount();
  for (const name of [
    'Two per beat',
    'Triplets',
    'Four per beat',
    'Dotted long–short',
    'Dotted short–long',
    'None',
  ]) {
    await user.click(screen.getByRole('button', { name }));
    expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
  for (const value of ['woodblock', 'cowbell', 'hihat', 'click']) {
    await user.selectOptions(screen.getByLabelText('Sound'), value);
    await user.click(screen.getByRole('button', { name: 'Preview sound' }));
  }
  expect(FakeAudioContext.instances[0].sources).toHaveLength(4);
});
it('F09 F10 integrates ratio changes, independent tracks and remembered ordinary settings', async () => {
  const user = mount();
  await user.click(screen.getByRole('button', { name: 'Triplets' }));
  await user.click(screen.getByRole('button', { name: /Polyrhythm/ }));
  expect(screen.getByText(/Track A plays 3 pulses while Track B plays 2/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: '5:4' }));
  const a = screen.getByLabelText('Track A pulses');
  await user.clear(a);
  await user.type(a, '1{Enter}');
  const b = screen.getByLabelText('Track B pulses');
  await user.clear(b);
  await user.type(b, '1{Enter}');
  expect(screen.getByText(/Both tracks play together/)).toBeVisible();
  await user.click(screen.getByRole('button', { name: /Track A, pulse 1: Accent/ }));
  await user.click(screen.getByRole('button', { name: /Track B, pulse 1: Accent/ }));
  await user.selectOptions(screen.getByLabelText('Track A sound'), 'cowbell');
  await user.selectOptions(screen.getByLabelText('Track B sound'), 'hihat');
  fireEvent.change(screen.getByLabelText('Track A volume'), { target: { value: '30' } });
  fireEvent.change(screen.getByLabelText('Track B volume'), { target: { value: '40' } });
  await user.click(screen.getByRole('button', { name: 'Mute Track A' }));
  await user.click(screen.getByRole('button', { name: 'Mute Track B' }));
  expect(screen.getByText('Both tracks are muted.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Unmute Track B' }));
  await user.click(screen.getByRole('button', { name: 'Unmute Track A' }));
  await user.click(screen.getByRole('button', { name: 'Metronome' }));
  expect(screen.getByRole('button', { name: 'Triplets' })).toHaveAttribute('aria-pressed', 'true');
});
it('F02 applies pending structural/tempo edits and restart atomically', async () => {
  const user = mount();
  await user.click(screen.getByRole('button', { name: 'Start' }));
  const ctx = FakeAudioContext.instances[0];
  ctx.currentTime = 0.08;
  await user.click(screen.getByRole('button', { name: 'Triplets' }));
  await screen.findByText('Applies next bar');
  await user.click(screen.getByRole('button', { name: 'Restart now' }));
  await screen.findByRole('button', { name: 'Stop' });
  ctx.currentTime = 0.15;
  await user.click(screen.getByRole('button', { name: 'Increase tempo' }));
  await screen.findByText('Applies next beat');
});
it('F06 F07 F12 F15 settings, help, themes and reset work end to end', async () => {
  const user = mount();
  await user.click(screen.getByRole('button', { name: /Pendulum/ }));
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  await user.selectOptions(screen.getByLabelText('Theme'), 'dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  await user.selectOptions(screen.getByLabelText('Reduced motion'), 'on');
  await user.click(screen.getByRole('switch', { name: 'Keyboard shortcuts' }));
  await user.click(screen.getByRole('button', { name: 'Reset settings' }));
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  await user.click(screen.getByRole('button', { name: 'Reset settings' }));
  await user.click(screen.getByRole('button', { name: 'Reset settings' }));
  expect(screen.getByText('Default settings restored.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
  await user.click(screen.getByRole('button', { name: /Help/ }));
  await user.click(screen.getByText('How does 3:2 work?'));
  expect(screen.getByText(/Track A plays three evenly/)).toBeVisible();
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('F12 keyboard shortcuts avoid controls and can be disabled', async () => {
  const user = mount();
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
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  await user.click(screen.getByRole('switch', { name: 'Keyboard shortcuts' }));
  await user.click(screen.getByRole('button', { name: 'Close settings' }));
  fireEvent.keyDown(document.body, { key: 'ArrowUp' });
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('124');
});
it('F11 restores valid preferences without autoplay and persists edits', async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...defaults(), tempoBpm: 155, visualMode: 'pendulum' }));
  const user = mount();
  expect(screen.getByLabelText('Tempo in beats per minute')).toHaveValue('155');
  expect(FakeAudioContext.instances).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Increase tempo' }));
  await waitFor(() => expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tempoBpm).toBe(156));
});
it('F11 survives corrupted and unavailable storage', async () => {
  localStorage.setItem(STORAGE_KEY, '{broken');
  const user = mount();
  expect(screen.getByText(/Saved settings couldn't/)).toBeVisible();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('quota');
  });
  await user.click(screen.getByRole('button', { name: 'Increase tempo' }));
  await screen.findByText("Your settings couldn't be saved on this device.");
});
it('F01 stops on visibility loss and pagehide without automatic resumption', async () => {
  const user = mount();
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByRole('button', { name: 'Stop' });
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  fireEvent(document, new Event('visibilitychange'));
  expect(screen.getByText(/Playback stopped while/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Start' })).toBeVisible();
  fireEvent(window, new Event('pagehide'));
});
it('F01 unsupported audio degrades with clear guidance', () => {
  vi.stubGlobal('AudioContext', undefined);
  mount();
  expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
  expect(screen.getByText(/Audio playback is not supported/)).toBeVisible();
});
it('F14 requests and releases wake lock with the playback session', async () => {
  const release = vi.fn(async () => {}),
    request = vi.fn(async () => ({ release, addEventListener: vi.fn() }));
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
  const user = mount();
  await user.click(screen.getByRole('button', { name: 'Settings' }));
  await user.click(screen.getByRole('switch', { name: 'Keep screen awake' }));
  await user.click(screen.getByRole('button', { name: 'Close settings' }));
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await waitFor(() => expect(request).toHaveBeenCalled());
  await user.click(screen.getByRole('button', { name: 'Stop' }));
  await waitFor(() => expect(release).toHaveBeenCalled());
  delete (navigator as any).wakeLock;
});
