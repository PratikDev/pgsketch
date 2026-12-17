import type { Column, Id, PgType, SchemaModel } from '@pgsketch/core';
import { footerOf, type FooterView } from './footer-view';
import { modelIndex } from './model-index';
import { stateOf, type ObjectState, type StateSources } from './object-state';

/**
 * Everything the canvas draws: the loaded schema and the edited one together. What the user
 * removed is still in the loaded schema, so it stays on the canvas (struck through, restorable);
 * what was edited or added comes from the edited one.
 */
export function unionOf(
  baseline: SchemaModel,
  desired: SchemaModel,
): SchemaModel {
  // with no edits they are one model, and what is remembered for it is of use here too
  if (baseline === desired) return baseline;
  return {
    schemas: { ...baseline.schemas, ...desired.schemas },
    tables: { ...baseline.tables, ...desired.tables },
    columns: { ...baseline.columns, ...desired.columns },
    constraints: { ...baseline.constraints, ...desired.constraints },
    indexes: { ...baseline.indexes, ...desired.indexes },
    enums: { ...baseline.enums, ...desired.enums },
    unmodeled: { ...baseline.unmodeled, ...desired.unmodeled },
  };
}

export type ColumnView = {
  id: Id;
  tableId: Id;
  name: string;
  type: string;
  /** The type itself, which `type` is the label of. */
  pgType: PgType;
  primaryKey: boolean;
  notNull: boolean;
  identity: boolean;
  /** The only column of a unique constraint. */
  unique: boolean;
  /** The default as SQL, without `=`. */
  default: string | null;
  /** The columns its foreign keys point at, like `users.id`. */
  references: string[];
  comment: string | null;
  state: ObjectState;
};

export type TableView = {
  id: Id;
  schemaId: Id;
  schema: string;
  name: string;
  columns: ColumnView[];
  comment: string | null;
  footer: FooterView;
  state: ObjectState;
};

/** A type as people write it: no quotes, no schema for `public`. */
export function typeLabel(type: PgType): string {
  const name =
    type.schema === undefined || type.schema === 'public'
      ? type.name
      : `${type.schema}.${type.name}`;
  const params = type.params?.length ? `(${type.params.join(',')})` : '';
  return `${name}${params}${type.isArray ? '[]' : ''}`;
}

/** `table.column`, with the schema in front when it isn't the one the foreign key is in. */
function targetOf(model: SchemaModel, fromSchema: Id, columnId: Id): string {
  const column = model.columns[columnId];
  const table = column && model.tables[column.tableId];
  if (!column || !table) return columnId;
  const schema = model.schemas[table.schemaId];
  const prefix =
    table.schemaId === fromSchema || !schema ? '' : `${schema.name}.`;
  return `${prefix}${table.name}.${column.name}`;
}

type Input = object | string | boolean | null | undefined;

/**
 * Everything the view of a table is made from: the objects of the models it reads (an edit
 * copies only those it changes) and what the diff and the validation say about them. When none
 * of them changed, neither did the view. What `tableViews` and `footerOf` read must be here.
 */
function inputsOf(
  model: SchemaModel,
  tableId: Id,
  sources: StateSources | undefined,
): Input[] {
  const {
    columnsByTable,
    constraintsByTable,
    indexesByTable,
    unmodeledByTable,
    targetsByColumn,
  } = modelIndex(model);
  const table = model.tables[tableId];
  const inputs: Input[] = [];
  const add = (id: Id, object: Input) => {
    const { status, error } = stateOf(id, undefined, sources);
    inputs.push(object, status, error);
  };
  add(tableId, table);
  inputs.push(table && model.schemas[table.schemaId]);
  for (const column of columnsByTable.get(tableId) ?? []) {
    add(column.id, column);
    for (const target of targetsByColumn.get(column.id) ?? []) {
      const to = model.columns[target];
      const toTable = to && model.tables[to.tableId];
      inputs.push(to, toTable, toTable && model.schemas[toTable.schemaId]);
    }
  }
  for (const index of indexesByTable.get(tableId) ?? []) {
    add(index.id, index);
    inputs.push(sources?.named?.indexes[index.id]?.name);
  }
  for (const constraint of constraintsByTable.get(tableId) ?? []) {
    add(constraint.id, constraint);
    inputs.push(sources?.named?.constraints[constraint.id]?.name);
  }
  inputs.push(...(unmodeledByTable.get(tableId) ?? []));
  return inputs;
}

const sameInputs = (a: Input[], b: Input[]) =>
  a.length === b.length && a.every((input, i) => input === b[i]);

/** The last view made of each table, with what it was made from. */
const built = new Map<Id, { inputs: Input[]; view: TableView }>();

/** The tables of a model as the canvas shows them, in schema and table name order, with the status the diff and the validation give each table and column. */
export function tableViews(
  model: SchemaModel,
  sources?: StateSources,
): TableView[] {
  const constraints = Object.values(model.constraints);
  const keyColumns = new Set(
    constraints.filter((c) => c.kind === 'pk').flatMap((c) => c.columnIds),
  );
  const uniqueColumns = new Set(
    constraints
      .filter((c) => c.kind === 'unique' && c.columnIds.length === 1)
      .flatMap((c) => c.columnIds),
  );
  const { columnsByTable, targetsByColumn } = modelIndex(model);

  const columnView = (column: Column, schemaId: Id): ColumnView => ({
    id: column.id,
    tableId: column.tableId,
    name: column.name,
    type: typeLabel(column.type),
    pgType: column.type,
    primaryKey: keyColumns.has(column.id),
    notNull: column.notNull,
    identity: column.identity !== null,
    unique: uniqueColumns.has(column.id),
    default: column.default?.expression ?? null,
    references: (targetsByColumn.get(column.id) ?? []).map((target) =>
      targetOf(model, schemaId, target),
    ),
    comment: column.comment,
    state: stateOf(column.id, column.readOnly, sources),
  });

  return Object.values(model.tables)
    .map((table) => {
      const inputs = inputsOf(model, table.id, sources);
      const last = built.get(table.id);
      if (last && sameInputs(last.inputs, inputs)) return last.view;
      const footer = footerOf(model, table.id, sources);
      // an error on one of its indexes or constraints is an error on the table, which the footer then points at
      const own = stateOf(table.id, table.readOnly, sources);
      const inside = [...footer.indexes, ...footer.constraints].find(
        (o) => o.state.error !== null,
      );
      const view: TableView = {
        id: table.id,
        schemaId: table.schemaId,
        schema: model.schemas[table.schemaId]?.name ?? '',
        name: table.name,
        comment: table.comment,
        footer,
        state: { ...own, error: own.error ?? inside?.state.error ?? null },
        columns: (columnsByTable.get(table.id) ?? []).map((c) =>
          columnView(c, table.schemaId),
        ),
      };
      built.set(table.id, { inputs, view });
      return view;
    })
    .sort((a, b) =>
      `${a.schema}.${a.name}` < `${b.schema}.${b.name}` ? -1 : 1,
    );
}
