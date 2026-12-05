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
  SOUNDS,
} from './model';
import { loadSettings, saveSettings } from './storage';
import { WakeManager } from './wake';
import { NumberField, Select, Slider, Toggle } from './components/Controls';
import { VisualStage } from './components/VisualStage';
import { help, subdivisions, unitNames, soundNames } from './copy';
import { soundInfo } from './audio/sounds';
import { TempoDial } from './components/TempoDial';
import { PatternNotation } from './components/PatternNotation';
import { TapTempo, clampTempo } from './tempo';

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
  const [panel, setPanel] = useState<'rhythm' | 'sound' | 'settings' | 'help' | 'reset' | null>(null);
  const wide = useMedia('(min-width: 768px) and (min-height: 500px)');
  const [inspector, setInspector] = useState<'rhythm' | 'sound' | 'display'>('rhythm');
  const [rhythmTab, setRhythmTab] = useState<'time' | 'subdivision'>('time');
  const [soundTrack, setSoundTrack] = useState<'A' | 'B'>('A');
  const tap = useRef(new TapTempo());
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const resetTap = () => {
    tap.current.reset();
    setTapCount(0);
    if (tapTimer.current) clearTimeout(tapTimer.current);
  };
  useEffect(
    () => () => {
      if (tapTimer.current) clearTimeout(tapTimer.current);
    },
    [],
  );
  const changeTempo = (tempoBpm: number) => {
    resetTap();
    setSettings((s) => ({ ...s, tempoBpm: clampTempo(tempoBpm) }));
  };
  const tapTempo = () => {
    const result = tap.current.tap(performance.now());
    setTapCount(result.count);
    if (result.bpm !== null) setSettings((s) => ({ ...s, tempoBpm: result.bpm! }));
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(resetTap, 4000);
  };
  const [pending, setPending] = useState('');
  const [wakeWarning, setWakeWarning] = useState('');
  const wakeSupported = typeof navigator.wakeLock?.request === 'function';
  const [wake] = useState(() => new WakeManager(() => navigator.wakeLock.request('screen'), setWakeWarning));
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
    setWakeWarning('');
    void wake.set(wakeSupported && settings.keepScreenAwake && running && !document.hidden);
    return () => {
      void wake.set(false);
    };
  }, [wake, wakeSupported, settings.keepScreenAwake, running]);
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
          event.target.closest(
            'input,select,textarea,button,[role="slider"],[contenteditable="true"],dialog',
          ))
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
        changeTempo(settingsRef.current.tempoBpm + d);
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
      resetTap();
      patch({ mode });
    }
  };
  const levelChange = (i: number, id: 'A' | 'B') =>
    setSettings((s) => {
      if (s.mode === 'metronome')
        return {
          ...s,
          metronome: {
            ...s.metronome,
            levels: s.metronome.levels.map((l, j) => (i === j ? nextLevel(l) : l)),
          },
        };
      const key = id === 'A' ? 'trackA' : 'trackB';
      return {
        ...s,
        polyrhythm: {
          ...s.polyrhythm,
          [key]: {
            ...s.polyrhythm[key],
            levels: s.polyrhythm[key].levels.map((l, j) => (i === j ? nextLevel(l) : l)),
          },
        },
      };
    });
  const open = (
    name: 'rhythm' | 'sound' | 'settings',
    element: HTMLElement,
    tab?: 'time' | 'subdivision',
  ) => {
    element.focus();
    if (tab) setRhythmTab(tab);
    if (wide && name !== 'settings') setInspector(name);
    else setPanel(name);
  };
  const transport = () => (
    <button
      className={`transport ${running ? 'is-playing' : ''}`}
      disabled={!supported}
      onClick={running || starting ? () => engine.stop() : start}
    >
      <span aria-hidden="true">{running || starting ? '■' : '▶'}</span>
      {starting ? 'Cancel start' : running ? 'Stop' : notice.status === 'error' ? 'Try again' : 'Start'}
    </button>
  );
  const pendingView = () => (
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
  );
  const displayControls = () => (
    <div className="settings-content">
      <h2>Make it yours</h2>
      <div className="segmented" role="group" aria-label="Visual mode">
        {(['colour', 'pendulum'] as const).map((mode) => (
          <button
            key={mode}
            aria-pressed={settings.visualMode === mode}
            onClick={() => patch({ visualMode: mode })}
          >
            {mode === 'colour' ? 'Colour' : 'Pendulum'}
          </button>
        ))}
      </div>
      <Select label="Theme" value={settings.theme} onChange={(v) => patch({ theme: v as Settings['theme'] })}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </Select>
      <Select
        label="Reduced motion"
        value={settings.reducedMotion}
        onChange={(v) => patch({ reducedMotion: v as Settings['reducedMotion'] })}
      >
        <option value="system">System</option>
        <option value="on">On</option>
        <option value="off">Off</option>
      </Select>
      <Toggle
        label="Keyboard shortcuts"
        checked={settings.keyboardShortcuts}
        onChange={(v) => patch({ keyboardShortcuts: v })}
      />
      <Toggle
        label="Keep screen awake"
        checked={settings.keepScreenAwake}
        onChange={(v) => patch({ keepScreenAwake: v })}
        disabled={!wakeSupported}
      />
      <p className="micro">
        {wakeSupported
          ? 'Keep the screen awake during playback, where supported.'
          : 'Keeping the screen awake is not supported in this browser.'}
      </p>
      <p className="micro">Your settings stay in this browser. Keep this page visible while practising.</p>
      <button className="secondary-button" onClick={() => setPanel('help')}>
        Help & shortcuts
      </button>
      <button className="secondary-button" onClick={() => setPanel('reset')}>
        Reset settings
      </button>
      <p className="micro">Metronome · Version 1.1.0 · Free to play</p>
    </div>
  );
  const rhythmControls = () => (
    <div className="rhythm-content">
      {!poly && (
        <div className="segmented" role="group" aria-label="Rhythm section">
          <button aria-pressed={rhythmTab === 'time'} onClick={() => setRhythmTab('time')}>
            Time signature
          </button>
          <button aria-pressed={rhythmTab === 'subdivision'} onClick={() => setRhythmTab('subdivision')}>
            Subdivision
          </button>
        </div>
      )}
      {poly ? (
        <>
          <h2>Two rhythms. One cycle.</h2>
          <div className="signature-fields">
            <NumberField
              label="Track A pulses"
              value={settings.polyrhythm.a}
              min={1}
              max={12}
              onChange={(a) =>
                setSettings((s) => (a === s.polyrhythm.a ? s : changeRatio(s, a, s.polyrhythm.b)))
              }
            />
            <span>:</span>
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
                  setSettings((s) => changeRatio(s, ...(v.split(':').map(Number) as [number, number])))
                }
              >
                {v}
              </button>
            ))}
          </div>
          <p>
            Track A plays {settings.polyrhythm.a} {settings.polyrhythm.a === 1 ? 'pulse' : 'pulses'} while
            Track B plays {settings.polyrhythm.b}.{' '}
            {settings.polyrhythm.a === settings.polyrhythm.b && 'Both tracks play together.'}
          </p>
          <p className="micro">BPM follows Track A. Both tracks start each cycle together.</p>
          <p className="cycle-note">
            Shared cycle · {Number(((cycleLength(settings) * 60) / settings.tempoBpm).toFixed(2))} s
          </p>
          <p className="micro">Changing the ratio resets both tracks’ pulse levels.</p>
        </>
      ) : rhythmTab === 'time' ? (
        <>
          <h2>Set your time</h2>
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
            <span>/</span>
            <Select
              label="Beat unit"
              value={settings.metronome.denominator}
              onChange={(d) => setSettings((s) => changeSignature(s, s.metronome.numerator, Number(d)))}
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
                aria-pressed={`${settings.metronome.numerator}/${settings.metronome.denominator}` === v}
                onClick={() =>
                  setSettings((s) => changeSignature(s, ...(v.split('/').map(Number) as [number, number])))
                }
              >
                {v}
              </button>
            ))}
          </div>
          <p className="micro">Changing the time signature resets the beat levels.</p>
          <p>
            BPM counts {unitNames[settings.metronome.denominator].toLowerCase()} beats in this time signature.
          </p>
        </>
      ) : (
        <>
          <p className="selection-help">{subdivisions[settings.metronome.subdivision].help}</p>
          {(
            [
              { label: 'Straight', ids: ['none', 'two-per-beat', 'four-per-beat'] },
              {
                label: 'Triplets',
                ids: ['triplets', 'triplets-rest-1', 'triplets-rest-2', 'triplets-rest-3'],
              },
              { label: 'Dotted', ids: ['dotted-long-short', 'dotted-short-long'] },
              { label: 'Offbeat', ids: ['offbeat'] },
            ] as { label: string; ids: Subdivision[] }[]
          ).map((group) => (
            <section className="pattern-group" key={group.label}>
              <h3>{group.label}</h3>
              <div className="subdivision-options">
                {group.ids.map((id) => (
                  <button
                    key={id}
                    aria-pressed={settings.metronome.subdivision === id}
                    onClick={() => patch({ metronome: { ...settings.metronome, subdivision: id } })}
                  >
                    <PatternNotation pattern={id} denominator={settings.metronome.denominator} />
                    <span>{subdivisions[id].name}</span>
                    <i className="selection-mark" aria-hidden="true">
                      ✓
                    </i>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
  const selectedTrack = settings.polyrhythm[soundTrack === 'A' ? 'trackA' : 'trackB'];
  const selectedSound = poly ? selectedTrack.sound : settings.metronome.sound;
  const soundControls = () => (
    <div className="sound-content">
      <div className="master-control">
        <Slider
          label="Master volume"
          value={Math.round(settings.masterVolume * 100)}
          onChange={(v) => patch({ masterVolume: v / 100 })}
        />
        <button
          className="mute-button"
          aria-label={settings.masterMuted ? 'Unmute sound' : 'Mute sound'}
          aria-pressed={settings.masterMuted}
          onClick={() => patch({ masterMuted: !settings.masterMuted })}
        >
          {settings.masterMuted ? 'Unmute' : 'Mute'}
        </button>
      </div>
      {poly && (
        <>
          <div className="segmented" role="group" aria-label="Sound track">
            {(['A', 'B'] as const).map((id) => (
              <button key={id} aria-pressed={soundTrack === id} onClick={() => setSoundTrack(id)}>
                Track {id}
              </button>
            ))}
          </div>
          <Slider
            label={`Track ${soundTrack} volume`}
            value={Math.round(selectedTrack.volume * 100)}
            onChange={(v) => updateTrack(soundTrack === 'A' ? 'trackA' : 'trackB', { volume: v / 100 })}
          />
        </>
      )}
      <div className="sound-heading">
        <h2>{poly ? `Track ${soundTrack} sound` : 'Choose your sound'}</h2>
        <span className="micro">10 voices</span>
      </div>
      <div className="sound-options" role="group" aria-label={poly ? `Track ${soundTrack} sound` : 'Sound'}>
        {SOUNDS.map((sound, i) => (
          <button
            key={sound}
            aria-label={soundNames[sound]}
            aria-pressed={selectedSound === sound}
            onClick={() =>
              poly
                ? updateTrack(soundTrack === 'A' ? 'trackA' : 'trackB', { sound })
                : patch({ metronome: { ...settings.metronome, sound } })
            }
          >
            <span className="sound-icon" aria-hidden="true">
              {['Ⅰ', '▱', '♧', '╱', '╋', 'Ⅱ', '≋', '◉', '⁙', '∿'][i]}
            </span>
            <span>
              <strong>{soundNames[sound]}</strong>
              <small>{soundInfo[sound].family}</small>
            </span>
            <i className="selection-mark" aria-hidden="true">
              ✓
            </i>
          </button>
        ))}
      </div>
      <button
        className="preview-button"
        aria-label="Preview sound"
        disabled={
          running ||
          starting ||
          settings.masterMuted ||
          settings.masterVolume === 0 ||
          (poly && (selectedTrack.muted || selectedTrack.volume === 0))
        }
        onClick={() => void engine.preview(selectedSound, settings, soundTrack)}
      >
        ▷ Preview sound
      </button>
      <p className="micro">
        {running
          ? 'Sound changes on the next safely scheduled pulse.'
          : 'Select a sound, then preview it at your current volume.'}
      </p>
    </div>
  );
  return (
    <div className="app-shell">
      <a className="skip-link" href="#practice">
        Skip to practice controls
      </a>
      <header className="site-header">
        <a href="/" className="wordmark" aria-label="Metronome home">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          metronome<span>.</span>
        </a>
        <span className="edition">A LITTLE FOCUS. A STEADY BEAT.</span>
        <button
          className="settings-button"
          aria-label="Settings"
          onClick={(e) => open('settings', e.currentTarget)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 17h16" />
            <circle cx="9" cy="7" r="3" />
            <circle cx="16" cy="17" r="3" />
          </svg>
        </button>
      </header>
      <main id="practice" className="workbench">
        <section className="instrument" aria-label="Playback controls">
          <div className="segmented mode-switch" role="group" aria-label="Mode">
            <button aria-pressed={!poly} onClick={() => switchMode('metronome')}>
              Metronome
            </button>
            <button aria-pressed={poly} onClick={() => switchMode('polyrhythm')}>
              Polyrhythm
            </button>
          </div>
          <div className="summary-row">
            <button
              className="summary-chip"
              aria-label={poly ? 'Edit polyrhythm' : 'Edit time signature'}
              onClick={(e) => open('rhythm', e.currentTarget, 'time')}
            >
              <strong>
                {poly
                  ? `${settings.polyrhythm.a}:${settings.polyrhythm.b}`
                  : `${settings.metronome.numerator}/${settings.metronome.denominator}`}
              </strong>
              <span>{poly ? 'Ratio' : 'Time'} ↗</span>
            </button>
            {!poly && (
              <button
                className="summary-chip pattern-summary"
                aria-label="Choose subdivision"
                onClick={(e) => open('rhythm', e.currentTarget, 'subdivision')}
              >
                <PatternNotation
                  pattern={settings.metronome.subdivision}
                  denominator={settings.metronome.denominator}
                />
                <span>{subdivisions[settings.metronome.subdivision].name} ↗</span>
              </button>
            )}
            <div className="status-pill" data-status={notice.status}>
              <i />
              {starting
                ? 'Starting…'
                : running
                  ? 'Playing'
                  : notice.status === 'interrupted'
                    ? 'Interrupted'
                    : 'Ready'}
            </div>
          </div>
          <VisualStage
            engine={engine}
            settings={settings}
            reduced={reduced}
            onBeat={levelChange}
            onMute={(id) => {
              const key = id === 'A' ? 'trackA' : 'trackB';
              updateTrack(key, { muted: !settings.polyrhythm[key].muted });
            }}
          />
          <TempoDial
            value={settings.tempoBpm}
            onChange={changeTempo}
            unit={poly ? 'Track A pulse' : unitNames[settings.metronome.denominator]}
          />
          {pendingView()}
          <div className="messages" aria-live="polite">
            {!supported && <p className="message error">Audio playback is not supported in this browser.</p>}
            {notice.message && <p className="message">{notice.message}</p>}
            {silenceReason(settings) && <p className="message">{silenceReason(settings)}</p>}
            {running && settings.keepScreenAwake && (wakeWarning || !wakeSupported) && (
              <p className="message">
                {wakeSupported ? wakeWarning : 'This browser cannot prevent automatic screen locking.'}
                {wakeSupported && (
                  <button
                    onClick={() => {
                      if (!document.hidden) void wake.set(true);
                    }}
                  >
                    Retry screen wake lock
                  </button>
                )}
              </p>
            )}
            {warning && (
              <p className="message">
                {warning}
                <button onClick={() => setWarning('')} aria-label="Dismiss notification">
                  ×
                </button>
              </p>
            )}
          </div>
          <div className="transport-dock">
            <button
              className="tap-button"
              aria-label="Tap tempo"
              onPointerDown={(e) => {
                if (e.isPrimary && e.button === 0) tapTempo();
              }}
              onClick={(e) => {
                if (e.detail === 0) tapTempo();
              }}
            >
              <span aria-hidden="true">⌁</span>
              <strong>Tap tempo</strong>
              <small aria-live="polite">
                {tapCount
                  ? tapCount < 4
                    ? `${tapCount} / 4 taps`
                    : `${settings.tempoBpm} BPM`
                  : 'Tap four times'}
              </small>
            </button>
            {transport()}
            <button
              className="sound-trigger"
              aria-label="Open sound controls"
              onClick={(e) => open('sound', e.currentTarget)}
            >
              <span aria-hidden="true">◖))</span>
              <strong>Sound</strong>
              <small>{settings.masterMuted ? 'Muted' : `${Math.round(settings.masterVolume * 100)}%`}</small>
            </button>
          </div>
        </section>
        {wide && (
          <aside className="inspector" aria-label="Practice settings">
            <div className="segmented inspector-tabs" role="group" aria-label="Settings section">
              {(['rhythm', 'sound', 'display'] as const).map((tab) => (
                <button key={tab} aria-pressed={inspector === tab} onClick={() => setInspector(tab)}>
                  {tab[0].toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>
            {inspector === 'rhythm'
              ? rhythmControls()
              : inspector === 'sound'
                ? soundControls()
                : displayControls()}
          </aside>
        )}
      </main>
      {panel && (
        <Modal
          title={
            {
              rhythm: 'Rhythm',
              sound: 'Sound',
              settings: 'Settings',
              help: 'Help',
              reset: 'Reset all settings?',
            }[panel]
          }
          close={() => setPanel(null)}
        >
          {panel === 'rhythm' && rhythmControls()}
          {panel === 'sound' && soundControls()}
          {panel === 'settings' && displayControls()}
          {panel === 'help' && (
            <div className="help-content">
              {help.map(([title, content]) => (
                <details key={title}>
                  <summary>{title}</summary>
                  <p>{content}</p>
                </details>
              ))}
              <details>
                <summary>How do I use Tap tempo?</summary>
                <p>
                  Tap four times with the music. We use the recent intervals to find your tempo. Turning the
                  dial starts a fresh tap session.
                </p>
              </details>
              <h3>Keyboard shortcuts</h3>
              <p>
                Space: Start / Stop. ↑ / ↓: ±1 BPM. Shift + ↑ / ↓: ±5 BPM. M: Mute / Unmute. On the dial, Page
                Up / Down: ±10 BPM; Home / End: 20 / 300 BPM.
              </p>
              <p>Shortcuts avoid input fields. You can turn global shortcuts off in Settings.</p>
            </div>
          )}
          {panel === 'reset' && (
            <>
              <p>This will stop playback and restore the default settings on this device.</p>
              <div className="dialog-actions">
                <button className="secondary-button" onClick={() => setPanel('settings')}>
                  Cancel
                </button>
                <button
                  className="primary-button"
                  onClick={() => {
                    engine.stop();
                    resetTap();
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
          {panel !== 'reset' && (
            <div className="sheet-footer">
              <button className="secondary-button" onClick={() => setPanel(null)}>
                Done
              </button>
              {(running || starting) && transport()}
            </div>
          )}
          {(panel === 'rhythm' || panel === 'sound') && pending && <p className="micro">{pending}</p>}
        </Modal>
      )}
    </div>
  );
}
