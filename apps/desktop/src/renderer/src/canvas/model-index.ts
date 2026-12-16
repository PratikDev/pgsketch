import {
  groupBy,
  type Column,
  type Constraint,
  type Id,
  type Index,
  type SchemaModel,
  type UnmodeledObject,
} from '@pgsketch/core';

/** What belongs to what in a model, so that drawing a table does not search through all the others. */
export interface ModelIndex {
  /** In the order the rows are drawn. */
  columnsByTable: Map<Id, Column[]>;
  constraintsByTable: Map<Id, Constraint[]>;
  indexesByTable: Map<Id, Index[]>;
  /** What depends on each table; one object can depend on several. */
  unmodeledByTable: Map<Id, UnmodeledObject[]>;
  /** The columns that the foreign keys of a column point at. */
  targetsByColumn: Map<Id, Id[]>;
}

function indexModel(model: SchemaModel): ModelIndex {
  const constraints = Object.values(model.constraints);
  const columnsByTable = groupBy(Object.values(model.columns), (c) => [
    c.tableId,
  ]);
  for (const columns of columnsByTable.values())
    columns.sort((a, b) => a.position - b.position);

  const targetsByColumn = new Map<Id, Id[]>();
  for (const key of constraints) {
    if (key.kind !== 'fk') continue;
    key.columnIds.forEach((id, i) => {
      const target = key.refColumnIds[i];
      if (target === undefined) return;
      const targets = targetsByColumn.get(id);
      if (targets) targets.push(target);
      else targetsByColumn.set(id, [target]);
    });
  }

  return {
    columnsByTable,
    constraintsByTable: groupBy(constraints, (c) => [c.tableId]),
    indexesByTable: groupBy(Object.values(model.indexes), (i) => [i.tableId]),
    unmodeledByTable: groupBy(
      Object.values(model.unmodeled),
      (u) => new Set(u.tableIds),
    ),
    targetsByColumn,
  };
}

// An edit makes a new model, so one seen before has not changed.
const cache = new WeakMap<SchemaModel, ModelIndex>();

/** The index of a model, made once however many tables ask for it. */
export function modelIndex(model: SchemaModel): ModelIndex {
  let index = cache.get(model);
  if (!index) cache.set(model, (index = indexModel(model)));
  return index;
}
