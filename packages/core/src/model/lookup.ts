import type { Column, Id, SchemaModel, UnmodeledKind } from './types';

/**
 * Looks up the objects that belong to an id, in the order they are given. Whatever asks this for
 * every table makes the lookup once: going over all the objects again for each table takes time
 * that grows with the square of the schema.
 */
export function groupedBy<T>(
  objects: T[],
  idsOf: (object: T) => Id[],
): (id: Id) => T[] {
  const groups = new Map<Id, T[]>();
  for (const object of objects) {
    for (const id of new Set(idsOf(object))) {
      const group = groups.get(id);
      if (group) group.push(object);
      else groups.set(id, [object]);
    }
  }
  return (id) => groups.get(id) ?? [];
}

/** The constraints or indexes of each table. */
export const byTable = <T extends { tableId: Id }>(
  objects: Record<Id, T>,
): ((tableId: Id) => T[]) =>
  groupedBy(Object.values(objects), (o) => [o.tableId]);

/** The columns of each table, in table order. */
export const columnsByTable = (
  model: SchemaModel,
): ((tableId: Id) => Column[]) =>
  groupedBy(
    Object.values(model.columns).sort((a, b) => a.position - b.position),
    (c) => [c.tableId],
  );

/** Two lists of ids that are equal, in the same order. */
export const sameIds = (a: Id[], b: Id[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/** Two lists of ids with the same members, in any order. */
export const sameSet = (a: Id[], b: Id[]): boolean =>
  a.length === b.length && a.every((id) => b.includes(id));

export interface RelationEntry {
  id: Id;
  name: string;
  /** The schema whose relation namespace the name is in. */
  scope: Id;
}

const UNMODELED_RELATIONS: UnmodeledKind[] = [
  'view',
  'materialized-view',
  'foreign-table',
  'sequence',
];

/**
 * Everything that takes a name in a schema's relation namespace: tables, indexes, views and
 * sequences, and the PK, unique and exclusion constraints, which create an index named after them.
 */
export function relationEntries(model: SchemaModel): RelationEntry[] {
  const schemaOf = (tableId: Id) => model.tables[tableId]?.schemaId;
  const entries: RelationEntry[] = Object.values(model.tables).map((t) => ({
    id: t.id,
    name: t.name,
    scope: t.schemaId,
  }));
  for (const i of Object.values(model.indexes)) {
    const scope = schemaOf(i.tableId);
    if (scope) entries.push({ id: i.id, name: i.name, scope });
  }
  for (const c of Object.values(model.constraints)) {
    const scope = schemaOf(c.tableId);
    if (
      scope &&
      (c.kind === 'pk' || c.kind === 'unique' || c.kind === 'exclusion')
    ) {
      entries.push({ id: c.id, name: c.name, scope });
    }
  }
  for (const u of Object.values(model.unmodeled)) {
    if (u.schemaId && UNMODELED_RELATIONS.includes(u.kind))
      entries.push({ id: u.id, name: u.name, scope: u.schemaId });
  }
  return entries;
}
