import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Settings } from '@/settings/Settings';
import type { SessionInfo } from '../../../../shared/ipc-contract';
import type { Mode } from './connect-schema';
import { ConnectionFields } from './ConnectionFields';
import { RecentConnections } from './RecentConnections';
import { SslFields } from './SslFields';
import { useConnectScreen } from './use-connect-screen';

const MODES: { mode: Mode; label: string }[] = [
  { mode: 'fields', label: 'Fields' },
  { mode: 'url', label: 'Connection string' },
  { mode: 'socket', label: 'Local socket' },
];

export function Connect({
  onOpened,
}: {
  onOpened: (session: SessionInfo) => void;
}) {
  const screen = useConnectScreen(onOpened);
  const { form, defaults, busy } = screen;
  // the socket needs a system that has one
  const modes = MODES.filter(
    (m) => m.mode !== 'socket' || defaults.socketPath !== null,
  );
  return (
    <main className="relative flex min-h-screen items-center justify-center p-6">
      <div className="absolute top-4 right-4">
        <Settings />
      </div>
      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle>
            <h1>Connect to Postgres</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <RecentConnections
            connections={screen.recent}
            socketsAvailable={defaults.socketPath !== null}
            busy={busy}
            onOpen={screen.openRecent}
          />
          <form
            className="flex flex-col gap-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.Field
              name="mode"
              listeners={{
                // the local socket is let in by the operating system user, so there is no password
                onChange: ({ value, fieldApi }) => {
                  if (value !== 'socket' || defaults.socketPath === null)
                    return;
                  fieldApi.form.setFieldValue('host', defaults.socketPath);
                  fieldApi.form.setFieldValue('user', defaults.osUser);
                  fieldApi.form.setFieldValue('password', '');
                },
              }}
            >
              {(field) => (
                <Tabs
                  value={field.state.value}
                  onValueChange={(value) => {
                    const picked = modes.find((m) => m.mode === value);
                    if (picked) field.handleChange(picked.mode);
                  }}
                >
                  <TabsList>
                    {modes.map(({ mode, label }) => (
                      <TabsTrigger key={mode} value={mode}>
                        {label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              )}
            </form.Field>
            <ConnectionFields form={form} />
            <SslFields form={form} />
            <form.Field name="remember">
              {(field) => (
                <Field orientation="horizontal">
                  <Checkbox
                    id="remember"
                    checked={field.state.value}
                    onCheckedChange={(checked) =>
                      field.handleChange(checked === true)
                    }
                  />
                  <FieldLabel htmlFor="remember">
                    Remember this connection
                  </FieldLabel>
                </Field>
              )}
            </form.Field>
            <Button type="submit" disabled={busy}>
              {busy ? 'Connecting…' : 'Connect'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
