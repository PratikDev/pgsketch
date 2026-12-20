import { Redo2Icon, Undo2Icon } from 'lucide-react';
import { useEffect } from 'react';
import { Hint } from '@/components/Hint';
import { Button } from '@/components/ui/button';
import { schemaStore, useSchemaStore } from '@/stores/schema';
import { uiStore } from '@/stores/ui';

/** Whether a key press is for something being typed, which keeps its own undo. */
const typing = (event: KeyboardEvent): boolean =>
  uiStore.getState().editing !== null ||
  (event.target instanceof HTMLElement &&
    event.target.closest('input, textarea, [contenteditable="true"]') !== null);

/**
 * Undo and redo of the schema edits: two buttons, and Ctrl+Z and Ctrl+Y anywhere but in an input.
 * Moving a table is not an edit, so it is not undone.
 */
export function UndoRedo() {
  const canUndo = useSchemaStore((s) => s.past.length > 0);
  const canRedo = useSchemaStore((s) => s.future.length > 0);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.shiftKey || event.altKey || event.metaKey)
        return;
      const key = event.key.toLowerCase();
      if ((key !== 'z' && key !== 'y') || typing(event)) return;
      // the window's own Edit menu would otherwise act on the key too
      event.preventDefault();
      if (key === 'z') schemaStore.getState().undo();
      else schemaStore.getState().redo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex items-center gap-1">
      <Hint label="Undo (Ctrl+Z)">
        <Button
          variant="outline"
          size="icon"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={() => schemaStore.getState().undo()}
        >
          <Undo2Icon />
        </Button>
      </Hint>
      <Hint label="Redo (Ctrl+Y)">
        <Button
          variant="outline"
          size="icon"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={() => schemaStore.getState().redo()}
        >
          <Redo2Icon />
        </Button>
      </Hint>
    </div>
  );
}
