import {
  DEFAULT_VALIDATE_SETTINGS,
  validateSettingsSchema,
  type ValidateSettings,
} from '../../shared/ipc-contract';
import type { SettingsRepo } from '../store/settings';
import type { IpcDeps } from './deps';
import { registerIpc, type IpcRegistry } from './register';

const VALIDATE = 'validate';

/** The saved Validate settings, or the defaults when none are saved (or what is saved is not valid). */
export const validateSettings = (settings: SettingsRepo): ValidateSettings =>
  settings.get(VALIDATE, validateSettingsSchema) ?? DEFAULT_VALIDATE_SETTINGS;

export function registerSettings(ipc: IpcRegistry, { settings }: IpcDeps) {
  registerIpc(ipc, 'settings.getValidate', () => validateSettings(settings));
  registerIpc(ipc, 'settings.putValidate', (input) =>
    settings.set(VALIDATE, input),
  );
}
