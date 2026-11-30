import { useEffect, useState } from 'react';
import { type Settings, PATTERNS } from '../model';
import type { AudioEngine } from '../audio/engine';
import { BeatButtons } from './Controls';
export function VisualStage({
  engine,
  settings,
  reduced,
  onBeat = () => {},
  onMute = () => {},
}: {
  engine: AudioEngine;
  settings: Settings;
  reduced: boolean;
  onBeat?: (index: number, track: 'A' | 'B') => void;
  onMute?: (track: 'A' | 'B') => void;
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
  const playing = view.status === 'playing' && view.position >= 0;
  const active = view.active ?? settings;
  const poly = settings.mode === 'polyrhythm';
  return (
    <div className="visual-stage" data-testid="visual-stage" data-playing={playing}>
      {(poly ? (['A', 'B'] as const) : (['A'] as const)).map((id) => {
        const key = id === 'A' ? 'trackA' : 'trackB';
        const levels = poly ? settings.polyrhythm[key].levels : settings.metronome.levels;
        const sounding = poly ? active.polyrhythm[key].levels : active.metronome.levels;
        return (
          <div className={id === 'B' ? 'beat-lane track-b' : 'beat-lane'} key={id}>
            <div className="lane-heading">
              <span>{poly ? `Track ${id}` : 'Beat levels'}</span>
              {poly ? (
                <button
                  className="track-mute"
                  aria-label={`${settings.polyrhythm[key].muted ? 'Unmute' : 'Mute'} Track ${id}`}
                  aria-pressed={settings.polyrhythm[key].muted}
                  onClick={() => onMute(id)}
                >
                  {settings.polyrhythm[key].muted ? 'Unmute' : 'Mute'}
                </button>
              ) : (
                <span className="micro">Tap a beat to change its level</span>
              )}
            </div>
            <BeatButtons
              levels={levels}
              track={poly ? id : undefined}
              onChange={(i) => onBeat(i, id)}
              active={playing ? (id === 'A' ? view.a : view.b) : -1}
              pending={levels.map((l, i) => playing && l !== sounding[i])}
            />
          </div>
        );
      })}
      <div className="beat-progress" aria-hidden="true">
        <i style={{ width: `${playing ? view.progress * 100 : 0}%` }} />
      </div>
      {!poly && (
        <div className="sub-pulses" aria-hidden="true">
          {PATTERNS[active.metronome.subdivision].map((s, i) => (
            <i key={i} data-rest={!s.audible} data-active={playing && view.sub === i} />
          ))}
        </div>
      )}
      <div className="level-legend">
        <span>◆ Accent</span>
        <span>● Normal</span>
        <span>· Soft</span>
        <span>× Mute</span>
      </div>
      {settings.visualMode === 'pendulum' && !reduced && (
        <svg className="pendulum" viewBox="0 0 280 80" aria-hidden="true">
          <path className="pendulum-guide" d="M90 60Q140 85 190 60" />
          <g style={{ transform: `rotate(${playing ? view.swing : 0}deg)`, transformOrigin: '140px 8px' }}>
            <line x1="140" y1="8" x2="140" y2="65" />
            <circle cx="140" cy="65" r="7" />
          </g>
        </svg>
      )}
      {settings.visualMode === 'pendulum' && poly && <p className="micro">Pendulum follows Track A.</p>}
      {settings.visualMode === 'pendulum' && reduced && (
        <p className="micro">Motion is reduced. Beat indicators remain visible.</p>
      )}
    </div>
  );
}
