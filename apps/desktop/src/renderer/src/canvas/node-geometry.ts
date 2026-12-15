import { Position, type Node } from '@xyflow/react';
import {
  HEADER_HEIGHT,
  NODE_WIDTH,
  nodeHeight,
  PADDING,
  ROW_HEIGHT,
} from '@/layout/autoLayout';
import type { CompactNodeType } from './CompactNode';
import {
  handleId,
  STUB_HANDLE,
  STUB_HEIGHT,
  STUB_WIDTH,
  type StubNodeType,
} from './edges';
import type { TableNodeType } from './TableNode';

export type CanvasNode = TableNodeType | CompactNodeType | StubNodeType;
/** The line around a table, which its rows are inside of; there is one more above the footer. */
const BORDER = 1;

export type Size = { width: number; height: number };

/** The size a node is drawn at before it has been measured, from the fixed heights of its rows. */
export function sizeOf(node: CanvasNode): Size {
  switch (node.type) {
    case 'table':
      return {
        width: NODE_WIDTH,
        height: nodeHeight(node.data.columns.length) + 3 * BORDER,
      };
    case 'compact':
      return { width: NODE_WIDTH, height: HEADER_HEIGHT };
    case 'stub':
      return { width: STUB_WIDTH, height: STUB_HEIGHT };
  }
}

/**
 * Where the foreign key lines meet a node. React Flow would otherwise read it from the page, which
 * takes every table being drawn, and a line to a table that is off the screen still needs its end.
 */
export function handlesOf(node: CanvasNode): NonNullable<Node['handles']> {
  // a point on the edge: a line starts at the outer side of its handle
  const point = { width: 0, height: 0 };
  if (node.type === 'stub')
    return [
      {
        ...point,
        id: STUB_HANDLE,
        type: 'target',
        position: Position.Left,
        x: 0,
        y: STUB_HEIGHT / 2,
      },
    ];
  // the handles of a row are inside the border, those of a compact node on its edge
  const inset = node.type === 'table' ? BORDER : 0;
  return node.data.columns.flatMap((column, row) =>
    (['left', 'right'] as const).flatMap((side) =>
      (['source', 'target'] as const).map((role) => ({
        ...point,
        id: handleId(column.id, side, role),
        type: role,
        position: side === 'left' ? Position.Left : Position.Right,
        x: side === 'left' ? inset : NODE_WIDTH - inset,
        y:
          node.type === 'compact'
            ? HEADER_HEIGHT / 2
            : BORDER +
              HEADER_HEIGHT +
              PADDING / 2 +
              row * ROW_HEIGHT +
              ROW_HEIGHT / 2,
      })),
    ),
  );
}
