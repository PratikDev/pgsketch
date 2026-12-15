import { useState } from 'react';
import type { ColumnView } from '@/canvas/model-view';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { uiStore, useUiStore } from '@/stores/ui';
import { DefaultEditor } from './DefaultEditor';

// the default keeps room to be read and clicked: the type gives way before it does
const chip = 'min-w-14 shrink justify-start truncate';

/**
 * The default of a column, as the chip on its row. For a column that can be edited the chip opens a
 * popover: the defaults for its type, a constant to type, or any expression (read by Postgres as it
 * is typed). A column with no default shows a faint "+ default" while the row is hovered. An
 * identity column has no default and can't have one, so it shows nothing.
 */
export function DefaultPopover({
  column,
  editable,
}: {
  column: ColumnView;
  editable: boolean;
}) {
  const key = `${column.id}:default`;
  const open = useUiStore((s) => s.editing === key);
  // kept here, so what was typed is still there when the popover is opened again
  const [constant, setConstant] = useState('');
  const [custom, setCustom] = useState(column.default ?? '');

  if (column.default === null && (!editable || column.identity)) return null;
  if (!editable)
    return (
      <Badge
        variant="outline"
        title={`Default: ${column.default}`}
        className={chip}
      >
        = {column.default}
      </Badge>
    );

  const close = () => uiStore.getState().stopEditing(key);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) uiStore.getState().startEditing(key);
        else close();
      }}
    >
      <PopoverTrigger asChild>
        <Badge
          asChild
          variant="outline"
          className={cn(
            chip,
            column.default === null &&
              'hidden group-hover/row:inline-flex group-focus-within/row:inline-flex data-[state=open]:inline-flex text-muted-foreground',
          )}
        >
          <button
            type="button"
            className="nodrag"
            title={
              column.default === null
                ? 'Add a default'
                : `Default: ${column.default}`
            }
            aria-label={
              column.default === null
                ? 'Add a default'
                : `Default: ${column.default}`
            }
          >
            {column.default === null ? '+ default' : `= ${column.default}`}
          </button>
        </Badge>
      </PopoverTrigger>
      <PopoverContent align="start" className="nodrag nopan nowheel w-80 gap-2">
        <DefaultEditor
          column={column}
          close={close}
          constant={constant}
          onConstant={setConstant}
          custom={custom}
          onCustom={setCustom}
        />
      </PopoverContent>
    </Popover>
  );
}
