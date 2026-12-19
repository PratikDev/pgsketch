import { getNodesBounds, type Edge, type Node, type Rect } from '@xyflow/react';
import { groupBy } from '@pgsketch/core';

/** The furthest the canvas zooms out. */
export const MIN_ZOOM = 0.1;
/** Space left of and above the first table when it is shown in the corner, in canvas units. */
const MARGIN = 400;

/** The nodes of the largest group joined by lines. */
function largestGroup(nodes: Node[], edges: Edge[]): Node[] {
  const parent = new Map(nodes.map((n) => [n.id, n.id]));
  const root = (id: string): string => {
    const up = parent.get(id) ?? id;
    if (up === id) return id;
    const top = root(up);
    parent.set(id, top);
    return top;
  };
  for (const e of edges) {
    if (parent.has(e.source) && parent.has(e.target)) {
      parent.set(root(e.source), root(e.target));
    }
  }
  const groups = groupBy(nodes, (n) => [root(n.id)]);
  return [...groups.values()].reduce((a, b) => (b.length > a.length ? b : a));
}

/**
 * The part of the canvas to fit into a view of this size: all the tables, or, when they don't fit
 * even zoomed fully out, a view's worth from the top-left table of the largest group of linked
 * tables, where its layout starts. Centring on all of them would then show only their middle,
 * which can be empty.
 */
export function fitArea(
  nodes: Node[],
  edges: Edge[],
  width: number,
  height: number,
): Rect {
  const all = getNodesBounds(nodes);
  if (all.width * MIN_ZOOM <= width && all.height * MIN_ZOOM <= height) {
    return all;
  }
  const first = largestGroup(nodes, edges).reduce((a, b) =>
    b.position.x + b.position.y < a.position.x + a.position.y ? b : a,
  );
  return {
    x: first.position.x - MARGIN,
    y: first.position.y - MARGIN,
    width: width / MIN_ZOOM,
    height: height / MIN_ZOOM,
  };
}
