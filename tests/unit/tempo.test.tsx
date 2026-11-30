import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, act } from '@testing-library/react';
import { RotaryGesture, TapTempo } from '../../src/tempo';
import { TempoDial } from '../../src/components/TempoDial';
describe('V1.1 relative dial', () => {
  it('changes 120 BPM per turn, crosses the seam and reverses without inertia', () => {
    const r = new RotaryGesture();
    r.begin(0, 120);
    for (let i = 1; i <= 8; i++) r.move((i * Math.PI) / 4);
    expect(r.move(2 * Math.PI)).toBe(240);
    expect(r.move(2 * Math.PI - Math.PI / 2)).toBe(210);
    r.end();
    expect(r.move(0)).toBe(210);
    r.begin(Math.PI - 0.01, 120);
    expect(r.move(-Math.PI + 0.01)).toBe(120);
  });
  it('clamps and reverses immediately at both ends; reanchors a centre crossing', () => {
    const r = new RotaryGesture();
    r.begin(0, 299);
    expect(r.move(Math.PI / 2)).toBe(300);
    expect(r.move(Math.PI / 2 - Math.PI / 60)).toBe(299);
    r.begin(0, 20);
    expect(r.move(-Math.PI / 2)).toBe(20);
    r.reanchor(0);
    expect(r.move(Math.PI / 60)).toBe(21);
  });
  it('offers keyboard and precise numeric alternatives', () => {
    const change = vi.fn();
    render(<TempoDial value={120} unit="Crotchet" onChange={change} />);
    const dial = screen.getByRole('slider', { name: 'Tempo' });
    for (const [key, value] of [
      ['ArrowRight', 121],
      ['ArrowLeft', 119],
      ['PageUp', 130],
      ['PageDown', 110],
      ['Home', 20],
      ['End', 300],
    ] as const) {
      fireEvent.keyDown(dial, { key });
      expect(change).toHaveBeenLastCalledWith(value);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Increase tempo' }), { detail: 0 });
    expect(change).toHaveBeenLastCalledWith(121);
    fireEvent.change(screen.getByLabelText('Tempo in beats per minute'), { target: { value: '207' } });
    fireEvent.keyDown(screen.getByLabelText('Tempo in beats per minute'), { key: 'Enter' });
    expect(change).toHaveBeenLastCalledWith(207);
  });
  it('repeats after a hold and cancels every timer on release or unmount', () => {
    vi.useFakeTimers();
    const change = vi.fn();
    const { unmount } = render(<TempoDial value={120} unit="Crotchet" onChange={change} />);
    const plus = screen.getByRole('button', { name: 'Increase tempo' });
    fireEvent.pointerDown(plus, { pointerId: 1, isPrimary: true, button: 0 });
    act(() => vi.advanceTimersByTime(650));
    expect(change).toHaveBeenCalledTimes(4);
    fireEvent.pointerUp(plus, { pointerId: 1 });
    act(() => vi.advanceTimersByTime(1000));
    expect(change).toHaveBeenCalledTimes(4);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
describe('V1.1 tap tempo', () => {
  it('requires four taps, uses a rolling median and rejects accidental double taps', () => {
    const t = new TapTempo();
    expect(t.tap(0)).toEqual({ count: 1, bpm: null });
    expect(t.tap(500).bpm).toBeNull();
    expect(t.tap(550).bpm).toBeNull();
    expect(t.tap(1000).bpm).toBeNull();
    expect(t.tap(1500).bpm).toBe(120);
    expect(t.tap(2200).bpm).toBe(120);
    expect(t.tap(2700).bpm).toBe(120);
    expect(t.tap(3200).count).toBe(6);
  });
  it('handles the complete range, fresh sessions and explicit resets', () => {
    for (const interval of [200, 3000]) {
      const t = new TapTempo();
      for (let i = 0; i < 3; i++) t.tap(i * interval);
      expect(t.tap(interval * 3).bpm).toBe(Math.round(60000 / interval));
    }
    const t = new TapTempo();
    t.tap(0);
    t.tap(500);
    expect(t.tap(5000)).toEqual({ count: 1, bpm: null });
    t.reset();
    expect(t.tap(5100).count).toBe(1);
  });
});
it('captures a single rotary pointer, coalesces moves, flushes on cancel and ignores centre touches', () => {
  vi.useFakeTimers();
  const change = vi.fn();
  const { unmount } = render(<TempoDial value={120} unit="Crotchet" onChange={change} />);
  const dial = screen.getByRole('slider', { name: 'Tempo' });
  vi.spyOn(dial, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width: 280,
    height: 280,
    right: 280,
    bottom: 280,
    toJSON: () => ({}),
  });
  Object.defineProperty(dial, 'setPointerCapture', { value: vi.fn() });
  fireEvent.pointerDown(dial, { pointerId: 1, isPrimary: true, button: 0, clientX: 140, clientY: 140 });
  fireEvent.pointerMove(dial, { pointerId: 1, clientX: 250, clientY: 140 });
  expect(change).not.toHaveBeenCalled();
  fireEvent.pointerDown(dial, { pointerId: 1, isPrimary: true, button: 0, clientX: 250, clientY: 140 });
  fireEvent.pointerDown(dial, { pointerId: 2, isPrimary: false, button: 0, clientX: 140, clientY: 250 });
  fireEvent.pointerMove(dial, { pointerId: 2, clientX: 30, clientY: 140 });
  expect(change).not.toHaveBeenCalled();
  fireEvent.pointerMove(dial, { pointerId: 1, clientX: 140, clientY: 250 });
  act(() => vi.advanceTimersByTime(32));
  expect(change).toHaveBeenLastCalledWith(150);
  fireEvent.pointerMove(dial, { pointerId: 1, clientX: 30, clientY: 140 });
  fireEvent.pointerCancel(dial, { pointerId: 1 });
  expect(change).toHaveBeenLastCalledWith(180);
  const calls = change.mock.calls.length;
  fireEvent.pointerMove(dial, { pointerId: 1, clientX: 140, clientY: 30 });
  expect(change).toHaveBeenCalledTimes(calls);
  fireEvent.pointerDown(dial, { pointerId: 3, isPrimary: true, button: 0, clientX: 250, clientY: 140 });
  fireEvent.pointerMove(dial, { pointerId: 3, clientX: 141, clientY: 140 });
  fireEvent.pointerMove(dial, { pointerId: 3, clientX: 30, clientY: 140 });
  act(() => vi.advanceTimersByTime(32));
  expect(change).toHaveBeenCalledTimes(calls);
  fireEvent.pointerUp(dial, { pointerId: 3 });
  fireEvent.lostPointerCapture(dial, { pointerId: 3 });
  fireEvent(window, new Event('blur'));
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('stops hold repetition at a tempo limit without waiting for another pointer event', () => {
  vi.useFakeTimers();
  const change = vi.fn();
  const { unmount } = render(<TempoDial value={299} unit="Crotchet" onChange={change} />);
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Increase tempo' }), {
    pointerId: 1,
    isPrimary: true,
    button: 0,
  });
  act(() => vi.advanceTimersByTime(1000));
  expect(change).toHaveBeenCalledTimes(1);
  expect(change).toHaveBeenLastCalledWith(300);
  expect(vi.getTimerCount()).toBe(0);
  unmount();
});
