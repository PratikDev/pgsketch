import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  settingsStore,
  THEMES,
  useSettings,
  type Theme,
} from '@/stores/settings';

const LABELS: Record<Theme, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

export function AppearanceSettings() {
  const theme = useSettings((s) => s.theme);
  return (
    <FieldGroup>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="settings-theme">Theme</FieldLabel>
          <FieldDescription>
            System follows your operating system&apos;s light or dark setting.
          </FieldDescription>
        </FieldContent>
        <Select
          value={theme}
          onValueChange={(value) => {
            const picked = THEMES.find((t) => t === value);
            if (picked) settingsStore.getState().setTheme(picked);
          }}
        >
          <SelectTrigger id="settings-theme" className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {THEMES.map((t) => (
              <SelectItem key={t} value={t}>
                {LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </FieldGroup>
  );
}
