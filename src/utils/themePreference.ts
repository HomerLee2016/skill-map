export type ThemePreference = 'light' | 'dark' | 'device';

const THEME_KEY = 'skill-map-theme';

/** Dark unless the user chose otherwise (the app has always started dark). */
export function readThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === 'light' || stored === 'device' ? stored : 'dark';
  } catch {
    return 'dark';
  }
}

export function writeThemePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, preference);
  } catch {
    // Private mode: the choice just lasts until the page closes.
  }
}

/** Whether the app should draw dark: an explicit choice wins, "device" follows the phone or computer setting. */
export function isDarkTheme(preference: ThemePreference, deviceIsDark: boolean): boolean {
  return preference === 'device' ? deviceIsDark : preference === 'dark';
}
