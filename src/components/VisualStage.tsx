import { useEffect, useState } from 'react';
import { type Settings, SUBDIVISIONS } from '../model';
import type { AudioEngine } from '../audio/engine';

export function VisualStage({
  engine,
  settings,
  reduced,
}: {
  engine: AudioEngine;
  settings: Settings;
  reduced: boolean;
}) {
  const [view, setView] = useState(() => engine.snapshot());
  useEffect(() => {
    let frame = 0,
      last = 0;
    const draw = (now: number) => {
      if (now - last > 30) {
        setView(engine.snapshot());
        last = now;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [engine]);
  const active = view.status === 'playing' ? (view.active ?? settings) : settings;
  const playing = view.status === 'playing' && view.position >= 0;
  const poly = active.mode === 'polyrhythm',
    a = poly ? active.polyrhythm.a : active.metronome.numerator;
  return (
    <div className="visual-stage" data-testid="visual-stage" data-playing={playing}>
      {settings.visualMode === 'pendulum' && !reduced ? (
        <div className="pendulum-space" aria-hidden="true">
          <svg className="pendulum" viewBox="0 0 280 180">
            <path className="pendulum-guide" d="M54 154 Q140 195 226 154" />
            <g style={{ transform: `rotate(${playing ? view.swing : 0}deg)`, transformOrigin: '140px 18px' }}>
              <line x1="140" y1="18" x2="140" y2="155" />
              <rect x="128" y="99" width="24" height="35" rx="5" />
              <circle cx="140" cy="155" r="5" />
            </g>
            <circle className="pivot" cx="140" cy="18" r="7" />
          </svg>
        </div>
      ) : (
        <div className="pulse-orbit" aria-hidden="true">
          <svg viewBox="0 0 280 180">
            <path className="orbit-guide" d="M38 144 A112 112 0 1 1 242 144" />
            {Array.from({ length: 41 }, (_, i) => {
              const angle = ((-210 + i * 6) * Math.PI) / 180;
              return (
                <line
                  key={i}
                  className={playing && i / 41 <= view.progress ? 'lit-tick' : ''}
                  x1={140 + 104 * Math.cos(angle)}
                  y1={103 + 104 * Math.sin(angle)}
                  x2={140 + (i % 5 ? 111 : 116) * Math.cos(angle)}
                  y2={103 + (i % 5 ? 111 : 116) * Math.sin(angle)}
                />
              );
            })}
            <text x="140" y="110" className="beat-numeral">
              {playing ? view.a + 1 : '—'}
            </text>
            <text x="140" y="137" className="orbit-caption">
              {poly ? 'TRACK A' : 'CURRENT BEAT'}
            </text>
          </svg>
        </div>
      )}
      <div className="visual-lanes">
        <div className="visual-lane">
          <span>{poly ? 'A' : 'BEAT'}</span>
          <div>
            {Array.from({ length: a }, (_, i) => (
              <i key={i} data-active={playing && view.a === i} className="beat-dot">
                <span>{i + 1}</span>
              </i>
            ))}
          </div>
        </div>
        {poly && (
          <div className="visual-lane track-b">
            <span>B</span>
            <div>
              {Array.from({ length: active.polyrhythm.b }, (_, i) => (
                <i key={i} data-active={playing && view.b === i} className="beat-dot">
                  <span>{i + 1}</span>
                </i>
              ))}
            </div>
          </div>
        )}
        {!poly && (
          <div className="sub-pulses" aria-hidden="true">
            {SUBDIVISIONS[active.metronome.subdivision].map((f, i) => (
              <i key={f} data-active={playing && view.sub === i} />
            ))}
          </div>
        )}
      </div>
      {settings.visualMode === 'pendulum' && poly && <p className="micro">Pendulum follows Track A.</p>}
      {reduced && settings.visualMode === 'pendulum' && (
        <p className="micro">Motion is reduced. Beat indicators remain visible.</p>
      )}
    </div>
  );
}
