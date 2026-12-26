import { settingsStore, type Theme } from '@/stores/settings';

export const isDark = (theme: Theme, systemDark: boolean): boolean =>
  theme === 'dark' || (theme === 'system' && systemDark);

/** Keeps the `dark` class on <html> in step with the theme setting and, for `system`, the OS. */
export function syncTheme(): void {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const dark = isDark(settingsStore.getState().theme, system.matches);
    document.documentElement.classList.toggle('dark', dark);
    // native scrollbars and form controls follow too
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  };
  apply();
  settingsStore.subscribe(apply);
  system.addEventListener('change', apply);
}
