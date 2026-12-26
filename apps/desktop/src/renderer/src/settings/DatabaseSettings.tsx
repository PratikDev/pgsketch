import { api } from '@/api';
import { FieldGroup } from '@/components/ui/field';
import { useMainSettings } from '@/hooks/use-main-settings';
import { POLL_SECONDS } from '../../../shared/ipc-contract';
import { SelectField } from './SelectField';

const labelOf = (seconds: (typeof POLL_SECONDS)[number]) =>
  seconds === 0
    ? 'Never'
    : seconds < 60
      ? `Every ${seconds} s`
      : `Every ${seconds / 60} min`;

/** How the open database is watched. The main process keeps these, and the change applies at once. */
export function DatabaseSettings() {
  const { settings, save } = useMainSettings(
    'Database',
    api.settings.getDatabase,
    api.settings.putDatabase,
  );
  if (!settings) return null;
  return (
    <FieldGroup>
      <SelectField
        id="settings-poll"
        label="Check for changes"
        description="How often the database is checked for changes made outside PGSketch. With Never, Generate SQL and Validate still check before they run."
        options={POLL_SECONDS}
        labelOf={labelOf}
        value={settings.pollSeconds}
        onChange={(pollSeconds) => save({ pollSeconds })}
      />
    </FieldGroup>
  );
}
