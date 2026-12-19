import type { Id } from '@pgsketch/core';
import { expect, test, vi } from 'vitest';
import { derived } from '@/stores/derived';
import { createSchemaStore } from '@/stores/schema';
import { fixtureModel } from '@/test-model';
import { tableViews, unionOf } from './model-view';

const casts = { categories: {}, domains: {}, casts: {} };

test('a view that is used again is the one that would be made anew, after any edit', async () => {
  // a second copy of the module, with views of its own, to make each view anew
  vi.resetModules();
  const fresh = await import('./model-view');
  expect(fresh.tableViews).not.toBe(tableViews);
  const store = createSchemaStore();
  store.getState().load({ model: fixtureModel, casts, fingerprint: 'f' });
  // the same steps on every run: a small linear congruential generator
  let seed = 7;
  const next = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed % n;
  };
  const pick = <T>(items: T[]): T => items[next(items.length)]!;
  const ids = (record: Record<Id, unknown>) => Object.keys(record);
  const targets = (s: ReturnType<typeof store.getState>) => {
    const keys = Object.values(s.desired.constraints).flatMap((c) =>
      c.kind === 'fk' ? [c] : [],
    );
    return {
      columns: keys.flatMap((k) => k.refColumnIds),
      tables: keys.map((k) => k.refTableId),
    };
  };

  const steps: ((s: ReturnType<typeof store.getState>) => unknown)[] = [
    (s) => s.renameColumn(pick(ids(s.desired.columns)), `c${next(99)}`),
    (s) => s.setNotNull(pick(ids(s.desired.columns)), next(2) === 0),
    (s) => s.setPrimaryKey(pick(ids(s.desired.columns)), next(2) === 0),
    (s) => s.setUnique(pick(ids(s.desired.columns)), next(2) === 0),
    (s) => s.setColumnComment(pick(ids(s.desired.columns)), `note ${next(9)}`),
    (s) => s.removeColumn(pick(ids(s.desired.columns))),
    (s) => s.restoreColumn(pick(ids(s.baseline.columns))),
    (s) => s.addColumn(pick(ids(s.desired.tables))),
    (s) => s.renameTable(pick(ids(s.desired.tables)), `t${next(99)}`),
    (s) => s.setTableComment(pick(ids(s.desired.tables)), `about ${next(9)}`),
    (s) => s.removeTable(pick(ids(s.desired.tables))),
    (s) => s.restoreTable(pick(ids(s.baseline.tables))),
    (s) => s.renameSchema(pick(ids(s.desired.schemas)), `s${next(99)}`),
    (s) => {
      const from = s.desired.columns[pick(ids(s.desired.columns))]!;
      const to = s.desired.columns[pick(ids(s.desired.columns))]!;
      return s.addForeignKey({
        tableId: from.tableId,
        columnIds: [from.id],
        refTableId: to.tableId,
        refColumnIds: [to.id],
      });
    },
    (s) => {
      const column = s.desired.columns[pick(ids(s.desired.columns))]!;
      return s.addIndex(column.tableId, [column.id]);
    },
    (s) => s.removeConstraint(pick(ids(s.desired.constraints))),
    (s) => s.restoreConstraint(pick(ids(s.baseline.constraints))),
    (s) => s.removeIndex(pick(ids(s.desired.indexes))),
    // what other tables show: the columns and tables their foreign keys point at
    (s) => s.renameColumn(pick(targets(s).columns), `c${next(99)}`),
    (s) => s.renameTable(pick(targets(s).tables), `t${next(99)}`),
    (s) => s.renameIndex(pick(ids(s.desired.indexes)), `i${next(99)}`),
    // an error on a table that another one's edit makes: two tables of one name
    (s) =>
      s.renameTable(
        pick(ids(s.desired.tables)),
        s.desired.tables[pick(ids(s.desired.tables))]!.name,
      ),
  ];

  for (let i = 0; i < 400; i++) {
    // a few edits at a time, so that most tables are as they were loaded and their views are used again
    if (i % 4 === 0)
      store.getState().load({ model: fixtureModel, casts, fingerprint: 'f' });
    pick(steps)(store.getState());
    const { baseline, desired } = store.getState();
    const { statuses, errors, named } = derived(baseline, desired);
    const views = tableViews(unionOf(baseline, desired), {
      statuses,
      errors,
      named,
    });
    // a copy of everything shares no object with what was seen before, so nothing is used again
    const made = fresh.tableViews(
      structuredClone(unionOf(baseline, desired)),
      structuredClone({ statuses, errors, named }),
    );
    expect(views).toEqual(made);
  }
});
