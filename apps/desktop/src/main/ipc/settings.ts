import {
  databaseSettingsSchema,
  DEFAULT_DATABASE_SETTINGS,
  DEFAULT_VALIDATE_SETTINGS,
  validateSettingsSchema,
  type DatabaseSettings,
  type ValidateSettings,
} from '../../shared/ipc-contract';
import type { SettingsRepo } from '../store/settings';
import type { IpcDeps } from './deps';
import { registerIpc, type IpcRegistry } from './register';

const VALIDATE = 'validate';
const DATABASE = 'database';

/** The saved Validate settings, or the defaults when none are saved (or what is saved is not valid). */
export const validateSettings = (settings: SettingsRepo): ValidateSettings =>
  settings.get(VALIDATE, validateSettingsSchema) ?? DEFAULT_VALIDATE_SETTINGS;

/** The saved Database settings, or the defaults, as for Validate. */
export const databaseSettings = (settings: SettingsRepo): DatabaseSettings =>
  settings.get(DATABASE, databaseSettingsSchema) ?? DEFAULT_DATABASE_SETTINGS;

export function registerSettings(
  ipc: IpcRegistry,
  { settings, session }: IpcDeps,
) {
  registerIpc(ipc, 'settings.getValidate', () => validateSettings(settings));
  registerIpc(ipc, 'settings.putValidate', (input) =>
    settings.set(VALIDATE, input),
  );
  registerIpc(ipc, 'settings.getDatabase', () => databaseSettings(settings));
  registerIpc(ipc, 'settings.putDatabase', (input) => {
    settings.set(DATABASE, input);
    session.current()?.poller.reschedule();
  });
}
