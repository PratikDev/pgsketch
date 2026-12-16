import { groupBy, sameSet } from '../model/lookup';
import type { Constraint, Id, Index, SchemaModel } from '../model/types';
import { sameConstraintDefinition } from './constraints';
import { needsRebuild } from './fk-type-changes';
import { sameIndexDefinition } from './indexes';
import type { DiffPart } from './ops';

/**
 * The primary keys, unique constraints and unique indexes that are gone or changed, by table: a
 * changed one is dropped and added again.
 */
function lostKeys(
  baseline: SchemaModel,
  desired: SchemaModel,
): Map<Id, (Constraint | Index)[]> {
  const constraints = Object.values(baseline.constraints).filter((k) => {
    if (k.kind !== 'pk' && k.kind !== 'unique') return false;
    const after = desired.constraints[k.id];
    return !after || !sameConstraintDefinition(k, after);
  });
  const indexes = Object.values(baseline.indexes).filter((i) => {
    if (!i.unique) return false;
    const after = desired.indexes[i.id];
    return !after || !sameIndexDefinition(i, after);
  });
  return groupBy([...constraints, ...indexes], (k) => [k.tableId]);
}

/**
 * A foreign key that stays as it is, but whose primary key or unique key goes away or is rebuilt
 * (for example a primary key swapped for a unique constraint on the same column). Postgres won't
 * drop a key while a foreign key uses it, so the foreign key is dropped before and added again
 * after the new key exists. A key that still covers it, a foreign key already rebuilt for its
 * types, and one whose table or column is gone, need nothing here.
 */
export function diffFkKeyChanges(
  baseline: SchemaModel,
  desired: SchemaModel,
): DiffPart {
  const part: DiffPart = { ops: [], errors: [] };
  const lost = lostKeys(baseline, desired);
  for (const before of Object.values(baseline.constraints)) {
    const after = desired.constraints[before.id];
    if (
      before.kind !== 'fk' ||
      after?.kind !== 'fk' ||
      !sameConstraintDefinition(before, after) ||
      needsRebuild(before, baseline, desired) ||
      // a target that is gone altogether is dropped as a dangling key instead
      !desired.tables[before.refTableId] ||
      before.refColumnIds.some((id) => !desired.columns[id])
    )
      continue;
    const keyLost = lost
      .get(before.refTableId)
      ?.some((k) => sameSet(k.columnIds, before.refColumnIds));
    if (keyLost) {
      part.ops.push(
        { kind: 'dropConstraint', constraint: before },
        { kind: 'addConstraint', constraint: after },
      );
    }
  }
  return part;
}
