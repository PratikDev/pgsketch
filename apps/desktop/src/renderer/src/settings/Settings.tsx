import { PaletteIcon, SettingsIcon, type LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppearanceSettings } from './AppearanceSettings';

/** Each section is a tab on the left; a new one is a new entry here. */
const SECTIONS: {
  value: string;
  label: string;
  icon: LucideIcon;
  Panel: ComponentType;
}[] = [
  {
    value: 'appearance',
    label: 'Appearance',
    icon: PaletteIcon,
    Panel: AppearanceSettings,
  },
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
      <DialogContent className="flex h-4/5 w-4/5 max-w-none flex-col sm:max-w-none">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription className="sr-only">
            Change how PGSketch looks and behaves.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          orientation="vertical"
          defaultValue="appearance"
          className="min-h-0 flex-1 gap-6"
        >
          <TabsList variant="line" className="w-48 shrink-0">
            {SECTIONS.map(({ value, label, icon: Icon }) => (
              <TabsTrigger key={value} value={value}>
                <Icon />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {SECTIONS.map(({ value, Panel }) => (
            <TabsContent key={value} value={value} className="overflow-y-auto">
              <Panel />
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
