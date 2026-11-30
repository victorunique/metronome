import { defaults, validateSettings, type Settings } from './model';
export const STORAGE_KEY = 'metronome.settings.v1';
export function loadSettings(storage: Pick<Storage, 'getItem'>): { settings: Settings; warning: string } {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { settings: defaults(), warning: '' };
    const settings = validateSettings(JSON.parse(raw));
    if (settings) return { settings, warning: '' };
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
