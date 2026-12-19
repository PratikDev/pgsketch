import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { fixtureModel } from '@/test-model';
import { tableViews, type TableView } from './model-view';
import { handlesOf, sizeOf, type CanvasNode } from './node-geometry';
import { tableOfEdit, useStableNodes } from './use-stable-nodes';

/** The nodes of the fixture, all made anew, as an edit or a drag makes them. */
const nodesOf = (type: 'table' | 'compact', x = 0): CanvasNode[] =>
  tableViews(fixtureModel).map((data, i) => ({
    id: data.id,
    type,
    position: { x: i === 0 ? x : i * 500, y: 0 },
    data,
  }));

const setup = (nodes: CanvasNode[]) =>
  renderHook(
    (props: { nodes: CanvasNode[]; edited: string | null }) =>
      useStableNodes(props.nodes, props.edited),
    { initialProps: { nodes, edited: null as string | null } },
  );

describe('useStableNodes', () => {
  test('a node that did not change is the same object, and the one that moved is not', () => {
    const { result, rerender } = setup(nodesOf('table'));
    const before = result.current.nodes;
    rerender({ nodes: nodesOf('table', 40), edited: null });
    const after = result.current.nodes;
    expect(after[0]).not.toBe(before[0]);
    expect(after[0]!.position.x).toBe(40);
    expect(after.slice(1).every((n, i) => n === before[i + 1])).toBe(true);
  });

  test('a node whose table was edited is a new one', () => {
    const { result, rerender } = setup(nodesOf('table'));
    const before = result.current.nodes;
    const edited = nodesOf('table');
    edited[1] = {
      ...edited[1],
      data: { ...edited[1]!.data, name: 'renamed' },
    } as CanvasNode;
    rerender({ nodes: edited, edited: null });
    expect(result.current.nodes[0]).toBe(before[0]);
    expect(result.current.nodes[1]!.data).toHaveProperty('name', 'renamed');
  });

  test('a node with a change deep inside one of its columns is a new one', () => {
    const { result, rerender } = setup(nodesOf('table'));
    const before = result.current.nodes;
    const edited = nodesOf('table');
    const i = edited.findIndex((n) => (n.data as TableView).columns.length);
    const view = edited[i]!.data as TableView;
    const [first, ...rest] = view.columns;
    edited[i] = {
      ...edited[i],
      data: {
        ...view,
        columns: [
          { ...first!, state: { ...first!.state, error: 'wrong' } },
          ...rest,
        ],
      },
    } as CanvasNode;
    rerender({ nodes: edited, edited: null });
    expect(result.current.nodes[i]).not.toBe(before[i]);
    expect(
      result.current.nodes.filter((n, j) => j !== i && n !== before[j]),
    ).toEqual([]);
  });

  test('a measured size is kept, until the table takes its other form', () => {
    const { result, rerender } = setup(nodesOf('table'));
    const { id } = result.current.nodes[0]!;
    const open = { width: 360, height: 999 };
    act(() =>
      result.current.onMeasured([{ id, type: 'dimensions', dimensions: open }]),
    );
    rerender({ nodes: nodesOf('table', 40), edited: null });
    expect(result.current.nodes[0]!.measured).toEqual(open);
    const compact = nodesOf('compact');
    rerender({ nodes: compact, edited: null });
    expect(result.current.nodes[0]!.measured).toEqual(sizeOf(compact[0]!));
  });

  test('the table being edited is marked to be drawn wherever it is', () => {
    const nodes = nodesOf('table');
    const { result, rerender } = setup(nodes);
    rerender({ nodes, edited: nodes[1]!.id });
    expect(result.current.nodes.map((n) => n.dragging)).toEqual([
      false,
      true,
      false,
    ]);
  });
});

test('tableOfEdit finds the table of whatever is being edited', () => {
  expect(tableOfEdit(fixtureModel, null)).toBeNull();
  expect(tableOfEdit(fixtureModel, 't:10:comment')).toBe('t:10');
  expect(tableOfEdit(fixtureModel, 'c:20:2:name')).toBe('t:20');
  expect(tableOfEdit(fixtureModel, 's:1:name')).toBeNull();
});

test('every column has its four line ends, on its row, or at the middle of a compact table', () => {
  const [table] = nodesOf('table').filter((n) => n.id === 't:20');
  const [compact] = nodesOf('compact').filter((n) => n.id === 't:20');
  const ys = (node: CanvasNode) => [
    ...new Set(handlesOf(node).map((h) => h.y)),
  ];
  expect(handlesOf(table!)).toHaveLength(3 * 4);
  expect(ys(table!)).toEqual([59, 87, 115]);
  expect(ys(compact!)).toEqual([20]);
});
