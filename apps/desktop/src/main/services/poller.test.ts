import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { startPoller } from './poller';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A fingerprint that is whatever the test says it is, and a record of how often it was read. */
function setup(interval = 1000) {
  const every = { ms: interval };
  const state = { value: 'a', reads: 0, fail: false };
  const onChange = vi.fn();
  const poller = startPoller(
    async () => {
      state.reads++;
      if (state.fail) throw new Error('broken');
      return state.value;
    },
    onChange,
    () => every.ms,
  );
  return { state, onChange, poller, every };
}
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('startPoller', () => {
  test('reads nothing at the start, and says nothing about the first reading', async () => {
    const { state, onChange, poller } = setup();
    await tick(999);
    expect(state.reads).toBe(0);
    await tick(1);
    expect(state.reads).toBe(1);
    expect(onChange).not.toHaveBeenCalled();
    poller.stop();
  });

  test('a change between the load and the first reading is seen', async () => {
    const { state, onChange, poller } = setup();
    poller.seen('a');
    state.value = 'b';
    await tick(1000);
    expect(onChange).toHaveBeenCalledTimes(1);
    poller.stop();
  });

  test('a change that a later load has read already is not told again', async () => {
    const { state, onChange, poller } = setup();
    await tick(1000);
    state.value = 'b';
    poller.seen('b');
    await tick(2000);
    expect(onChange).not.toHaveBeenCalled();
    poller.stop();
  });

  test('reads again after each interval, and says nothing while it stays the same', async () => {
    const { state, onChange, poller } = setup();
    await tick(3500);
    expect(state.reads).toBe(3);
    expect(onChange).not.toHaveBeenCalled();
    poller.stop();
  });

  test('says so once for a change, and not again for the same one', async () => {
    const { state, onChange, poller } = setup();
    await tick(1000);
    state.value = 'b';
    await tick(1000);
    expect(onChange).toHaveBeenCalledTimes(1);
    await tick(5000);
    expect(onChange).toHaveBeenCalledTimes(1);
    state.value = 'c';
    await tick(1000);
    expect(onChange).toHaveBeenCalledTimes(2);
    poller.stop();
  });

  test('a change and back between two readings is not seen', async () => {
    const { state, onChange, poller } = setup();
    await tick(500);
    state.value = 'b';
    state.value = 'a';
    await tick(2000);
    expect(onChange).not.toHaveBeenCalled();
    poller.stop();
  });

  test('a reading that fails is skipped, the polling goes on, and the change after it is seen', async () => {
    const { state, onChange, poller } = setup();
    await tick(1000);
    state.fail = true;
    await tick(3000);
    expect(onChange).not.toHaveBeenCalled();
    state.fail = false;
    state.value = 'b';
    await tick(1000);
    expect(onChange).toHaveBeenCalledTimes(1);
    poller.stop();
  });

  test('never reads twice at once: the next one waits for the last', async () => {
    let running = 0;
    let most = 0;
    const poller = startPoller(
      async () => {
        most = Math.max(most, ++running);
        await new Promise((r) => setTimeout(r, 2500));
        running--;
        return 'a';
      },
      vi.fn(),
      () => 1000,
    );
    await tick(20_000);
    expect(most).toBe(1);
    poller.stop();
  });

  test('stops: no more readings, and a reading in progress is not acted on', async () => {
    const { state, onChange, poller } = setup();
    await tick(1000);
    const reads = state.reads;
    state.value = 'b';
    poller.stop();
    await tick(10_000);
    expect(state.reads).toBe(reads);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('an interval of 0 reads nothing, until a reschedule finds another', async () => {
    const { state, poller, every } = setup();
    every.ms = 0;
    await tick(1000);
    expect(state.reads).toBe(1);
    await tick(10_000);
    expect(state.reads).toBe(1);
    every.ms = 500;
    poller.reschedule();
    await tick(500);
    expect(state.reads).toBe(2);
    poller.stop();
  });

  test('a reschedule starts the wait again with the new interval', async () => {
    const { state, poller, every } = setup(60_000);
    await tick(30_000);
    every.ms = 1000;
    poller.reschedule();
    await tick(1000);
    expect(state.reads).toBe(1);
    poller.stop();
  });

  test('a reschedule during a reading leaves the next one to it', async () => {
    let finish: (fingerprint: string) => void = () => undefined;
    let reads = 0;
    const poller = startPoller(
      () => {
        reads++;
        return new Promise<string>((resolve) => (finish = resolve));
      },
      vi.fn(),
      () => 1000,
    );
    await tick(1000);
    poller.reschedule();
    finish('a');
    await tick(1000);
    // one reading after the first, not two
    expect(reads).toBe(2);
    poller.stop();
  });
});
