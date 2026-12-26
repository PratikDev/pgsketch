import { describe, expect, test, vi } from 'vitest';
import {
  DEFAULT_DATABASE_SETTINGS,
  DEFAULT_VALIDATE_SETTINGS,
} from '../../shared/ipc-contract';
import { fakeIpc } from './fake-ipc';
import { registerSettings } from './settings';
import { createNormalizer } from '../services/normalizer';
import { fakePoller, fakeServerConnection, testDeps } from './test-deps';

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

describe('the Database settings channels', () => {
  test('give what was saved, and the defaults when what is saved is not valid', async () => {
    const { ipc, deps } = setup();
    await ipc.invoke('settings.putDatabase', { pollSeconds: 30 });
    expect(await ipc.invoke('settings.getDatabase')).toEqual({
      pollSeconds: 30,
    });
    deps.settings.set('database', { pollSeconds: 5 });
    expect(await ipc.invoke('settings.getDatabase')).toEqual(
      DEFAULT_DATABASE_SETTINGS,
    );
  });

  test('a saved interval reaches the open database at once', async () => {
    const { ipc, deps } = setup();
    const poller = fakePoller();
    await deps.session.replace({
      connection: fakeServerConnection(),
      normalizer: createNormalizer(() => Promise.reject(new Error('unused'))),
      validator: { validate: vi.fn() },
      poller,
      info: {
        serverVersion: '16',
        database: 'x',
        host: 'h',
        hostKind: 'local',
        dbKey: 'k',
        saved: null,
      },
    });
    await ipc.invoke('settings.putDatabase', { pollSeconds: 60 });
    expect(poller.reschedule).toHaveBeenCalledTimes(1);
  });
});
