import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { schemaStore } from '@/stores/schema';
import { uiStore } from '@/stores/ui';
import { fixtureModel } from '@/test-model';
import { UndoRedo } from './UndoRedo';

const casts = { categories: {}, domains: {}, casts: {} };
const undo = () => screen.getByRole('button', { name: 'Undo' });
const redo = () => screen.getByRole('button', { name: 'Redo' });
const name = () => schemaStore.getState().desired.tables['t:10']!.name;
const rename = () =>
  act(() => schemaStore.getState().renameTable('t:10', 'people'));

beforeEach(() =>
  act(() =>
    schemaStore
      .getState()
      .load({ model: fixtureModel, casts, fingerprint: 'f' }),
  ),
);
afterEach(() => act(() => uiStore.getState().cancelEditing()));

describe('UndoRedo', () => {
  test('the buttons are off with nothing to undo or redo, and undo and redo an edit', async () => {
    render(<UndoRedo />);
    expect(undo()).toBeDisabled();
    expect(redo()).toBeDisabled();
    rename();
    await userEvent.click(undo());
    expect(name()).toBe('users');
    expect(undo()).toBeDisabled();
    await userEvent.click(redo());
    expect(name()).toBe('people');
    expect(redo()).toBeDisabled();
  });

  test('Ctrl+Z undoes and Ctrl+Y redoes', async () => {
    render(<UndoRedo />);
    rename();
    await userEvent.keyboard('{Control>}z{/Control}');
    expect(name()).toBe('users');
    await userEvent.keyboard('{Control>}y{/Control}');
    expect(name()).toBe('people');
  });

  test('the keys do nothing while something is being typed', async () => {
    render(
      <>
        <UndoRedo />
        <input aria-label="field" />
      </>,
    );
    rename();
    await userEvent.click(screen.getByRole('textbox', { name: 'field' }));
    await userEvent.keyboard('{Control>}z{/Control}');
    expect(name()).toBe('people');
    // an editor that is open counts too, wherever the focus is
    await userEvent.click(document.body);
    act(() => uiStore.getState().startEditing('t:10:name'));
    await userEvent.keyboard('{Control>}z{/Control}');
    expect(name()).toBe('people');
  });
});
