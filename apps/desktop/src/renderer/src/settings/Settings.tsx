import { Hint } from '@/components/Hint';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FieldLegend, FieldSeparator, FieldSet } from '@/components/ui/field';
import {
  DatabaseIcon,
  NetworkIcon,
  PaletteIcon,
  PlayCircleIcon,
  SettingsIcon,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, type ComponentType } from 'react';
import { AppearanceSettings } from './AppearanceSettings';
import { CanvasSettings } from './CanvasSettings';
import { DatabaseSettings } from './DatabaseSettings';
import { ValidateSettings } from './ValidateSettings';

/** The sections, one under another with a heading each; a new one is a new entry here. */
const SECTIONS: { label: string; icon: LucideIcon; Panel: ComponentType }[] = [
  { label: 'Appearance', icon: PaletteIcon, Panel: AppearanceSettings },
  { label: 'Canvas', icon: NetworkIcon, Panel: CanvasSettings },
  { label: 'Database', icon: DatabaseIcon, Panel: DatabaseSettings },
  { label: 'Validate', icon: PlayCircleIcon, Panel: ValidateSettings },
];

/** The settings button, and the dialog it opens. */
export function Settings() {
  return (
    <Dialog>
      <Hint label="Settings">
        <DialogTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Settings">
            <SettingsIcon />
          </Button>
        </DialogTrigger>
      </Hint>
      {/* the dialog is fixed, so a fraction is of the window */}
      <DialogContent className="flex h-4/6 w-1/2 max-w-none flex-col gap-6 p-6 sm:max-w-none">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription className="sr-only">
            Change how PGSketch looks and behaves.
          </DialogDescription>
        </DialogHeader>
        {/* only vertical scrolling: the switch's wider hit area would otherwise scroll sideways; the padding keeps focus rings in view */}
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-x-hidden overflow-y-auto px-1">
          {SECTIONS.map(({ label, icon: Icon, Panel }, index) => (
            <Fragment key={label}>
              {index > 0 && <FieldSeparator />}
              <FieldSet>
                <FieldLegend className="mb-3 flex items-center gap-2">
                  <Icon className="size-4 text-muted-foreground" />
                  {label}
                </FieldLegend>
                <Panel />
              </FieldSet>
            </Fragment>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
