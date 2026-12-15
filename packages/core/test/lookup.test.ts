import { expect, test } from 'vitest';
import type { Column, SchemaModel } from '../src';
import { byTable, columnsByTable, groupedBy } from '../src';

test('groupedBy keeps the given order, and finds an object once under each of its ids', () => {
  const views = [
    { name: 'b', tableIds: ['t:1', 't:2'] },
    { name: 'a', tableIds: ['t:1', 't:1'] },
  ];
  const viewsOf = groupedBy(views, (v) => v.tableIds);
  expect(viewsOf('t:1').map((v) => v.name)).toEqual(['b', 'a']);
  expect(viewsOf('t:2').map((v) => v.name)).toEqual(['b']);
  expect(viewsOf('t:3')).toEqual([]);
});

const column = (id: string, tableId: string, position: number): Column => ({
  id,
  tableId,
  name: id,
  position,
  type: { name: 'text', isArray: false },
  notNull: false,
  default: null,
  identity: null,
  comment: null,
});

test('columnsByTable gives the columns of a table in table order, byTable as they are', () => {
  const columns = {
    c: column('c', 't:1', 3),
    a: column('a', 't:1', 1),
    other: column('other', 't:2', 2),
  };
  const model: SchemaModel = {
    schemas: {},
    tables: {},
    columns,
    constraints: {},
    indexes: {},
    enums: {},
    unmodeled: {},
  };
  expect(columnsByTable(model)('t:1').map((c) => c.id)).toEqual(['a', 'c']);
  expect(byTable(columns)('t:1').map((c) => c.id)).toEqual(['c', 'a']);
});
