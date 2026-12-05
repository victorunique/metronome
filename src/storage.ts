import { defaults, validateSettings, type Settings } from './model';
export const STORAGE_KEY = 'metronome.settings.v3';
export function loadSettings(storage: Pick<Storage, 'getItem'>): { settings: Settings; warning: string } {
  try {
    for (const [key, version] of [
      [STORAGE_KEY, 3],
      ['metronome.settings.v2', 2],
      ['metronome.settings.v1', 1],
    ] as const) {
      const raw = storage.getItem(key);
      if (raw === null) continue;
      const parsed = JSON.parse(raw);
      if (parsed?.schemaVersion !== version) throw new Error('Invalid settings version');
      const settings = validateSettings({ ...parsed, schemaVersion: 3 });
      if (!settings) throw new Error('Invalid settings');
      if (version < 3) settings.keepScreenAwake = true;
      return { settings, warning: '' };
    }
    return { settings: defaults(), warning: '' };
  } catch {
    /* A blocked store and corrupt data must not prevent practice. */
  }
  return {
    settings: defaults(),
    warning: "Saved settings couldn't be restored. Default settings are in use.",
  };
}
export function saveSettings(storage: Pick<Storage, 'setItem'>, settings: Settings): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
