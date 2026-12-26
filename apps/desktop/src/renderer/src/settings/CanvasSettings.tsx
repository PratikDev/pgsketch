import { FieldGroup } from '@/components/ui/field';
import { COMPACT_ZOOMS, settingsStore, useSettings } from '@/stores/settings';
import { SelectField } from './SelectField';

export function CanvasSettings() {
  const compactZoom = useSettings((s) => s.compactZoom);
  return (
    <FieldGroup>
      <SelectField
        id="settings-compact-zoom"
        label="Compact tables"
        description="Zoomed out this far, a table shows only its name and how many columns it has."
        options={COMPACT_ZOOMS}
        labelOf={(z) => (z === 0 ? 'Never' : `Below ${z * 100}%`)}
        value={compactZoom}
        onChange={(z) => settingsStore.getState().setCompactZoom(z)}
      />
    </FieldGroup>
  );
}
