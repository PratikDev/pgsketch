import { api } from '@/api';
import { toast } from 'sonner';

/** Asks once whether a newer release is out, and if so offers its download page in a toast. */
export function checkForUpdate(): void {
  void api.app.newerRelease().then((release) => {
    if (!release) return;
    toast.info('Update available', {
      description: `PGSketch ${release.version} is out.`,
      duration: Infinity,
      closeButton: true,
      // the main process opens new windows in the browser
      action: { label: 'Download', onClick: () => window.open(release.url) },
    });
  });
}
