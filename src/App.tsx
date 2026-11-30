import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AudioEngine, type EngineNotice } from './audio/engine';
import {
  defaults,
  changeSignature,
  changeRatio,
  nextLevel,
  cycleLength,
  structure,
  silenceReason,
  type Settings,
  type Track,
  type Subdivision,
} from './model';
import { loadSettings, saveSettings } from './storage';
import { WakeManager } from './wake';
import { BeatButtons, NumberField, Select, Slider, SoundSelect, Toggle } from './components/Controls';
import { VisualStage } from './components/VisualStage';
import { help, subdivisions, unitNames } from './copy';

function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query),
      change = () => setMatches(media.matches);
    media.addEventListener('change', change);
    change();
    return () => media.removeEventListener('change', change);
  }, [query]);
  return matches;
}
function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label={`Close ${title.toLowerCase()}`} onClick={close}>
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export default function App() {
  const [initial] = useState(() => {
    try {
      return loadSettings(localStorage);
    } catch {
      return { settings: defaults(), warning: "Your settings couldn't be saved on this device." };
    }
  });
  const [settings, setSettings] = useState(initial.settings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [notice, setNotice] = useState<EngineNotice>({ status: 'stopped', message: '' });
  const [engine] = useState(() => new AudioEngine(setNotice));
  const [warning, setWarning] = useState(initial.warning);
  const [panel, setPanel] = useState<'settings' | 'help' | 'reset' | null>(null);
  const [pending, setPending] = useState('');
  const [wake] = useState(() => new WakeManager(() => navigator.wakeLock.request('screen'), setWarning));
  const dark = useMedia('(prefers-color-scheme: dark)'),
    prefersReduced = useMedia('(prefers-reduced-motion: reduce)');
  const reduced = settings.reducedMotion === 'on' || (settings.reducedMotion === 'system' && prefersReduced);
  const running = notice.status === 'playing',
    starting = notice.status === 'starting';
  const supported = typeof window.AudioContext !== 'undefined';
  const poly = settings.mode === 'polyrhythm';
  const patch = (value: Partial<Settings>) => setSettings((s) => ({ ...s, ...value }));
  useEffect(() => {
    engine.update(settings);
  }, [settings, engine]);
  useEffect(() => {
    const persist = () => {
      try {
        if (!saveSettings(localStorage, settingsRef.current))
          setWarning("Your settings couldn't be saved on this device.");
      } catch {
        setWarning("Your settings couldn't be saved on this device.");
      }
    };
    const timer = setTimeout(persist, 300);
    window.addEventListener('pagehide', persist);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', persist);
    };
  }, [settings]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) engine.interrupt('Playback stopped while this page was hidden.');
    };
    const leave = () => engine.interrupt('Playback stopped while this page was hidden.');
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', leave);
      void engine.dispose();
    };
  }, [engine]);
  useEffect(() => {
    void wake.set(settings.keepScreenAwake && running && !document.hidden);
    return () => {
      void wake.set(false);
    };
  }, [wake, settings.keepScreenAwake, running]);
  useEffect(() => {
    document.documentElement.dataset.theme =
      settings.theme === 'system' ? (dark ? 'dark' : 'light') : settings.theme;
  }, [settings.theme, dark]);
  useEffect(() => {
    if (!running) {
      setPending('');
      return;
    }
    const update = () => {
      const active = engine.snapshot().active;
      setPending(
        !active
          ? ''
          : structure(active) !== structure(settingsRef.current)
            ? poly
              ? 'Applies next cycle'
              : 'Applies next bar'
            : active.tempoBpm !== settingsRef.current.tempoBpm
              ? poly
                ? 'Applies at the next Track A pulse'
                : 'Applies next beat'
              : '',
      );
    };
    update();
    const timer = setInterval(update, 50);
    return () => clearInterval(timer);
  }, [running, poly, engine]);
  const start = () => {
    const invalid = [...document.querySelectorAll('input')].find((i) => !i.validity.valid);
    if (invalid) {
      invalid.focus();
      invalid.reportValidity();
      return;
    }
    void engine.start(settingsRef.current);
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        !settingsRef.current.keyboardShortcuts ||
        panel ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        (event.target instanceof Element &&
          event.target.closest('input,select,textarea,button,[contenteditable="true"],dialog'))
      )
        return;
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat)
          engine.status === 'playing' || engine.status === 'starting' ? engine.stop() : start();
      }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const d = (event.shiftKey ? 5 : 1) * (event.key === 'ArrowUp' ? 1 : -1);
        setSettings((s) => ({ ...s, tempoBpm: Math.max(20, Math.min(300, s.tempoBpm + d)) }));
      }
      if (event.key.toLowerCase() === 'm' && !event.repeat)
        patch({ masterMuted: !settingsRef.current.masterMuted });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [engine, panel]);
  const updateTrack = (id: 'trackA' | 'trackB', value: Partial<Track>) =>
    setSettings((s) => ({ ...s, polyrhythm: { ...s.polyrhythm, [id]: { ...s.polyrhythm[id], ...value } } }));
  const switchMode = (mode: Settings['mode']) => {
    if (mode !== settings.mode) {
      engine.stop();
      patch({ mode });
    }
  };
  const levelChange = (i: number) =>
    patch({
      metronome: {
        ...settings.metronome,
        levels: settings.metronome.levels.map((l, j) => (i === j ? nextLevel(l) : l)),
      },
    });
  const totalSeconds = (cycleLength(settings) * 60) / settings.tempoBpm;
  return (
    <div className="app-shell">
      <a className="skip-link" href="#practice">
        Skip to practice controls
      </a>
      <header className="site-header">
        <a href="/" className="wordmark" aria-label="Metronome home">
          <img src="/favicon.svg" alt="" width="32" height="32" />
          metronome<span className="wordmark-dot">.</span>
        </a>
        <div className="header-actions">
          <span className="free-label">
            <i /> FREE TO PLAY
          </span>
          <button
            className="text-button"
            onClick={(event) => {
              event.currentTarget.focus();
              setPanel('help');
            }}
          >
            Help <span aria-hidden="true">↗</span>
          </button>
          <button
            className="icon-button settings-button"
            onClick={(event) => {
              event.currentTarget.focus();
              setPanel('settings');
            }}
            aria-label="Settings"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M4 17h16" />
              <circle cx="9" cy="7" r="3" />
              <circle cx="16" cy="17" r="3" />
            </svg>
          </button>
        </div>
      </header>
      <main id="practice">
        <section className="intro">
          <div>
            <p className="eyebrow">A LITTLE FOCUS. A STEADY BEAT.</p>
            <h1>
              Find your rhythm<span>.</span>
            </h1>
            <p className="intro-copy">Make a little time for practice.</p>
          </div>
          <div className="edition">
            YOUR PRACTICE COMPANION<span>VOL. 01 — ALWAYS IN TIME</span>
          </div>
        </section>
        <div className="workbench">
          <section className="instrument" aria-label="Playback controls">
            <div className="instrument-top">
              <div className="status-pill" data-status={notice.status}>
                <i />
                {starting
                  ? 'Starting…'
                  : running
                    ? 'Playing'
                    : notice.status === 'interrupted'
                      ? 'Interrupted'
                      : 'Ready when you are'}
              </div>
              <span className="micro">
                {poly
                  ? `${settings.polyrhythm.a}:${settings.polyrhythm.b} POLYRHYTHM`
                  : `${settings.metronome.numerator}/${settings.metronome.denominator} TIME`}
              </span>
            </div>
            <div className="tempo-readout">
              <button
                className="tempo-step"
                aria-label="Decrease tempo"
                disabled={settings.tempoBpm <= 20}
                onClick={() => patch({ tempoBpm: settings.tempoBpm - 1 })}
              >
                −
              </button>
              <NumberField
                label="Tempo in beats per minute"
                value={settings.tempoBpm}
                min={20}
                max={300}
                onChange={(tempoBpm) => patch({ tempoBpm })}
                large
              />
              <button
                className="tempo-step"
                aria-label="Increase tempo"
                disabled={settings.tempoBpm >= 300}
                onClick={() => patch({ tempoBpm: settings.tempoBpm + 1 })}
              >
                +
              </button>
            </div>
            <div className="tempo-unit">
              BPM<span>{poly ? 'Track A pulse' : unitNames[settings.metronome.denominator]}</span>
            </div>
            <div className="tempo-slider">
              <Slider
                label="Tempo"
                value={settings.tempoBpm}
                min={20}
                max={300}
                suffix=" BPM"
                onChange={(tempoBpm) => patch({ tempoBpm })}
              />
            </div>
            <VisualStage engine={engine} settings={settings} reduced={reduced} />
            <div className="visual-switch" role="group" aria-label="Visual mode">
              {(['colour', 'pendulum'] as const).map((v) => (
                <button
                  key={v}
                  aria-pressed={settings.visualMode === v}
                  onClick={() => patch({ visualMode: v })}
                >
                  {v === 'colour' ? '◉ Colour' : '⌁ Pendulum'}
                </button>
              ))}
            </div>
            <button
              className={`transport ${running ? 'is-playing' : ''}`}
              onClick={running || starting ? () => engine.stop() : start}
              disabled={!supported}
            >
              <span aria-hidden="true">{running || starting ? '■' : '▶'}</span>
              {starting
                ? 'Cancel start'
                : running
                  ? 'Stop'
                  : notice.status === 'error'
                    ? 'Try again'
                    : 'Start'}
            </button>
            <p className="transport-hint">
              {settings.keyboardShortcuts ? (
                <>
                  Press <kbd>space</kbd> to {running ? 'stop' : 'start'}
                </>
              ) : (
                'One beat at a time.'
              )}
            </p>
            <div className="pending" role="status">
              {pending && (
                <>
                  <span>{pending}</span>
                  <button
                    onClick={() => {
                      engine.stop();
                      start();
                    }}
                  >
                    Restart now
                  </button>
                </>
              )}
            </div>
          </section>
          <section className="controls" aria-label="Rhythm settings">
            <div className="mode-switch" role="group" aria-label="Mode">
              <button aria-pressed={!poly} onClick={() => switchMode('metronome')}>
                Metronome
              </button>
              <button aria-pressed={poly} onClick={() => switchMode('polyrhythm')}>
                Polyrhythm <span aria-hidden="true">3:2</span>
              </button>
            </div>
            {!poly ? (
              <>
                <section className="control-section">
                  <div className="section-title">
                    <h2>Time signature</h2>
                    <span>01</span>
                  </div>
                  <div className="signature-fields">
                    <NumberField
                      label="Beats per bar"
                      value={settings.metronome.numerator}
                      min={1}
                      max={16}
                      onChange={(n) =>
                        setSettings((s) =>
                          n === s.metronome.numerator ? s : changeSignature(s, n, s.metronome.denominator),
                        )
                      }
                    />
                    <span className="signature-slash">/</span>
                    <Select
                      label="Beat unit"
                      value={settings.metronome.denominator}
                      onChange={(d) =>
                        setSettings((s) => changeSignature(s, s.metronome.numerator, Number(d)))
                      }
                    >
                      {[2, 4, 8, 16].map((n) => (
                        <option key={n} value={n}>
                          {n} — {unitNames[n]}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="presets" aria-label="Time signature presets">
                    {['2/4', '3/4', '4/4', '5/4', '6/8', '7/8', '9/8', '12/8'].map((v) => (
                      <button
                        key={v}
                        aria-pressed={
                          `${settings.metronome.numerator}/${settings.metronome.denominator}` === v
                        }
                        onClick={() =>
                          setSettings((s) =>
                            changeSignature(s, ...(v.split('/').map(Number) as [number, number])),
                          )
                        }
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  {settings.metronome.denominator === 8 && (
                    <p className="micro">BPM counts quaver beats in this time signature.</p>
                  )}
                  <p className="micro">Changing the time signature resets the beat levels.</p>
                </section>
                <section className="control-section">
                  <div className="section-title">
                    <h2>Beat levels</h2>
                    <span>02</span>
                  </div>
                  <BeatButtons levels={settings.metronome.levels} onChange={levelChange} />
                  <div className="level-legend">
                    <span>◆ Accent</span>
                    <span>● Normal</span>
                    <span>· Soft</span>
                    <span>× Mute</span>
                  </div>
                  <p className="micro">Select a beat to change its level.</p>
                </section>
                <section className="control-section">
                  <div className="section-title">
                    <h2>Subdivision</h2>
                    <span>03</span>
                  </div>
                  <div className="subdivision-options" role="group" aria-label="Subdivision">
                    {(Object.entries(subdivisions) as [Subdivision, { name: string; help: string }][]).map(
                      ([id, data]) => (
                        <button
                          key={id}
                          aria-pressed={settings.metronome.subdivision === id}
                          onClick={() => patch({ metronome: { ...settings.metronome, subdivision: id } })}
                        >
                          <span className="rhythm-glyph" aria-hidden="true">
                            {id === 'none'
                              ? '♩'
                              : id === 'triplets'
                                ? '♩₃♩'
                                : id === 'two-per-beat'
                                  ? '♫'
                                  : id === 'four-per-beat'
                                    ? '♬♬'
                                    : id === 'dotted-long-short'
                                      ? '♩· ♪'
                                      : '♪ ♩·'}
                          </span>
                          <span>{data.name}</span>
                        </button>
                      ),
                    )}
                  </div>
                  <p className="micro">{subdivisions[settings.metronome.subdivision].help}</p>
                </section>
                <section className="control-section sound-section">
                  <SoundSelect
                    value={settings.metronome.sound}
                    onChange={(sound) => patch({ metronome: { ...settings.metronome, sound } })}
                  />
                  <button
                    className="preview-button"
                    disabled={running || starting || settings.masterMuted || settings.masterVolume === 0}
                    onClick={() => void engine.preview(settings.metronome.sound, settings)}
                    aria-label="Preview sound"
                  >
                    ▷ <span>Preview</span>
                  </button>
                </section>
              </>
            ) : (
              <>
                <section className="control-section">
                  <div className="section-title">
                    <h2>Two rhythms. One cycle.</h2>
                    <span>01</span>
                  </div>
                  <div className="ratio-fields">
                    <NumberField
                      label="Track A pulses"
                      value={settings.polyrhythm.a}
                      min={1}
                      max={12}
                      onChange={(a) =>
                        setSettings((s) => (a === s.polyrhythm.a ? s : changeRatio(s, a, s.polyrhythm.b)))
                      }
                    />
                    <span className="signature-slash">:</span>
                    <NumberField
                      label="Track B pulses"
                      value={settings.polyrhythm.b}
                      min={1}
                      max={12}
                      onChange={(b) =>
                        setSettings((s) => (b === s.polyrhythm.b ? s : changeRatio(s, s.polyrhythm.a, b)))
                      }
                    />
                  </div>
                  <div className="presets" aria-label="Polyrhythm presets">
                    {['3:2', '2:3', '4:3', '3:4', '5:4', '5:3', '7:4'].map((v) => (
                      <button
                        key={v}
                        aria-pressed={`${settings.polyrhythm.a}:${settings.polyrhythm.b}` === v}
                        onClick={() =>
                          setSettings((s) =>
                            changeRatio(s, ...(v.split(':').map(Number) as [number, number])),
                          )
                        }
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                  <p className="micro">
                    Track A plays {settings.polyrhythm.a} {settings.polyrhythm.a === 1 ? 'pulse' : 'pulses'}{' '}
                    while Track B plays {settings.polyrhythm.b}.{' '}
                    {settings.polyrhythm.a === settings.polyrhythm.b && 'Both tracks play together.'}
                  </p>
                  <p className="micro">Changing the ratio resets both tracks’ pulse levels.</p>
                </section>
                {(['A', 'B'] as const).map((id) => {
                  const key = id === 'A' ? 'trackA' : 'trackB',
                    track = settings.polyrhythm[key];
                  return (
                    <section
                      key={id}
                      className={`control-section track-section ${id === 'B' ? 'track-b' : ''}`}
                    >
                      <div className="section-title">
                        <h2>
                          <span className="track-badge">{id}</span> Track {id}
                        </h2>
                        <button
                          className="small-button"
                          aria-pressed={track.muted}
                          aria-label={`${track.muted ? 'Unmute' : 'Mute'} Track ${id}`}
                          onClick={() => updateTrack(key, { muted: !track.muted })}
                        >
                          {track.muted ? 'Unmute' : 'Mute'}
                        </button>
                      </div>
                      <BeatButtons
                        track={id}
                        levels={track.levels}
                        onChange={(i) =>
                          updateTrack(key, {
                            levels: track.levels.map((l, j) => (i === j ? nextLevel(l) : l)),
                          })
                        }
                      />
                      <div className="track-audio">
                        <SoundSelect
                          label={`Track ${id} sound`}
                          value={track.sound}
                          onChange={(sound) => updateTrack(key, { sound })}
                        />
                        <Slider
                          label={`Track ${id} volume`}
                          value={Math.round(track.volume * 100)}
                          onChange={(v) => updateTrack(key, { volume: v / 100 })}
                        />
                      </div>
                    </section>
                  );
                })}
                <div className="cycle-note">
                  <span>↻</span>
                  <div>
                    <strong>Shared cycle · {Number(totalSeconds.toFixed(2))} s</strong>
                    <p className="micro">
                      BPM sets the speed of Track A. Both tracks start each cycle together.
                    </p>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
        <section className="volume-bar" aria-label="Sound controls">
          <button
            className="mute-button"
            aria-label={settings.masterMuted ? 'Unmute sound' : 'Mute sound'}
            aria-pressed={settings.masterMuted}
            onClick={() => patch({ masterMuted: !settings.masterMuted })}
          >
            <span aria-hidden="true">{settings.masterMuted ? '◖×' : '◖))'}</span>
          </button>
          <Slider
            label="Master volume"
            value={Math.round(settings.masterVolume * 100)}
            onChange={(v) => patch({ masterVolume: v / 100 })}
          />
          <p>{silenceReason(settings) || 'A steady beat. A clearer mind.'}</p>
        </section>
        <div className="messages" aria-live="polite">
          {!supported && <p className="message error">Audio playback is not supported in this browser.</p>}
          {notice.message && <p className="message">{notice.message}</p>}
          {warning && (
            <p className="message">
              {warning}
              <button onClick={() => setWarning('')} aria-label="Dismiss notification">
                ×
              </button>
            </p>
          )}
        </div>
      </main>
      <footer>
        <span>MADE FOR YOUR NEXT GOOD PRACTICE.</span>
        <span>
          Free. No account. Just rhythm. <span className="version">v1.0.0</span>
        </span>
      </footer>
      {panel && (
        <Modal
          title={panel === 'settings' ? 'Settings' : panel === 'help' ? 'Help' : 'Reset all settings?'}
          close={() => setPanel(null)}
        >
          {panel === 'settings' && (
            <div className="settings-content">
              <Select
                label="Theme"
                value={settings.theme}
                onChange={(theme) => patch({ theme: theme as Settings['theme'] })}
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </Select>
              <Select
                label="Reduced motion"
                value={settings.reducedMotion}
                onChange={(reducedMotion) =>
                  patch({ reducedMotion: reducedMotion as Settings['reducedMotion'] })
                }
              >
                <option value="system">System</option>
                <option value="on">On</option>
                <option value="off">Off</option>
              </Select>
              <Toggle
                label="Keyboard shortcuts"
                checked={settings.keyboardShortcuts}
                onChange={(keyboardShortcuts) => patch({ keyboardShortcuts })}
              />
              <Toggle
                label="Keep screen awake"
                checked={settings.keepScreenAwake}
                onChange={(keepScreenAwake) => patch({ keepScreenAwake })}
                disabled={!('wakeLock' in navigator)}
              />
              <p className="micro">
                {'wakeLock' in navigator
                  ? 'Keep the screen awake during playback, where supported.'
                  : 'Keeping the screen awake is not supported in this browser.'}
              </p>
              <div className="settings-note">
                <p>Your settings are saved in this browser. They are not synced across devices.</p>
                <p>Keep this page visible while practising. Playback stops when the page is hidden.</p>
              </div>
              <button className="secondary-button" onClick={() => setPanel('reset')}>
                Reset settings
              </button>
              <p className="micro">Metronome · Version 1.0.0</p>
            </div>
          )}
          {panel === 'help' && (
            <div className="help-content">
              {help.map(([title, content]) => (
                <details key={title}>
                  <summary>{title}</summary>
                  <p>{content}</p>
                </details>
              ))}
              <h3>Keyboard shortcuts</h3>
              <dl className="shortcut-list">
                <dt>Space</dt>
                <dd>Start / Stop</dd>
                <dt>↑ / ↓</dt>
                <dd>Change tempo by 1 BPM</dd>
                <dt>Shift + ↑ / ↓</dt>
                <dd>Change tempo by 5 BPM</dd>
                <dt>M</dt>
                <dd>Mute / Unmute</dd>
                <dt>Escape</dt>
                <dd>Close a panel</dd>
              </dl>
              <p className="micro">
                Shortcuts apply when you are not editing a control. You can turn them off in Settings.
              </p>
            </div>
          )}
          {panel === 'reset' && (
            <>
              <p>This will stop playback and restore the default settings on this device.</p>
              <div className="dialog-actions">
                <button
                  className="secondary-button"
                  onClick={(event) => {
                    event.currentTarget.focus();
                    setPanel('settings');
                  }}
                >
                  Cancel
                </button>
                <button
                  className="primary-button"
                  onClick={() => {
                    engine.stop();
                    setSettings(defaults());
                    setPanel(null);
                    setWarning('Default settings restored.');
                  }}
                >
                  Reset settings
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
