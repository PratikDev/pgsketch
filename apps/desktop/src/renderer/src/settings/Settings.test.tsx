import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { settingsStore } from '@/stores/settings';
import { installFakeApi } from '@/test-utils';
import {
  DEFAULT_DATABASE_SETTINGS,
  DEFAULT_VALIDATE_SETTINGS,
  type DatabaseSettings,
} from '../../../shared/ipc-contract';
import { Settings } from './Settings';
import { isDark } from './theme';

beforeEach(() => {
  settingsStore.getState().setTheme('system');
  settingsStore.getState().setCompactZoom(0.7);
  installFakeApi({
    'settings.getValidate': () => DEFAULT_VALIDATE_SETTINGS,
    'settings.getDatabase': () => DEFAULT_DATABASE_SETTINGS,
  });
});

describe('Settings', () => {
  test('the dialog shows every section on one screen, each under its heading', async () => {
    render(<Settings />);
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Canvas' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Database' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Validate' })).toBeVisible();
    expect(
      await screen.findByRole('spinbutton', { name: 'Lock timeout' }),
    ).toBeVisible();
  });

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
  test('picking when tables turn compact keeps it', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const compact = screen.getByRole('combobox', { name: 'Compact tables' });
    expect(compact).toHaveTextContent('Below 70%');

    await user.click(compact);
    await user.click(await screen.findByRole('option', { name: 'Never' }));

    expect(settingsStore.getState().compactZoom).toBe(0);
    expect(localStorage.getItem('pgsketch-settings')).toContain(
      '"compactZoom":0',
    );
  });
  test('picking how often to check for changes saves it in the main process', async () => {
    const saved: DatabaseSettings[] = [];
    installFakeApi({
      'settings.getValidate': () => DEFAULT_VALIDATE_SETTINGS,
      'settings.getDatabase': () => DEFAULT_DATABASE_SETTINGS,
      'settings.putDatabase': (input) => {
        saved.push(input);
      },
    });
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    const poll = await screen.findByRole('combobox', {
      name: 'Check for changes',
    });
    expect(poll).toHaveTextContent('Every 3 s');

    await user.click(poll);
    await user.click(await screen.findByRole('option', { name: 'Never' }));

    expect(saved).toEqual([{ pollSeconds: 0 }]);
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
