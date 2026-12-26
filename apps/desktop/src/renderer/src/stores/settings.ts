import { useStore } from 'zustand';
import { persist } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

/** The zooms below which tables are drawn compact; 0 is never, as no zoom is below it. */
export const COMPACT_ZOOMS = [0, 0.3, 0.5, 0.7, 1] as const;
export type CompactZoom = (typeof COMPACT_ZOOMS)[number];

export interface SettingsState {
  /** `system` follows the operating system's light or dark setting. */
  theme: Theme;
  setTheme: (theme: Theme) => void;
  /** Below this zoom a table is drawn as a name and a count: its rows would be too small to read. */
  compactZoom: CompactZoom;
  setCompactZoom: (compactZoom: CompactZoom) => void;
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
      compactZoom: 0.7,
      setCompactZoom: (compactZoom) => set({ compactZoom }),
    }),
    { name: 'pgsketch-settings' },
  ),
);

export const useSettings = <T>(selector: (state: SettingsState) => T): T =>
  useStore(settingsStore, selector);
