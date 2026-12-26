import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { messageOf } from '@/lib/errors';

/**
 * Settings the main process keeps, such as Validate's: `null` until they are read, saved on every
 * change. `name` is how the error messages call them.
 */
export function useMainSettings<T>(
  name: string,
  get: () => Promise<T>,
  put: (settings: T) => Promise<void>,
) {
  const [settings, setSettings] = useState<T | null>(null);

  useEffect(() => {
    get()
      .then(setSettings)
      .catch((error: unknown) =>
        toast.error(`Couldn't read the ${name} settings: ${messageOf(error)}`),
      );
    // `get` is one of `api`'s, the same on every render: this reads once, when the panel opens
  }, [name, get]);

  const save = (next: T) => {
    setSettings(next);
    put(next).catch((error: unknown) =>
      toast.error(`Couldn't save the ${name} settings: ${messageOf(error)}`),
    );
  };

  return { settings, save };
}
