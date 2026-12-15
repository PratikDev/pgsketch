import type { NormalizedExpression } from '@pgsketch/core';
import { useMemo, useState } from 'react';
import type { ColumnView } from '@/canvas/model-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExpressionInput } from '@/editors/ExpressionInput';
import { useTableColumns } from '@/hooks/use-table-columns';
import { schemaStore, useSchemaStore } from '@/stores/schema';
import { applyDefault } from './apply-default';
import { constantExpression, presetsFor } from './presets';

/**
 * What is in the popover of a default. It is a component of its own so that it is only there while
 * the popover is open: every column has a popover, and an edit would have all of them look through
 * the schema.
 */
export function DefaultEditor({
  column,
  close,
  constant,
  onConstant,
  custom,
  onCustom,
}: {
  column: ColumnView;
  close: () => void;
  constant: string;
  onConstant: (text: string) => void;
  custom: string;
  onCustom: (text: string) => void;
}) {
  const columns = useTableColumns(column.tableId);
  const enums = useSchemaStore((s) => s.baseline.enums);
  const schemas = useSchemaStore((s) => s.baseline.schemas);
  const enumLabels = useMemo(
    () =>
      Object.values(enums)
        .filter(
          (e) =>
            e.name === column.pgType.name &&
            schemas[e.schemaId]?.name === column.pgType.schema,
        )
        .flatMap((e) => e.labels),
    [enums, schemas, column.pgType],
  );
  const [answer, setAnswer] = useState<NormalizedExpression | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const set = async (
    value: Parameters<typeof applyDefault>[2],
  ): Promise<void> => {
    const reason = await applyDefault(column.id, columns, value);
    setProblem(reason);
    if (reason === null) close();
  };
  const ready =
    answer?.status === 'normalized' || answer?.status === 'raw' ? answer : null;

  return (
    <>
      <Tabs defaultValue="presets">
        <TabsList>
          <TabsTrigger value="presets">Presets</TabsTrigger>
          <TabsTrigger value="constant">Constant</TabsTrigger>
          <TabsTrigger value="custom">Expression</TabsTrigger>
        </TabsList>
        <TabsContent value="presets" className="flex flex-col gap-1">
          {presetsFor(column.pgType, enumLabels).map((p) => (
            <Button
              key={p.id}
              variant="ghost"
              size="sm"
              className="justify-start font-mono"
              onClick={() =>
                void set({
                  kind: 'preset',
                  preset: p.id,
                  expression: p.expression,
                })
              }
            >
              {p.label}
            </Button>
          ))}
          {presetsFor(column.pgType, enumLabels).length === 0 && (
            <p className="text-sm text-muted-foreground">
              No presets for this type. Type a constant or an expression.
            </p>
          )}
        </TabsContent>
        <TabsContent value="constant" className="flex flex-col gap-2">
          <Input
            aria-label="Constant"
            value={constant}
            onChange={(e) => onConstant(e.target.value)}
            className="nodrag nopan"
          />
          <Button
            size="sm"
            disabled={constant.trim() === ''}
            onClick={() =>
              void set({
                kind: 'constant',
                expression: constantExpression(column.pgType, constant),
              })
            }
          >
            Set default
          </Button>
        </TabsContent>
        <TabsContent value="custom" className="flex flex-col gap-2">
          <ExpressionInput
            label="Expression"
            value={custom}
            onChange={onCustom}
            target={{ kind: 'default', columnId: column.id }}
            columns={columns}
            onAnswer={setAnswer}
            placeholder="now() + interval '1 day'"
          />
          <Button
            size="sm"
            disabled={ready === null}
            onClick={() =>
              ready &&
              void set({ kind: 'expression', expression: ready.expression })
            }
          >
            Set default
          </Button>
        </TabsContent>
      </Tabs>
      {problem && (
        <p role="alert" className="text-xs text-destructive">
          {problem}
        </p>
      )}
      {column.default !== null && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            schemaStore.getState().setColumnDefault(column.id, null);
            close();
          }}
        >
          Remove default
        </Button>
      )}
    </>
  );
}
