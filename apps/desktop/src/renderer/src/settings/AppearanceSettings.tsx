import { FieldGroup } from '@/components/ui/field';
import {
  settingsStore,
  THEMES,
  useSettings,
  type Theme,
} from '@/stores/settings';
import { SelectField } from './SelectField';

const LABELS: Record<Theme, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

export function AppearanceSettings() {
  const theme = useSettings((s) => s.theme);
  return (
    <FieldGroup>
      <SelectField
        id="settings-theme"
        label="Theme"
        description="System follows your operating system's light or dark setting."
        options={THEMES}
        labelOf={(t) => LABELS[t]}
        value={theme}
        onChange={(t) => settingsStore.getState().setTheme(t)}
      />
    </FieldGroup>
  );
}
