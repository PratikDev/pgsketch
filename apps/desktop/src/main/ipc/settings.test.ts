import { describe, expect, test } from 'vitest';
import { DEFAULT_VALIDATE_SETTINGS } from '../../shared/ipc-contract';
import { fakeIpc } from './fake-ipc';
import { registerSettings } from './settings';
import { testDeps } from './test-deps';

function setup() {
  const { deps } = testDeps();
  const ipc = fakeIpc();
  registerSettings(ipc, deps);
  return { deps, ipc };
}

describe('the Validate settings channels', () => {
  test('give the defaults until something is saved, then what was saved', async () => {
    const { ipc } = setup();
    expect(await ipc.invoke('settings.getValidate')).toEqual(
      DEFAULT_VALIDATE_SETTINGS,
    );
    const changed = {
      lockTimeoutSeconds: 10,
      statementTimeoutSeconds: 120,
      confirmRemote: false,
    };
    await ipc.invoke('settings.putValidate', changed);
    expect(await ipc.invoke('settings.getValidate')).toEqual(changed);
  });

  test('refuse a timeout of zero, which Postgres would take as no timeout', async () => {
    const { ipc } = setup();
    await expect(
      ipc.invoke('settings.putValidate', {
        ...DEFAULT_VALIDATE_SETTINGS,
        statementTimeoutSeconds: 0,
      }),
    ).rejects.toThrow();
    expect(await ipc.invoke('settings.getValidate')).toEqual(
      DEFAULT_VALIDATE_SETTINGS,
    );
  });

  test('fall back to the defaults when what is saved is no longer valid', async () => {
    const { ipc, deps } = setup();
    deps.settings.set('validate', { lockTimeoutSeconds: 'soon' });
    expect(await ipc.invoke('settings.getValidate')).toEqual(
      DEFAULT_VALIDATE_SETTINGS,
    );
  });
});
