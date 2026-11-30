import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BeatButtons, NumberField, Select, Slider, SoundSelect, Toggle } from '../../src/components/Controls';
import { VisualStage } from '../../src/components/VisualStage';
import { AudioEngine } from '../../src/audio/engine';
import { defaults } from '../../src/model';
import { soundNames, subdivisions, unitNames, help } from '../../src/copy';
it('F02 integer fields validate, commit and cancel with Escape', async () => {
  const user = userEvent.setup(),
    change = vi.fn();
  render(<NumberField label="Tempo" value={120} min={20} max={300} onChange={change} />);
  const field = screen.getByLabelText('Tempo');
  await user.clear(field);
  await user.type(field, '400{Enter}');
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByText('Enter a whole number from 20 to 300.')).toBeVisible();
  await user.keyboard('{Escape}');
  expect(field).toHaveValue('120');
  expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await user.clear(field);
  await user.type(field, '85{Enter}');
  expect(change).toHaveBeenCalledWith(85);
  await user.clear(field);
  await user.type(field, '90');
  await user.tab();
  expect(change).toHaveBeenCalledWith(90);
});
it('F04 exposes all four beat levels, including both tracks', async () => {
  const click = vi.fn();
  render(<BeatButtons levels={['accent', 'normal', 'soft', 'mute']} onChange={click} track="B" />);
  await userEvent.click(screen.getByRole('button', { name: /Track B, pulse 4: Mute/ }));
  expect(click).toHaveBeenCalledWith(3);
});
it('F05 F10 F14 native selectors, sliders and switches emit typed changes', () => {
  const changed = vi.fn();
  render(
    <>
      <SoundSelect value="click" onChange={changed} />
      <Slider label="Volume" value={60} onChange={changed} />
      <Toggle label="Wake" checked={false} onChange={changed} />
      <Select label="Unit" value="4" onChange={changed}>
        <option>4</option>
        <option>8</option>
      </Select>
    </>,
  );
  fireEvent.change(screen.getByLabelText('Sound'), { target: { value: 'hihat' } });
  expect(changed).toHaveBeenCalledWith('hihat');
  fireEvent.change(screen.getByLabelText('Volume'), { target: { value: '30' } });
  expect(changed).toHaveBeenCalledWith(30);
  fireEvent.click(screen.getByRole('switch', { name: 'Wake' }));
  expect(changed).toHaveBeenCalledWith(true);
  fireEvent.change(screen.getByLabelText('Unit'), { target: { value: '8' } });
  expect(changed).toHaveBeenCalledWith('8');
});
it('F06 F07 visual modes use engine phase, track B and reduced-motion fallback', () => {
  vi.useFakeTimers();
  const engine = new AudioEngine(),
    s = defaults();
  s.mode = 'polyrhythm';
  s.visualMode = 'pendulum';
  vi.spyOn(engine, 'snapshot').mockReturnValue({
    status: 'playing',
    active: s,
    position: 1,
    a: 1,
    b: 0,
    progress: 1 / 3,
    sub: 0,
    swing: 28,
  });
  const { rerender, container } = render(<VisualStage engine={engine} settings={s} reduced={false} />);
  act(() => vi.advanceTimersByTime(60));
  expect(container.querySelector('.pendulum g')).toHaveStyle({ transform: 'rotate(28deg)' });
  expect(screen.getByText('Pendulum follows Track A.')).toBeVisible();
  rerender(<VisualStage engine={engine} settings={s} reduced />);
  expect(container.querySelector('.pendulum')).toBeNull();
  expect(screen.getByText(/Motion is reduced/)).toBeVisible();
});
it('F13 copy provides all sounds and patterns with British music terminology', () => {
  expect(Object.keys(soundNames)).toHaveLength(10);
  expect(Object.keys(subdivisions)).toHaveLength(10);
  expect(unitNames[4]).toBe('Crotchet');
  expect(unitNames[8]).toBe('Quaver');
  expect(help).toHaveLength(8);
  expect(help.flat().join(' ')).toContain('practise');
  expect(help.flat().join(' ')).not.toMatch(/Color|Customize|Premium/);
});
