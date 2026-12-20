import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { settingsStore } from '@/stores/settings';
import { Settings } from './Settings';
import { isDark } from './theme';

beforeEach(() => settingsStore.getState().setTheme('system'));

describe('Settings', () => {
  test('the button opens the dialog, and picking a theme keeps it', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeVisible();

    await user.click(screen.getByRole('combobox', { name: 'Theme' }));
    await user.click(await screen.findByRole('option', { name: 'Dark' }));

    expect(settingsStore.getState().theme).toBe('dark');
    expect(localStorage.getItem('pgsketch-settings')).toContain('"dark"');
  });
});

describe('isDark', () => {
  test('system follows the OS, the others ignore it', () => {
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
    expect(isDark('dark', false)).toBe(true);
    expect(isDark('light', true)).toBe(false);
  });
});
