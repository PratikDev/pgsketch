import { columnId, tableId } from '../model/ids';
import type { Column, PgType, ReadOnlyReason } from '../model/types';
import { parsePgType } from '../sql/pgtype';
import type { Query } from './query';
import { tableReasonSql, userTableSql } from './tables';

export interface ColumnRow {
  table_oid: number | string;
  attnum: number;
  name: string;
  type: string;
  not_null: boolean;
  default_expr: string | null;
  identity: '' | 'a' | 'd';
  generated: string;
  comment: string | null;
  table_reason: ReadOnlyReason | null;
  /** Postgres 18 stores NOT NULL as a constraint, which can be NOT VALID or NO INHERIT. */
  not_null_not_valid: boolean;
  not_null_no_inherit: boolean;
}

/** Turns one catalog row into a column, deciding whether pgsketch can edit it. */
export function toColumn(row: ColumnRow): Column {
  let type: PgType;
  let unsupportedType = false;
  try {
    type = parsePgType(row.type);
  } catch {
    // keep the text so the column can still be shown; it is read-only and never rendered
    type = { name: row.type, isArray: false };
    unsupportedType = true;
  }
  const readOnly: ReadOnlyReason | undefined =
    row.table_reason ??
    (row.generated !== '' ? 'generated-column' : undefined) ??
    (row.default_expr?.startsWith('nextval(')
      ? 'nextval-default'
      : undefined) ??
    (unsupportedType ? 'unsupported-type' : undefined) ??
    (row.not_null_not_valid ? 'not-null-not-valid' : undefined) ??
    (row.not_null_no_inherit ? 'not-null-no-inherit' : undefined);
  return {
    id: columnId(row.table_oid, row.attnum),
    tableId: tableId(row.table_oid),
    name: row.name,
    position: row.attnum,
    type,
    notNull: row.not_null,
    default:
      row.default_expr === null
        ? null
        : { kind: 'expression', expression: row.default_expr },
    identity:
      row.identity === 'a'
        ? 'always'
        : row.identity === 'd'
          ? 'byDefault'
          : null,
    comment: row.comment,
    ...(readOnly && { readOnly }),
  };
}

export async function introspectColumns(query: Query): Promise<Column[]> {
  // comments and NOT NULL constraints are joined: looking them up for each column is slow with many
  const rows = await query<ColumnRow>(
    `SELECT a.attrelid AS table_oid, a.attnum, a.attname AS name,
            format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS not_null,
            pg_get_expr(d.adbin, d.adrelid) AS default_expr,
            a.attidentity AS identity, a.attgenerated AS generated,
            m.description AS comment,
            ${tableReasonSql('t')} AS table_reason,
            COALESCE(nn.not_valid, false) AS not_null_not_valid,
            COALESCE(nn.no_inherit, false) AS not_null_no_inherit
       FROM pg_attribute a
       JOIN pg_class t ON t.oid = a.attrelid
       LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
       LEFT JOIN pg_description m
              ON m.classoid = 'pg_class'::regclass AND m.objoid = a.attrelid AND m.objsubid = a.attnum
       LEFT JOIN (SELECT k.conrelid, u.attnum, bool_or(NOT k.convalidated) AS not_valid,
                         bool_or(k.connoinherit) AS no_inherit
                    FROM pg_constraint k, unnest(k.conkey) AS u(attnum)
                   WHERE k.contype = 'n'
                   GROUP BY k.conrelid, u.attnum) nn
              ON nn.conrelid = a.attrelid AND nn.attnum = a.attnum
      WHERE a.attnum > 0 AND NOT a.attisdropped AND ${userTableSql('t')}
      ORDER BY a.attrelid, a.attnum`,
  );
  return rows.map(toColumn);
}
