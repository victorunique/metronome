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
