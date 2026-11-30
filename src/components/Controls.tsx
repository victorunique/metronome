import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { parseInteger, type Level, type Sound, SOUNDS } from '../model';
import { soundNames, titleCase } from '../copy';

export function NumberField({
  label,
  value,
  min,
  max,
  onChange,
  large = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  large?: boolean;
}) {
  const [draft, setDraft] = useState(String(value)),
    [error, setError] = useState(false);
  const ref = useRef<HTMLInputElement>(null),
    id = useId();
  const message = `Enter a whole number from ${min} to ${max}.`;
  useEffect(() => {
    setDraft(String(value));
    setError(false);
    ref.current?.setCustomValidity('');
  }, [value]);
  const validate = (text: string) => {
    const result = parseInteger(text, min, max);
    ref.current?.setCustomValidity(result === null ? message : '');
    return result;
  };
  const commit = () => {
    const result = validate(draft);
    setError(result === null);
    if (result !== null) onChange(result);
  };
  return (
    <div className={`number-field ${large ? 'large-number' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={ref}
        inputMode="numeric"
        value={draft}
        aria-invalid={error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
          validate(e.target.value);
          if (error) setError(parseInteger(e.target.value, min, max) === null);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
          if (e.key === 'Escape') {
            setDraft(String(value));
            ref.current?.setCustomValidity('');
            setError(false);
          }
        }}
      />
      {error && (
        <span id={`${id}-error`} className="field-error">
          {message}
        </span>
      )}
    </div>
  );
}
export function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="select-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}
export function SoundSelect({
  label = 'Sound',
  value,
  onChange,
}: {
  label?: string;
  value: Sound;
  onChange: (s: Sound) => void;
}) {
  return (
    <Select label={label} value={value} onChange={(s) => onChange(s as Sound)}>
      {SOUNDS.map((s) => (
        <option key={s} value={s}>
          {soundNames[s]}
        </option>
      ))}
    </Select>
  );
}
export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  suffix = '%',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  const id = useId();
  return (
    <div className="slider-field">
      <div>
        <label htmlFor={id}>{label}</label>
        <span>
          {value}
          {suffix}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
export function BeatButtons({
  levels,
  onChange,
  track,
  active = -1,
  pending = [],
}: {
  levels: Level[];
  onChange: (i: number) => void;
  track?: 'A' | 'B';
  active?: number;
  pending?: boolean[];
}) {
  return (
    <div
      className={`beat-buttons ${track === 'B' ? 'track-b' : ''}`}
      aria-label={track ? `Track ${track} pulse levels` : 'Beat levels'}
      role="group"
    >
      {levels.map((level, i) => (
        <button
          key={i}
          className={`beat-button level-${level}`}
          data-active={active === i}
          data-pending={pending[i] || undefined}
          onClick={() => onChange(i)}
          aria-label={`${track ? `Track ${track}, pulse` : 'Beat'} ${i + 1}: ${titleCase(level)}. Activate to change level.`}
          title={titleCase(level)}
        >
          <span className="beat-level-bars" aria-hidden="true">
            {[3, 2, 1].map((n) => (
              <i key={n} data-filled={{ accent: 3, normal: 2, soft: 1, mute: 0 }[level] >= n} />
            ))}
          </span>
          <span className="beat-symbol">
            {level === 'mute' ? '×' : level === 'accent' ? '◆' : level === 'soft' ? '·' : '●'}
          </span>
          <small>{i + 1}</small>
        </button>
      ))}
    </div>
  );
}
export function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="toggle-label">
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="toggle-art" aria-hidden="true" />
    </label>
  );
}
