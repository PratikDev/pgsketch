import type { NewerRelease } from '../../shared/ipc-contract';

const API = 'https://api.github.com/repos/PratikDev/pgsketch';
const VERSION = /^v?(\d+)\.(\d+)\.(\d+)$/;

export type SiteOs = 'linux' | 'windows' | 'unknown';

/** The site's name for an OS; only Linux and Windows are built, anything else is unknown. */
export const siteOsOf = (platform: NodeJS.Platform): SiteOs =>
  platform === 'win32' ? 'windows' : platform === 'linux' ? 'linux' : 'unknown';

/** The parts of a plain `x.y.z` version (a leading `v` allowed), or null for anything else. */
const partsOf = (version: string): number[] | null =>
  VERSION.exec(version)?.slice(1).map(Number) ?? null;

/** Whether `latest` is a higher version than `current`; false when either is not plain `x.y.z`. */
export function isNewer(latest: string, current: string): boolean {
  const [a, b] = [partsOf(latest), partsOf(current)];
  if (!a || !b) return false;
  const diff = a.findIndex((part, i) => part !== b[i]);
  return diff !== -1 && a[diff]! > b[diff]!;
}

/** The site's download page for `os`, from the repository's homepage; null unless it is https. */
function downloadPage(homepage: unknown, os: SiteOs): string | null {
  if (typeof homepage !== 'string' || !URL.canParse(homepage)) return null;
  const site = new URL(homepage);
  if (site.protocol !== 'https:') return null;
  // a trailing slash, so `download/` goes under the homepage's path and doesn't replace its end
  if (!site.pathname.endsWith('/')) site.pathname += '/';
  const page = new URL('download/', site);
  page.searchParams.set('os', os);
  return page.href;
}

/**
 * The latest GitHub release when it is newer than `current`, with the site's download page for
 * `os`, or null: also when it can't be told (offline, rate-limited, an odd tag, no homepage), as a
 * missed check only means no prompt.
 */
export async function newerRelease(
  current: string,
  fetchFn: typeof fetch = fetch,
  os: SiteOs = siteOsOf(process.platform),
): Promise<NewerRelease | null> {
  const json = async (url: string): Promise<Record<string, unknown>> => {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  };
  try {
    const [release, repo] = await Promise.all([
      json(`${API}/releases/latest`),
      json(API),
    ]);
    const tag = release.tag_name;
    if (typeof tag !== 'string' || !isNewer(tag, current)) return null;
    const url = downloadPage(repo.homepage, os);
    return url ? { version: tag.replace(/^v/, ''), url } : null;
  } catch {
    return null;
  }
}
