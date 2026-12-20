import type { CastData, Introspection, SchemaModel } from '@pgsketch/core';
import { produce } from 'immer';
import type { StateCreator } from 'zustand';
import type { SchemaStore } from '.';

export const emptyModel = (): SchemaModel => ({
  schemas: {},
  tables: {},
  columns: {},
  constraints: {},
  indexes: {},
  enums: {},
  unmodeled: {},
});

export interface CoreSlice {
  /** Exactly what was loaded. */
  baseline: SchemaModel;
  /**
   * The baseline with the user's edits; the diff is always `diff(baseline, desired)`. Until the first
   * edit it is the baseline itself, so it must only be changed through `edit`.
   */
  desired: SchemaModel;
  casts: CastData | null;
  /** The fingerprint of `baseline`, from the snapshot it was read in. */
  loadedFingerprint: string | null;
  /** The database changed outside the app since this was loaded. */
  stale: boolean;
  /** Counts every edit of `desired`, so a handler that started earlier can tell it has moved. */
  version: number;
  /** Replaces everything with a freshly loaded schema and no edits. */
  load: (introspection: Introspection) => void;
  /** Takes a schema read later as the loaded one, and the edits are gone: they are in it, or nobody wants them. */
  adopt: (introspection: Introspection) => void;
  /** Puts the edits of an earlier session back on the loaded schema. */
  restore: (desired: SchemaModel) => void;
  markStale: () => void;
  /** The database is as it was loaded again, so the edits fit it. */
  clearStale: () => void;
  /**
   * Changes a copy of `desired` and makes it the new one. A copy per edit keeps every model the
   * store has handed out unchanged, which the memoized diff relies on. Only what `change` touches
   * is copied: the rest stays the same objects, so the canvas can tell what is unchanged.
   */
  edit: (change: (desired: SchemaModel) => void) => void;
  /** What `desired` was before each edit, oldest first; at most `HISTORY_LIMIT`. */
  past: SchemaModel[];
  /** What was undone, the next to redo last. A new edit empties it. */
  future: SchemaModel[];
  /** Puts `desired` back as it was before the last edit, if there was one. */
  undo: () => void;
  /** Makes the last undone edit again, if there is one. */
  redo: () => void;
}

/** How many edits can be undone. */
export const HISTORY_LIMIT = 100;

type History = Pick<CoreSlice, 'desired' | 'past' | 'future' | 'version'>;

/** Takes the last model off one stack as `desired`, and puts the one it replaces on the other. */
function step(
  s: History,
  from: 'past' | 'future',
  to: 'past' | 'future',
): Partial<History> {
  const model = s[from].at(-1);
  if (!model) return {};
  return {
    desired: model,
    [from]: s[from].slice(0, -1),
    [to]: [...s[to], s.desired],
    version: s.version + 1,
  };
}

export const createCoreSlice: StateCreator<SchemaStore, [], [], CoreSlice> = (
  set,
  get,
) => ({
  baseline: emptyModel(),
  desired: emptyModel(),
  casts: null,
  loadedFingerprint: null,
  stale: false,
  version: 0,
  load: ({ model, casts, fingerprint }) =>
    set({
      baseline: model,
      desired: model,
      casts,
      loadedFingerprint: fingerprint,
      stale: false,
      version: 0,
      past: [],
      future: [],
    }),
  // the history is of edits to the loaded schema, so a schema taken in its place starts a new one
  restore: (desired) =>
    set((s) => ({ desired, version: s.version + 1, past: [], future: [] })),
  adopt: ({ model, casts, fingerprint }) =>
    set((s) => ({
      baseline: model,
      desired: model,
      casts,
      loadedFingerprint: fingerprint,
      stale: false,
      version: s.version + 1,
      past: [],
      future: [],
    })),
  markStale: () => set({ stale: true }),
  clearStale: () => set({ stale: false }),
  edit: (change) => {
    const desired = produce(get().desired, (draft) => {
      change(draft);
    });
    set((s) => ({
      desired,
      version: s.version + 1,
      // an edit that changed nothing is nothing to undo
      ...(desired !== s.desired && {
        past: [...s.past, s.desired].slice(-HISTORY_LIMIT),
        future: [],
      }),
    }));
  },
  past: [],
  future: [],
  undo: () => set((s) => step(s, 'past', 'future')),
  redo: () => set((s) => step(s, 'future', 'past')),
});
