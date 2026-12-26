import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  ConnectionMode,
  ControlButton,
  useReactFlow,
  useStore,
  useStoreApi,
  type Connection,
  type EdgeMouseHandler,
  type NodeChange,
  type OnConnectStart,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { FkPopover } from '@/editors/FkPopover';
import { layoutStore, useLayoutStore } from '@/stores/layout';
import { useDerived } from '@/stores/derived';
import { useSchemaStore } from '@/stores/schema';
import { useSettings } from '@/stores/settings';
import { uiStore, useUiStore } from '@/stores/ui';
import {
  CompactNode,
  isCompactZoom,
  type CompactNodeType,
} from './CompactNode';
import { connectColumns, columnOfHandle } from './connect';
import { foreignKeyEdges, foreignKeyStubs } from './edges';
import { FkEdge, FkMarkers } from './FkEdge';
import { fitArea, MIN_ZOOM } from './fit';
import { tableViews, unionOf } from './model-view';
import { createTableAt } from './new-table';
import { sizeOf, type CanvasNode } from './node-geometry';
import { StubNode } from './StubNode';
import { TableNode, type TableNodeType } from './TableNode';
import { useAutoLayout, type LayoutStatus } from './use-auto-layout';
import { tableOfEdit, useStableNodes } from './use-stable-nodes';

// outside the component: React Flow wants the same object on every render
const nodeTypes = { table: TableNode, compact: CompactNode, stub: StubNode };
const edgeTypes = { fk: FkEdge };

/** Where a table goes until the layout has placed it: a grid, in the order the tables are listed. */
const gridPosition = (index: number) => ({
  x: (index % 3) * 380,
  y: Math.floor(index / 3) * 340,
});

/**
 * Fits the view to the tables when the layout first places them, and when asked to. `onSettled` is
 * called once the first fit is made, or the layout has failed and left them where they are. The
 * tables are still compact then, so it leaves room for the size they have when drawn in full.
 */
/** Fits the view to these nodes, or to where the tables start when they can't all be shown (`fitArea`). */
function useFitTables() {
  const { fitBounds, getEdges } = useReactFlow<CanvasNode>();
  const flow = useStoreApi();
  return useCallback(
    (nodes: CanvasNode[], options?: { duration: number }) => {
      const { width, height } = flow.getState();
      if (nodes.length > 0)
        void fitBounds(fitArea(nodes, getEdges(), width, height), options);
    },
    [fitBounds, getEdges, flow],
  );
}

function FitWhenLaidOut({
  status,
  onSettled,
}: {
  status: LayoutStatus;
  onSettled: () => void;
}) {
  const { getNodes } = useReactFlow<CanvasNode>();
  const fit = useFitTables();
  const requests = useUiStore((s) => s.fitRequests);
  useEffect(() => {
    if (status === 'pending') return;
    // a frame later, when React Flow knows how large the canvas is and has the new places
    const frame = requestAnimationFrame(() => {
      fit(
        getNodes().map((node) =>
          node.type === 'compact'
            ? { ...node, measured: sizeOf({ ...node, type: 'table' }) }
            : node,
        ),
      );
      onSettled();
    });
    return () => cancelAnimationFrame(frame);
  }, [status, getNodes, fit, onSettled]);
  // after the tables were arranged anew; a moment later, for React Flow to have the new places
  useEffect(() => {
    if (requests === 0) return;
    const timer = setTimeout(() => fit(getNodes(), { duration: 300 }), 50);
    return () => clearTimeout(timer);
  }, [requests, getNodes, fit]);
  return null;
}

/** React Flow's own button, which would centre on all the tables, even when that shows none of them. */
function FitViewButton() {
  const { getNodes } = useReactFlow<CanvasNode>();
  const fit = useFitTables();
  return (
    <ControlButton
      className="react-flow__controls-fitview"
      title="fit view"
      aria-label="fit view"
      onClick={() => fit(getNodes(), { duration: 300 })}
    >
      {/* React Flow's own icon, so the button looks as it did */}
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 30">
        <path d="M3.692 4.63c0-.53.4-.938.939-.938h5.215V0H4.708C2.13 0 0 2.054 0 4.63v5.216h3.692V4.631zM27.354 0h-5.2v3.692h5.17c.53 0 .984.4.984.939v5.215H32V4.631A4.624 4.624 0 0027.354 0zm.954 24.83c0 .532-.4.94-.939.94h-5.215v3.768h5.215c2.577 0 4.631-2.13 4.631-4.707v-5.139h-3.692v5.139zm-23.677.94c-.531 0-.939-.4-.939-.94v-5.138H0v5.139c0 2.577 2.13 4.707 4.708 4.707h5.138V25.77H4.631z" />
      </svg>
    </ControlButton>
  );
}

/** Every table of the loaded and the edited schema together, with a line for each foreign key. */
export function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasContent />
    </ReactFlowProvider>
  );
}

function CanvasContent() {
  const { fitView, screenToFlowPosition } = useReactFlow();
  // true or false, so the canvas redraws when the tables change form, not while zooming
  const compactZoom = useSettings((s) => s.compactZoom);
  const farAway = useStore((s) => isCompactZoom(s.transform[2], compactZoom));
  const colorMode = useSettings((s) => s.theme);
  const baseline = useSchemaStore((s) => s.baseline);
  const desired = useSchemaStore((s) => s.desired);
  const model = useMemo(() => unionOf(baseline, desired), [baseline, desired]);
  const { statuses, errors, named } = useDerived();
  const views = useMemo(
    () => tableViews(model, { statuses, errors, named }),
    [model, statuses, errors, named],
  );
  const status = useAutoLayout(model, views);
  // Until the view is fitted the zoom says nothing, and drawing every table in full takes long. With
  // no tables there is nothing to fit, nor to wait for.
  const [settled, setSettled] = useState(views.length === 0);
  const onSettled = useCallback(() => setSettled(true), []);
  const compact = farAway || !settled;
  const positions = useLayoutStore((s) => s.positions);
  const removedKeys = useMemo(
    () =>
      new Set(
        Object.entries(statuses)
          .filter(([, s]) => s.status === 'removed')
          .map(([id]) => id),
      ),
    [statuses],
  );
  const hiddenSchemas = useUiStore((s) => s.hiddenSchemas);
  // tables of a hidden schema stay laid out and positioned, they are just not drawn
  const shown = useMemo(
    () =>
      views
        .map((view, i) => ({ view, grid: gridPosition(i) }))
        .filter(({ view }) => !hiddenSchemas.includes(view.schemaId)),
    [views, hiddenSchemas],
  );
  // what does not depend on where the tables are, so that a drag does not work it out on each step
  const lines = useMemo(() => {
    const visible = new Set(shown.map(({ view }) => view.id));
    return {
      edgesAt: foreignKeyEdges(model, visible, removedKeys),
      stubs: foreignKeyStubs(model, visible),
    };
  }, [shown, model, removedKeys]);
  const drawnNodes = useMemo<CanvasNode[]>(() => {
    const tables = shown.map(
      ({ view, grid }): TableNodeType | CompactNodeType => ({
        id: view.id,
        type: compact ? 'compact' : 'table',
        position: positions[view.id] ?? grid,
        data: view,
      }),
    );
    const placed = Object.fromEntries(tables.map((n) => [n.id, n.position]));
    return [...tables, ...lines.stubs.nodesAt(placed)];
  }, [shown, lines, positions, compact]);
  const keyEdges = lines.edgesAt(positions);
  const edges = useMemo(
    () => [...keyEdges, ...lines.stubs.edges],
    [keyEdges, lines],
  );
  const editedTable = useUiStore((s) => tableOfEdit(model, s.editing));
  const { nodes, onMeasured } = useStableNodes(drawnNodes, editedTable);
  // a dragged table tells the layout store where it is, which saves it a moment later
  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onMeasured(changes);
      for (const change of changes)
        if (change.type === 'position' && change.position)
          layoutStore.getState().move(change.id, change.position);
    },
    [onMeasured],
  );
  // a table seen from far away is zoomed to before anything is done with it
  const onNodeClick = useCallback<NodeMouseHandler>(
    (_, node) => {
      if (node.type === 'compact')
        void fitView({ nodes: [{ id: node.id }], maxZoom: 1, duration: 300 });
    },
    [fitView],
  );
  // a click on a foreign key line opens what can be done to it, where it was clicked
  const [fkAnchor, setFkAnchor] = useState({ x: 0, y: 0 });
  const onEdgeClick = useCallback<EdgeMouseHandler>((event, edge) => {
    if (edge.id.startsWith('stub:')) return;
    setFkAnchor({ x: event.clientX, y: event.clientY });
    uiStore.getState().startEditing(`${edge.id}:fk`);
  }, []);
  // A line is dragged from the handle where it starts to the one where it ends. Which of the two
  // ends React Flow calls the source depends on the kind of handle it was started from, so the
  // column it was started from is kept, and that is the one that gets the key.
  const dragStart = useRef<string | null>(null);
  const onConnectStart = useCallback<OnConnectStart>((_, { handleId }) => {
    dragStart.current = columnOfHandle(handleId);
  }, []);
  const onConnect = useCallback((connection: Connection) => {
    const ends = [
      columnOfHandle(connection.sourceHandle),
      columnOfHandle(connection.targetHandle),
    ];
    const from = dragStart.current ?? ends[0];
    const to = ends[0] === from ? ends[1] : ends[0];
    if (from && to) connectColumns(from, to);
  }, []);
  // a new table where the empty canvas was double-clicked
  const onDoubleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (farAway || !target.classList.contains('react-flow__pane')) return;
      createTableAt(
        screenToFlowPosition({ x: event.clientX, y: event.clientY }),
      );
    },
    [farAway, screenToFlowPosition],
  );
  return (
    // pending until the first fit too, as the zoom before it says nothing
    <div data-layout={settled ? status : 'pending'} className="h-full w-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        // a line from any handle to any other: which side or end it starts at is worked out afterwards
        nodesConnectable
        connectionMode={ConnectionMode.Loose}
        onConnectStart={onConnectStart}
        onConnect={onConnect}
        onEdgeClick={onEdgeClick}
        nodesDraggable
        // a table is deleted from its toolbar; the key must never do it, least of all while typing
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        onDoubleClick={onDoubleClick}
        // a popover left open is closed by a click on the empty canvas
        onPaneClick={() => uiStore.getState().cancelEditing()}
        onNodesChange={onNodesChange}
        onNodeClick={onNodeClick}
        fitView
        minZoom={MIN_ZOOM}
        colorMode={colorMode}
        onlyRenderVisibleElements
      >
        <FkMarkers />
        <FkPopover anchor={fkAnchor} />
        <FitWhenLaidOut status={status} onSettled={onSettled} />
        <Background />
        <Controls showInteractive={false} showFitView={false}>
          <FitViewButton />
        </Controls>
      </ReactFlow>
    </div>
  );
}
