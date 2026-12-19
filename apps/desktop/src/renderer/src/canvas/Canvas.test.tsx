import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import ELK from 'elkjs/lib/elk.bundled.js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fixtureModel } from '@/test-model';
import { emptyModel } from '@/stores/schema/core';
import { layoutStore } from '@/stores/layout';
import { schemaStore } from '@/stores/schema';
import { uiStore } from '@/stores/ui';
import { installFakeApi } from '@/test-utils';
import { Canvas } from './Canvas';

const casts = { categories: {}, domains: {}, casts: {} };
const saved = vi.hoisted(() => ({
  positions: {} as Record<string, { x: number; y: number }>,
}));
const load = async (model = fixtureModel) => {
  installFakeApi({
    'layout.get': () => saved.positions,
    'layout.put': () => undefined,
  });
  act(() => schemaStore.getState().load({ model, casts, fingerprint: 'f' }));
  await act(() =>
    layoutStore.getState().restore('k', Object.keys(model.tables)),
  );
};

afterEach(async () => {
  act(() => uiStore.getState().showAllSchemas());
  act(() => uiStore.setState({ editing: null }));
  saved.positions = {};
  await load(emptyModel());
});

/** The real layout, run in this thread instead of a worker, or made to fail. */
const elk = new ELK();
const layout = vi.hoisted(() => ({ fail: false }));
vi.mock('@/layout/autoLayout', async (original) => {
  const module = await original<typeof import('@/layout/autoLayout')>();
  return {
    ...module,
    autoLayout: (
      tables: Parameters<typeof module.autoLayout>[0],
      links: Parameters<typeof module.autoLayout>[1],
    ) =>
      module.autoLayout(tables, links, (graph) =>
        layout.fail
          ? Promise.reject(new Error('no worker'))
          : elk.layout(graph),
      ),
  };
});

// a hidden element has no accessible name, so tables are found by their label
const tableOf = (name: string) =>
  screen
    .getAllByRole('region', { hidden: true })
    .find((r) => r.getAttribute('aria-label') === name);
const nodes = (container: HTMLElement) =>
  container.querySelectorAll('.react-flow__node');
// React Flow keeps a node hidden until the browser has measured it, which jsdom never does
const tableNames = () =>
  screen
    .getAllByRole('region', { hidden: true })
    .map((r) => r.getAttribute('aria-label'));

describe('Canvas', () => {
  test('draws one node for every table of the loaded schema', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    expect(nodes(container)).toHaveLength(3);
    expect(tableNames().sort()).toEqual([
      'billing.invoices',
      'public.events',
      'public.users',
    ]);
  });

  test('draws nothing for a schema with no tables', async () => {
    await load(emptyModel());
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    expect(nodes(container)).toHaveLength(0);
  });

  test('keeps a removed table on the canvas, and shows an added one', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    act(() => void schemaStore.getState().removeTable('t:10'));
    expect(tableNames()).toContain('public.users');
    act(() => void schemaStore.getState().addTable('s:1'));
    expect(nodes(container)).toHaveLength(4);
    expect(tableNames()).toContain('public.new_table');
  });

  test('shows a renamed table under its new name, once', async () => {
    await load();
    render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    act(() => schemaStore.getState().renameTable('t:10', 'people'));
    expect(tableNames()).toContain('public.people');
    expect(tableNames()).not.toContain('public.users');
  });

  test('marks what the user changed: a renamed column, an added table, a removed table', async () => {
    await load();
    render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    const rowOf = (name: string, column: string) =>
      screen
        .getAllByRole('listitem', { hidden: true })
        .find(
          (li) =>
            li.closest('section')?.getAttribute('aria-label') === name &&
            li.textContent?.startsWith(column),
        );
    // the rows are there once the view has been fitted
    await waitFor(() =>
      expect(rowOf('billing.invoices', 'total')).toBeDefined(),
    );
    expect(rowOf('billing.invoices', 'total')).not.toHaveAttribute(
      'data-status',
    );

    act(() => schemaStore.getState().renameColumn('c:20:3', 'amount'));
    expect(rowOf('billing.invoices', 'amount')).toHaveAttribute(
      'data-status',
      'modified',
    );
    expect(rowOf('billing.invoices', 'amount')).toHaveAttribute(
      'title',
      'Was: name total',
    );

    act(() => void schemaStore.getState().removeTable('t:10'));
    expect(tableOf('public.users')).toHaveAttribute('data-status', 'removed');

    act(() => void schemaStore.getState().addTable('s:1'));
    expect(tableOf('public.new_table')).toHaveAttribute('data-status', 'added');
  });

  test('hiding a schema removes its tables, and a key into it ends in a stub', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    act(() => uiStore.getState().toggleSchema('s:1')); // public: users and events
    expect(tableNames()).toEqual(['billing.invoices']);
    const stubs = container.querySelectorAll('.react-flow__node-stub');
    expect(stubs).toHaveLength(1);
    expect(stubs[0]).toHaveTextContent('→ public.users');
    act(() => uiStore.getState().showAllSchemas());
    expect(nodes(container)).toHaveLength(3);
    expect(container.querySelectorAll('.react-flow__node-stub')).toHaveLength(
      0,
    );
  });

  test('a table that was hidden is where it was when it is shown again', async () => {
    saved.positions = { 't:10': { x: 900, y: 700 } };
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    const place = () =>
      [...nodes(container)]
        .find((n) => n.getAttribute('data-id') === 't:10')
        ?.getAttribute('style');
    expect(place()).toMatch(/translate\(900px,\s*700px\)/);
    act(() => uiStore.getState().toggleSchema('s:1'));
    expect(place()).toBeUndefined();
    act(() => uiStore.getState().toggleSchema('s:1'));
    expect(place()).toMatch(/translate\(900px,\s*700px\)/);
  });

  test('a double-click on the empty canvas makes a table, and one on a table does not', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    const pane = container.querySelector('.react-flow__pane')!;
    fireEvent.doubleClick(pane, { clientX: 50, clientY: 60 });
    expect(nodes(container)).toHaveLength(4);
    expect(tableNames()).toContain('public.new_table');
    expect(uiStore.getState().editing).toMatch(/:name$/);

    fireEvent.doubleClick(nodes(container)[0]!);
    expect(nodes(container)).toHaveLength(4);
  });

  test('opens with compact tables, and draws them in full once the view is fitted', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    const drawnAs = (form: string) =>
      container.querySelectorAll(`.react-flow__node-${form}`).length;
    expect([drawnAs('compact'), drawnAs('table')]).toEqual([3, 0]);
    await waitFor(() =>
      expect([drawnAs('compact'), drawnAs('table')]).toEqual([0, 3]),
    );
  });

  test('a table made on an empty canvas is drawn in full, ready to be named', async () => {
    await load(emptyModel());
    act(() => void schemaStore.getState().addSchema());
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    fireEvent.doubleClick(container.querySelector('.react-flow__pane')!, {
      clientX: 50,
      clientY: 60,
    });
    expect(container.querySelectorAll('.react-flow__node-table')).toHaveLength(
      1,
    );
    expect(uiStore.getState().editing).toMatch(/:name$/);
  });

  test('a table off the screen is not drawn, unless it is being edited', async () => {
    saved.positions = {
      't:10': { x: 10, y: 20 },
      't:20': { x: 700, y: 20 },
      't:30': { x: 10, y: 600 },
    };
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    await waitFor(() =>
      expect(
        container.querySelectorAll('.react-flow__node-table'),
      ).toHaveLength(3),
    );
    act(() => layoutStore.getState().move('t:10', { x: 90_000, y: 0 }));
    expect(tableNames()).not.toContain('public.users');
    act(() => uiStore.getState().startEditing('c:10:1:name'));
    expect(tableNames()).toContain('public.users');
  });

  test('a click on the empty canvas closes whatever editor is open', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    act(() => uiStore.getState().startEditing('c:20:2:type'));
    fireEvent.click(container.querySelector('.react-flow__pane')!);
    expect(uiStore.getState().editing).toBeNull();
  });

  test('every node has its own position, so no two tables are drawn on top of each other', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    const places = [...nodes(container)].map(
      (n) => (n as HTMLElement).style.transform,
    );
    expect(new Set(places).size).toBe(places.length);
  });

  test('every row has the four ends a foreign key line can have', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    const rows = 2 + 3 + 0; // users, invoices and events
    expect(container.querySelectorAll('.react-flow__handle')).toHaveLength(
      rows * 4,
    );
  });

  test('the layout places the tables, and the canvas says it is done', async () => {
    layout.fail = false;
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-layout="ready"]')).not.toBeNull(),
    );
    // invoices points at users, so it is to the left of it
    const x = (name: string) => {
      const node = container.querySelector(
        `[data-id="${name}"]`,
      ) as HTMLElement;
      return Number(/translate\((-?[\d.]+)px/.exec(node.style.transform)?.[1]);
    };
    expect(x('t:20')).toBeLessThan(x('t:10'));
  });

  test('if the layout fails the tables stay on the grid, and the canvas says so', async () => {
    layout.fail = true;
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-layout="failed"]')).not.toBeNull(),
    );
    expect(nodes(container)).toHaveLength(3);
    layout.fail = false;
  });

  test('a table is drawn where the layout store says it is, which is where it was dragged', async () => {
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    act(() => layoutStore.getState().place({ 't:10': { x: 1234, y: 567 } }));
    const node = container.querySelector('[data-id="t:10"]') as HTMLElement;
    expect(node.style.transform).toContain('translate(1234px,567px)');
  });

  test('tables that already have a saved position stay put, and are not laid out again', async () => {
    saved.positions = {
      't:10': { x: 10, y: 20 },
      't:20': { x: 700, y: 20 },
      't:30': { x: 10, y: 600 },
    };
    await load();
    const { container } = render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-layout="ready"]')).not.toBeNull(),
    );
    expect(layoutStore.getState().positions).toEqual(saved.positions);
    const node = container.querySelector('[data-id="t:20"]') as HTMLElement;
    expect(node.style.transform).toContain('translate(700px,20px)');
  });

  test('only the new table is placed by the layout when some tables already have a position', async () => {
    saved.positions = { 't:10': { x: 10, y: 20 }, 't:20': { x: 700, y: 20 } };
    await load();
    render(
      <div style={{ width: 800, height: 600 }}>
        <Canvas />
      </div>,
    );
    await waitFor(() =>
      expect(layoutStore.getState().positions['t:30']).toBeDefined(),
    );
    expect(layoutStore.getState().positions['t:10']).toEqual({ x: 10, y: 20 });
    expect(layoutStore.getState().positions['t:20']).toEqual({ x: 700, y: 20 });
  });
});
