import { describe, expect, test } from 'vitest';
import { isNewer, newerRelease, siteOsOf } from './update-check';

describe('isNewer', () => {
  test.each([
    ['v0.2.0', '0.1.1', true],
    ['0.10.0', '0.9.9', true],
    ['v1.0.0', '0.99.0', true],
    ['v0.1.1', '0.1.1', false],
    ['v0.1.0', '0.1.1', false],
    ['v0.2.0-beta.1', '0.1.1', false],
    ['latest', '0.1.1', false],
  ])('%s over %s is %s', (latest, current, newer) => {
    expect(isNewer(latest, current)).toBe(newer);
  });
});

test.each([
  ['win32', 'windows'],
  ['linux', 'linux'],
  ['darwin', 'unknown'],
  ['freebsd', 'unknown'],
] as const)('%s is %s on the site', (platform, os) => {
  expect(siteOsOf(platform)).toBe(os);
});

/** GitHub's API, answering the latest release and the repository from these bodies. */
const github =
  (release: unknown, repo: unknown, status = 200): typeof fetch =>
  async (input) =>
    new Response(
      JSON.stringify(
        String(input).endsWith('/releases/latest') ? release : repo,
      ),
      { status },
    );

const v020 = { tag_name: 'v0.2.0' };
const site = { homepage: 'https://pgsketch.pages.dev/' };

describe('newerRelease', () => {
  test('a newer release gives its version and the download page of the homepage for the OS', async () => {
    expect(await newerRelease('0.1.1', github(v020, site), 'windows')).toEqual({
      version: '0.2.0',
      url: 'https://pgsketch.pages.dev/download/?os=windows',
    });
    expect(
      (await newerRelease('0.1.1', github(v020, site), 'unknown'))?.url,
    ).toBe('https://pgsketch.pages.dev/download/?os=unknown');
  });

  test('a homepage with a path keeps it', async () => {
    const home = { homepage: 'https://example.com/pgsketch' };
    expect(
      (await newerRelease('0.1.1', github(v020, home), 'linux'))?.url,
    ).toBe('https://example.com/pgsketch/download/?os=linux');
  });

  test.each([
    ['the same version', '0.2.0', github(v020, site)],
    ['an error answer', '0.1.1', github(v020, site, 403)],
    ['no homepage', '0.1.1', github(v020, { homepage: null })],
    [
      'a homepage that is not https',
      '0.1.1',
      github(v020, { homepage: 'http://x.dev' }),
    ],
    [
      'a failed request',
      '0.1.1',
      async () => {
        throw new TypeError('fetch failed');
      },
    ],
  ])('%s gives null', async (_, current, fetchFn) => {
    expect(await newerRelease(current, fetchFn, 'linux')).toBeNull();
  });
});
