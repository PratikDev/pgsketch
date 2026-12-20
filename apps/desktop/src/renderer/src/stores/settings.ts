import { useStore } from 'zustand';
import { persist } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

export interface SettingsState {
  /** `system` follows the operating system's light or dark setting. */
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

/**
 * The user's settings, kept in the renderer's localStorage: it lives in the app's data folder, and
 * reading it is synchronous, so the first paint already has the right theme.
 */
export const settingsStore = createStore<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
    }),
    { name: 'pgsketch-settings' },
  ),
);

export const useSettings = <T>(selector: (state: SettingsState) => T): T =>
  useStore(settingsStore, selector);
