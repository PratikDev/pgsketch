import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { installFakeApi } from '@/test-utils';
import {
  DEFAULT_VALIDATE_SETTINGS,
  type ValidateSettings as Settings,
} from '../../../../shared/ipc-contract';
import { ValidateSettings } from '.';

function setup() {
  const saved: Settings[] = [];
  installFakeApi({
    'settings.getValidate': () => DEFAULT_VALIDATE_SETTINGS,
    'settings.putValidate': (settings) => {
      saved.push(settings);
    },
  });
  render(<ValidateSettings />);
  return { saved };
}

describe('ValidateSettings', () => {
  test('shows the saved settings', async () => {
    setup();
    expect(
      await screen.findByRole('spinbutton', { name: 'Lock timeout' }),
    ).toHaveValue(3);
    expect(
      screen.getByRole('spinbutton', { name: 'Statement timeout' }),
    ).toHaveValue(30);
    expect(
      screen.getByRole('switch', {
        name: 'Ask before validating on a remote server',
      }),
    ).toBeChecked();
  });

  test('saves a valid timeout, and only says what it takes for one that is not', async () => {
    const { saved } = setup();
    const input = await screen.findByRole('spinbutton', {
      name: 'Statement timeout',
    });
    await userEvent.clear(input);
    expect(screen.getByText('Whole seconds from 1 to 3600.')).toBeVisible();
    await userEvent.type(input, '120');
    await waitFor(() =>
      expect(saved.at(-1)).toEqual({
        ...DEFAULT_VALIDATE_SETTINGS,
        statementTimeoutSeconds: 120,
      }),
    );
    expect(screen.queryByText(/Whole seconds/)).toBeNull();
    expect(saved.every((s) => s.statementTimeoutSeconds >= 1)).toBe(true);
  });

  test('turning off the question saves it', async () => {
    const { saved } = setup();
    await userEvent.click(
      await screen.findByRole('switch', {
        name: 'Ask before validating on a remote server',
      }),
    );
    await waitFor(() =>
      expect(saved.at(-1)).toEqual({
        ...DEFAULT_VALIDATE_SETTINGS,
        confirmRemote: false,
      }),
    );
  });
});
