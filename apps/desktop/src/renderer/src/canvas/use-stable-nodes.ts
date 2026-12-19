import type { Id, SchemaModel } from '@pgsketch/core';
import type { NodeChange } from '@xyflow/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { handlesOf, sizeOf, type CanvasNode, type Size } from './node-geometry';

/** The table that has the open editor in it (`<object id>:<what>` in the UI store), if one has. */
export function tableOfEdit(
  model: SchemaModel,
  editing: string | null,
): Id | null {
  if (editing === null) return null;
  const id = editing.slice(0, editing.lastIndexOf(':'));
  if (model.tables[id]) return id;
  return (
    (model.columns[id] ?? model.constraints[id] ?? model.indexes[id])
      ?.tableId ?? null
  );
}

type Data = CanvasNode['data'] | Data[] | string | number | boolean | null;

/** Whether two views hold the same values; it stops at the first that differs, and makes nothing. */
function sameData(a: Data, b: Data): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  const x = a as Record<string, Data>;
  const y = b as Record<string, Data>;
  return keys.every((key) => sameData(x[key] ?? null, y[key] ?? null));
}

const sameNode = (a: CanvasNode, b: CanvasNode): boolean =>
  a.type === b.type &&
  a.position.x === b.position.x &&
  a.position.y === b.position.y &&
  // an edit makes every view anew, though it changes only one or two of them
  sameData(a.data, b.data);

/**
 * The nodes as React Flow should get them: one that did not change is the same object as before,
 * so only what changed is drawn again, and each has its size, without which React Flow hides it
 * and measures it on every change. `editedTable` is drawn even when it is off the screen, so
 * moving the canvas does not lose what is being typed in it.
 */
export function useStableNodes(nodes: CanvasNode[], editedTable: Id | null) {
  // measured sizes, such as that of a table with its footer open, for the form they were measured in
  const [sizes, setSizes] = useState<
    Record<Id, Size & { type: CanvasNode['type'] }>
  >({});
  const previous = useRef(new Map<Id, CanvasNode>());

  const stable = useMemo(() => {
    const next = nodes.map((node): CanvasNode => {
      const size = sizes[node.id];
      const { width, height } = size?.type === node.type ? size : sizeOf(node);
      // React Flow always draws a node that is being dragged; nothing else reads this
      const dragging = node.id === editedTable;
      const old = previous.current.get(node.id);
      return old &&
        sameNode(old, node) &&
        old.dragging === dragging &&
        old.measured?.width === width &&
        old.measured.height === height
        ? old
        : {
            ...node,
            dragging,
            measured: { width, height },
            handles: handlesOf(node),
          };
    });
    previous.current = new Map(next.map((node) => [node.id, node]));
    return next;
  }, [nodes, sizes, editedTable]);

  const onMeasured = useCallback((changes: NodeChange[]) => {
    const measured = changes.flatMap((change) => {
      if (change.type !== 'dimensions' || !change.dimensions) return [];
      const type = previous.current.get(change.id)?.type;
      return type ? [[change.id, { ...change.dimensions, type }] as const] : [];
    });
    if (measured.length > 0)
      setSizes((s) => ({ ...s, ...Object.fromEntries(measured) }));
  }, []);

  return { nodes: stable, onMeasured };
}
