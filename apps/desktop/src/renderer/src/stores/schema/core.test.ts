import { describe, expect, test } from 'vitest';
import { fixtureModel } from '@/test-model';
import { createSchemaStore } from '.';
import { HISTORY_LIMIT } from './core';

const casts = { categories: {}, domains: {}, casts: {} };

describe('the core slice', () => {
  test('starts empty, not stale and at version 0', () => {
    const s = createSchemaStore().getState();
    expect(s.baseline.tables).toEqual({});
    expect(s.desired.tables).toEqual({});
    expect(s.casts).toBeNull();
    expect(s.loadedFingerprint).toBeNull();
    expect([s.stale, s.version]).toEqual([false, 0]);
  });

  test('load sets the baseline, the same model as desired, the cast data and the fingerprint', () => {
    const store = createSchemaStore();
    store.getState().load({ model: fixtureModel, casts, fingerprint: 'f1' });
    const s = store.getState();
    expect(s.baseline).toBe(fixtureModel);
    expect(s.desired).toBe(fixtureModel);
    expect(s.casts).toBe(casts);
    expect(s.loadedFingerprint).toBe('f1');
  });

  test('loading again drops the edits, the stale flag and the version', () => {
    const store = createSchemaStore();
    const { load, edit, markStale } = store.getState();
    load({ model: fixtureModel, casts, fingerprint: 'f1' });
    edit((d) => delete d.tables['t:10']);
    markStale();
    expect(store.getState()).toMatchObject({ stale: true, version: 1 });
    store.getState().load({ model: fixtureModel, casts, fingerprint: 'f2' });
    expect(store.getState()).toMatchObject({
      stale: false,
      version: 0,
      loadedFingerprint: 'f2',
    });
    expect(store.getState().desired.tables['t:10']).toBeDefined();
  });

  test('an edit changes a copy: the old desired and the baseline are untouched, and the version counts it', () => {
    const store = createSchemaStore();
    store.getState().load({ model: fixtureModel, casts, fingerprint: 'f1' });
    const before = store.getState().desired;
    store.getState().edit((d) => (d.tables['t:10']!.name = 'people'));
    const s = store.getState();
    expect(s.desired).not.toBe(before);
    expect(s.desired.tables['t:10']!.name).toBe('people');
    expect(before.tables['t:10']!.name).toBe('users');
    expect(s.baseline.tables['t:10']!.name).toBe('users');
    expect(s.version).toBe(1);
    s.edit(() => undefined);
    expect(store.getState().version).toBe(2);
  });

  describe('undo and redo', () => {
    const loaded = () => {
      const store = createSchemaStore();
      store.getState().load({ model: fixtureModel, casts, fingerprint: 'f1' });
      return store;
    };
    const rename = (store: ReturnType<typeof loaded>, name: string) =>
      store.getState().edit((d) => (d.tables['t:10']!.name = name));
    const name = (store: ReturnType<typeof loaded>) =>
      store.getState().desired.tables['t:10']!.name;

    test('undo puts back each edit in turn, and redo makes them again, counting each as a version', () => {
      const store = loaded();
      rename(store, 'a');
      rename(store, 'b');
      store.getState().undo();
      expect(name(store)).toBe('a');
      store.getState().undo();
      expect(store.getState().desired).toBe(fixtureModel);
      store.getState().redo();
      store.getState().redo();
      expect(name(store)).toBe('b');
      expect(store.getState().version).toBe(6);
    });

    test('with nothing to undo or redo, nothing changes', () => {
      const store = loaded();
      store.getState().undo();
      store.getState().redo();
      expect(store.getState()).toMatchObject({
        desired: fixtureModel,
        version: 0,
      });
    });

    test('a new edit after an undo takes away what could be redone', () => {
      const store = loaded();
      rename(store, 'a');
      store.getState().undo();
      rename(store, 'c');
      store.getState().redo();
      expect(name(store)).toBe('c');
      expect(store.getState().future).toEqual([]);
    });

    test('an edit that changes nothing is not recorded', () => {
      const store = loaded();
      store.getState().edit(() => undefined);
      expect(store.getState().past).toEqual([]);
    });

    test(`only the last ${HISTORY_LIMIT} edits are kept`, () => {
      const store = loaded();
      for (let i = 0; i <= HISTORY_LIMIT; i++) rename(store, `n${i}`);
      expect(store.getState().past).toHaveLength(HISTORY_LIMIT);
      for (let i = 0; i < HISTORY_LIMIT; i++) store.getState().undo();
      expect(name(store)).toBe('n0');
    });

    test('loading, adopting or restoring a schema forgets the history', () => {
      const store = loaded();
      const forgets = (take: () => void) => {
        rename(store, 'a');
        store.getState().undo();
        rename(store, 'b');
        take();
        expect(store.getState()).toMatchObject({ past: [], future: [] });
      };
      forgets(() =>
        store
          .getState()
          .load({ model: fixtureModel, casts, fingerprint: 'f2' }),
      );
      forgets(() =>
        store
          .getState()
          .adopt({ model: fixtureModel, casts, fingerprint: 'f3' }),
      );
      forgets(() => store.getState().restore(fixtureModel));
    });
  });

  test('markStale only sets the flag', () => {
    const store = createSchemaStore();
    store.getState().load({ model: fixtureModel, casts, fingerprint: 'f1' });
    store.getState().markStale();
    expect(store.getState()).toMatchObject({ stale: true, version: 0 });
  });
});
