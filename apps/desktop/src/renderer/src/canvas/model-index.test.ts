import { describe, expect, test } from 'vitest';
import { fixtureModel } from '@/test-model';
import { modelIndex } from './model-index';

describe('modelIndex', () => {
  test('puts the columns of a table in the order of their positions', () => {
    const model = structuredClone(fixtureModel);
    model.columns['c:20:1']!.position = 99;
    const columns = modelIndex(model).columnsByTable.get('t:20')!;
    expect(columns.at(-1)!.id).toBe('c:20:1');
    expect(columns.every((c) => c.tableId === 't:20')).toBe(true);
  });

  test('lists an object that depends on two tables under both', () => {
    const model = structuredClone(fixtureModel);
    model.unmodeled['u:two'] = {
      id: 'u:two',
      kind: 'view',
      schemaId: 's:2',
      name: 'both',
      ownerTableId: null,
      tableIds: ['t:10', 't:20'],
      columnIds: [],
    };
    const { unmodeledByTable } = modelIndex(model);
    for (const table of ['t:10', 't:20'])
      expect(unmodeledByTable.get(table)!.map((u) => u.id)).toContain('u:two');
  });

  test('is made once for a model, and anew for an edited one', () => {
    expect(modelIndex(fixtureModel)).toBe(modelIndex(fixtureModel));
    expect(modelIndex({ ...fixtureModel })).not.toBe(modelIndex(fixtureModel));
  });
});
