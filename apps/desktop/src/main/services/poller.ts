export interface Poller {
  /** The fingerprint a load has just read: the next reading is compared with this one. */
  seen(fingerprint: string): void;
  /** Starts the wait again with the interval as it is now, after the setting has changed. */
  reschedule(): void;
  stop(): void;
}

/**
 * Reads the fingerprint of the database every `intervalMs()` and calls `onChange` once for each
 * change from the one before it, or from the one a load has `seen` since. The first reading is made
 * after `intervalMs` too, so a schema that is being loaded doesn't wait for it; it is only
 * remembered if no load has been seen by then. An interval of 0 reads nothing until `reschedule`
 * finds another. Readings never overlap: the next waits until the
 * last has finished. A reading that fails is skipped, so one slow or
 * broken moment doesn't end the polling; a broken connection is the session's business.
 *
 * This only decides when to look. Whether a draft or a SQL script still fits the database is
 * decided by comparing fingerprints at the time, never by what the poller has seen.
 */
export function startPoller(
  read: () => Promise<string>,
  onChange: () => void,
  intervalMs: () => number,
): Poller {
  let stopped = false;
  let reading = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: string | undefined;

  const next = (): void => {
    clearTimeout(timer);
    const ms = intervalMs();
    if (ms <= 0) return;
    timer = setTimeout(() => void check(), ms);
    // a poller must not keep the app from quitting
    timer.unref();
  };

  const check = async (): Promise<void> => {
    reading = true;
    try {
      const now = await read();
      if (stopped) return;
      if (last !== undefined && now !== last) onChange();
      last = now;
    } catch {
      // skipped: the next one will try again
    }
    reading = false;
    if (!stopped) next();
  };

  next();

  return {
    seen(fingerprint) {
      last = fingerprint;
    },
    reschedule() {
      // a reading under way schedules the next one itself when it ends
      if (!stopped && !reading) next();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
