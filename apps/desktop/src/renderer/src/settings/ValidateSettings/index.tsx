import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { TimeoutField } from './TimeoutField';
import { api } from '@/api';
import { useMainSettings } from '@/hooks/use-main-settings';

/** How Validate's dry run behaves. The main process keeps these, and reads them at each run. */
export function ValidateSettings() {
  const { settings, save } = useMainSettings(
    'Validate',
    api.settings.getValidate,
    api.settings.putValidate,
  );
  if (!settings) return null;
  return (
    <FieldGroup>
      <TimeoutField
        setting="lockTimeoutSeconds"
        label="Lock timeout"
        description="How long a statement waits for a lock before it fails, so a dry run never queues behind the database's own traffic for long."
        value={settings.lockTimeoutSeconds}
        onChange={(lockTimeoutSeconds) =>
          save({ ...settings, lockTimeoutSeconds })
        }
      />
      <TimeoutField
        setting="statementTimeoutSeconds"
        label="Statement timeout"
        description="How long one statement may run. Raise it when a type change or an index build on a large table needs longer."
        value={settings.statementTimeoutSeconds}
        onChange={(statementTimeoutSeconds) =>
          save({ ...settings, statementTimeoutSeconds })
        }
      />
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="settings-confirm-remote">
            Ask before validating on a remote server
          </FieldLabel>
          <FieldDescription>
            A dry run keeps nothing, but it still takes locks while it runs.
          </FieldDescription>
        </FieldContent>
        <Switch
          id="settings-confirm-remote"
          checked={settings.confirmRemote}
          onCheckedChange={(confirmRemote) =>
            save({ ...settings, confirmRemote })
          }
        />
      </Field>
    </FieldGroup>
  );
}
