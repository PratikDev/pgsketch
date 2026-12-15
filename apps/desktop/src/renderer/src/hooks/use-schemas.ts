import type { Schema } from '@pgsketch/core';
import { useMemo } from 'react';
import { useSchemaStore } from '@/stores/schema';

/** The schemas of the database and of the edits together, by name. */
export function useSchemas(): Schema[] {
  const baseline = useSchemaStore((s) => s.baseline.schemas);
  const desired = useSchemaStore((s) => s.desired.schemas);
  return useMemo(
    () =>
      Object.values({ ...baseline, ...desired }).sort((a, b) =>
        a.name < b.name ? -1 : 1,
      ),
    [baseline, desired],
  );
}
