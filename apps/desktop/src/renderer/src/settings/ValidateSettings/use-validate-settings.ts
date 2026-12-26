import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/api';
import { messageOf } from '@/lib/errors';
import type { ValidateSettings } from '../../../../shared/ipc-contract';

/** The Validate settings the main process keeps: `null` until they are read, saved on every change. */
export function useValidateSettings() {
  const [settings, setSettings] = useState<ValidateSettings | null>(null);

  useEffect(() => {
    api.settings
      .getValidate()
      .then(setSettings)
      .catch((error: unknown) =>
        toast.error(`Couldn't read the Validate settings: ${messageOf(error)}`),
      );
  }, []);

  const save = (next: ValidateSettings) => {
    setSettings(next);
    api.settings
      .putValidate(next)
      .catch((error: unknown) =>
        toast.error(`Couldn't save the Validate settings: ${messageOf(error)}`),
      );
  };

  return { settings, save };
}
