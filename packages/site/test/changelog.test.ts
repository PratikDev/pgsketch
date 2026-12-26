import { describe, expect, test } from 'vitest';
import { changelogPage, releaseHtml, releasesOf } from '../src/changelog.ts';

const CHANGELOG = `# Changelog

Intro text.

## Unreleased

- Not out yet.

## 0.2.0 - 2026-12-26

### Added

- **Settings.** Costs $5 nothing.

## 0.1.0 - 2026-10-31

First release.
`;

const SHELL = `<!doctype html>
<html>
  <head>
    <title>Download PGSketch</title>
    <meta
      name="description"
      content="Download it."
    />
    <link rel="canonical" href="https://pgsketch.pages.dev/download/" />
  </head>
  <body>
    <a class="link" href="./" aria-current="page">Download</a>
    <a class="link" href="../changelog/">Changelog</a>
    <main class="wrap downloads"><p>cards</p></main>
  </body>
</html>
`;

describe('releasesOf', () => {
  test('gives the released versions, without the introduction or Unreleased', () => {
    const releases = releasesOf(CHANGELOG);
    expect(releases.map(({ version, date }) => [version, date])).toEqual([
      ['0.2.0', '2026-12-26'],
      ['0.1.0', '2026-10-31'],
    ]);
    expect(releases[0]!.body).toContain('**Settings.**');
    expect(releases[0]!.body).not.toContain('Not out yet');
  });

  test('a heading that is not a release fails instead of dropping it', () => {
    expect(() => releasesOf('## 0.3.0 (soon)\n')).toThrow(
      'Not a release heading',
    );
  });
});

test('a release has an anchor, a readable date, its files placeholder and its notes', () => {
  const html = releaseHtml(releasesOf(CHANGELOG)[0]!);
  expect(html).toContain('<section class="release" id="v0.2.0">');
  expect(html).toContain('<a href="#v0.2.0">0.2.0</a>');
  expect(html).toContain('<time datetime="2026-12-26">26 December 2026</time>');
  expect(html).toContain('data-release="v0.2.0"');
  expect(html).toContain(
    'href="https://github.com/pratikdev/pgsketch/releases/tag/v0.2.0"',
  );
  expect(html).toContain('<h3>Added</h3>');
  expect(html).toContain('<strong>Settings.</strong>');
});

describe('changelogPage', () => {
  test('swaps the download page for the changelog, keeping the rest', () => {
    const page = changelogPage(CHANGELOG, SHELL);
    expect(page.startsWith('<!doctype html>\n<!-- made by')).toBe(true);
    expect(page).toContain('<title>PGSketch changelog</title>');
    expect(page).toContain('href="https://pgsketch.pages.dev/changelog/"');
    expect(page).toContain('<a class="link" href="../download/">Download</a>');
    expect(page).toContain(
      '<a class="link" href="./" aria-current="page">Changelog</a>',
    );
    expect(page).not.toContain('cards');
    expect(page).toContain('id="v0.1.0"');
    // a `$` in the notes is kept as it is, not read as a replacement pattern
    expect(page).toContain('Costs $5 nothing.');
  });

  test('a download page that no longer has what is swapped fails', () => {
    expect(() =>
      changelogPage(CHANGELOG, SHELL.replace('<title>', '<title data-x>')),
    ).toThrow('Expected one');
  });
});
