import { it, expect, vi } from 'vitest';
import { defaults } from '../../src/model';
import { loadSettings, saveSettings, STORAGE_KEY } from '../../src/storage';
it('F11 saves and restores settings without transport state', () => {
  expect(loadSettings(localStorage).settings).toEqual(defaults());
  const s = { ...defaults(), tempoBpm: 137 };
  expect(saveSettings(localStorage, s)).toBe(true);
  expect(loadSettings(localStorage)).toEqual({ settings: s, warning: '' });
  expect(localStorage.getItem(STORAGE_KEY)).not.toContain('playing');
});
it.each(['broken', '{"schemaVersion":2}', 'null'])('F11 recovers from %s', (value) => {
  localStorage.setItem(STORAGE_KEY, value);
  expect(loadSettings(localStorage).warning).toContain("couldn't be restored");
});
it('F11 survives blocked reads and quota failures', () => {
  const store = {
    getItem: vi.fn(() => {
      throw Error();
    }),
    setItem: vi.fn(() => {
      throw Error();
    }),
  };
  expect(loadSettings(store).settings).toEqual(defaults());
  expect(saveSettings(store, defaults())).toBe(false);
});
it.each([1, 2])('migrates v%i preferences once and remembers a subsequent opt-out', (version) => {
  const old = {
    ...defaults(),
    schemaVersion: version,
    keepScreenAwake: false,
    tempoBpm: 172,
    masterVolume: 0.83,
    masterMuted: true,
  };
  old.metronome.sound = 'cowbell';
  const raw = JSON.stringify(old);
  localStorage.setItem(`metronome.settings.v${version}`, raw);
  const loaded = loadSettings(localStorage);
  expect(loaded.warning).toBe('');
  expect(loaded.settings).toEqual({ ...old, schemaVersion: 3, keepScreenAwake: true });
  saveSettings(localStorage, { ...loaded.settings, keepScreenAwake: false });
  expect(loadSettings(localStorage).settings.keepScreenAwake).toBe(false);
  expect(localStorage.getItem(`metronome.settings.v${version}`)).toBe(raw);
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).schemaVersion).toBe(3);
});
it('prefers valid v3 settings and does not silently replace corrupt v3 with stale v1', () => {
  localStorage.setItem(
    'metronome.settings.v1',
    JSON.stringify({ ...defaults(), schemaVersion: 1, tempoBpm: 140 }),
  );
  saveSettings(localStorage, { ...defaults(), tempoBpm: 160 });
  expect(loadSettings(localStorage).settings.tempoBpm).toBe(160);
  localStorage.setItem(STORAGE_KEY, 'broken');
  expect(loadSettings(localStorage).warning).not.toBe('');
});
