import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { NumberField } from './Controls';
import { clampTempo, RotaryGesture } from '../tempo';
function StepButton({
  direction,
  value,
  onChange,
}: {
  direction: -1 | 1;
  value: number;
  onChange: (v: number) => void;
}) {
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const delay = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const clear = () => {
    if (delay.current) clearTimeout(delay.current);
    if (repeat.current) clearInterval(repeat.current);
    delay.current = repeat.current = null;
  };
  const step = () => {
    const next = clampTempo(latest.current.value + direction);
    if (next === latest.current.value) {
      clear();
      return;
    }
    latest.current.value = next;
    latest.current.onChange(next);
  };
  useEffect(() => {
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      clear();
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', clear);
    };
  }, []);
  return (
    <button
      className="tempo-step"
      aria-label={direction === 1 ? 'Increase tempo' : 'Decrease tempo'}
      disabled={direction === 1 ? value >= 300 : value <= 20}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        clear();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        step();
        delay.current = setTimeout(() => {
          step();
          repeat.current = setInterval(step, 100);
        }, 400);
      }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onLostPointerCapture={clear}
      onClick={(e) => {
        if (e.detail === 0) step();
      }}
    >
      {direction === 1 ? '+' : '−'}
    </button>
  );
}
export function TempoDial({
  value,
  unit,
  onChange,
}: {
  value: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  const rotary = useRef(new RotaryGesture());
  const pointer = useRef<number | null>(null),
    frame = useRef(0),
    queued = useRef<number | null>(null),
    crossedCentre = useRef(false);
  const callback = useRef(onChange);
  callback.current = onChange;
  const [dragging, setDragging] = useState(false);
  const flush = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (queued.current !== null) {
      callback.current(queued.current);
      queued.current = null;
    }
  };
  const end = () => {
    flush();
    pointer.current = null;
    rotary.current.end();
    setDragging(false);
  };
  useEffect(() => {
    window.addEventListener('blur', end);
    document.addEventListener('visibilitychange', end);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener('blur', end);
      document.removeEventListener('visibilitychange', end);
    };
  }, []);
  const position = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2;
    return { angle: Math.atan2(y, x), radius: Math.hypot(x, y) / (box.width / 2) };
  };
  return (
    <div className="tempo-control">
      <StepButton direction={-1} value={value} onChange={onChange} />
      <div className={`dial ${dragging ? 'dragging' : ''}`}>
        <svg
          viewBox="0 0 280 280"
          role="slider"
          tabIndex={0}
          aria-label="Tempo"
          aria-valuemin={20}
          aria-valuemax={300}
          aria-valuenow={value}
          aria-valuetext={`${value} beats per minute`}
          aria-describedby="dial-help"
          onPointerDown={(e) => {
            const p = position(e);
            if (pointer.current !== null || !e.isPrimary || e.button !== 0 || p.radius < 0.5) return;
            e.preventDefault();
            pointer.current = e.pointerId;
            crossedCentre.current = false;
            rotary.current.begin(p.angle, value);
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
          }}
          onPointerMove={(e) => {
            if (pointer.current !== e.pointerId) return;
            const p = position(e);
            if (p.radius < 0.35) {
              crossedCentre.current = true;
              return;
            }
            if (crossedCentre.current) {
              rotary.current.reanchor(p.angle);
              crossedCentre.current = false;
              return;
            }
            queued.current = rotary.current.move(p.angle);
            if (!frame.current) frame.current = requestAnimationFrame(flush);
          }}
          onPointerUp={(e) => {
            if (pointer.current === e.pointerId) end();
          }}
          onPointerCancel={(e) => {
            if (pointer.current === e.pointerId) end();
          }}
          onLostPointerCapture={(e) => {
            if (pointer.current === e.pointerId) end();
          }}
          onKeyDown={(e) => {
            const changes: Record<string, number> = {
              ArrowUp: value + 1,
              ArrowRight: value + 1,
              ArrowDown: value - 1,
              ArrowLeft: value - 1,
              PageUp: value + 10,
              PageDown: value - 10,
              Home: 20,
              End: 300,
            };
            if (e.key in changes) {
              e.preventDefault();
              e.stopPropagation();
              onChange(clampTempo(changes[e.key]));
            }
          }}
        >
          <circle className="dial-surface" cx="140" cy="140" r="128" />
          {Array.from({ length: 60 }, (_, i) => (
            <line
              key={i}
              className={i < ((value - 20) / 280) * 60 ? 'dial-tick active' : 'dial-tick'}
              x1="140"
              y1="19"
              x2="140"
              y2={i % 5 ? '25' : '31'}
              transform={`rotate(${i * 6} 140 140)`}
            />
          ))}
          <circle className="dial-inner" cx="140" cy="140" r="97" />
        </svg>
        <div className="dial-value">
          <NumberField
            label="Tempo in beats per minute"
            value={value}
            min={20}
            max={300}
            onChange={onChange}
            large
          />
          <span className="bpm-label">BPM</span>
          <span className="beat-unit">{unit}</span>
        </div>
      </div>
      <StepButton direction={1} value={value} onChange={onChange} />
      <p id="dial-help" className="dial-help">
        Turn to adjust · tap the number to type
      </p>
    </div>
  );
}
