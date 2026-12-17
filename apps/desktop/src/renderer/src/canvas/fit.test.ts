import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import { fitArea } from './fit';

const node = (id: string, x: number, y: number): Node => ({
  id,
  position: { x, y },
  data: {},
  measured: { width: 100, height: 100 },
});
const edge = (source: string, target: string): Edge => ({
  id: `${source}-${target}`,
  source,
  target,
});

describe('fitArea', () => {
  it('is all the tables when they fit zoomed out', () => {
    const nodes = [node('a', 0, 0), node('b', 5000, 3000)];
    expect(fitArea(nodes, [], 1000, 800)).toEqual({
      x: 0,
      y: 0,
      width: 5100,
      height: 3100,
    });
  });

  it('is a view from the start of the largest linked group when they do not, not their empty middle', () => {
    // lone tables in a row along the top, and a tall group of linked ones on the right
    const nodes = [
      node('lone', 0, 0),
      node('lone-too', 1000, 0),
      node('a', 90_000, 2000),
      node('b', 90_000, 400_000),
      node('c', 95_000, 1000),
    ];
    const edges = [edge('a', 'c'), edge('b', 'c')];
    expect(fitArea(nodes, edges, 1000, 800)).toEqual({
      x: 89_600,
      y: 1600,
      width: 10_000,
      height: 8000,
    });
  });
});
