import { marked } from 'marked';

const REPO = 'https://github.com/pratikdev/pgsketch';
/** A release heading of CHANGELOG.md: `## 0.2.0 - 2026-12-26`. */
const RELEASE = /^## (\d+\.\d+\.\d+) - (\d{4}-\d{2}-\d{2})$/;

export interface Release {
  version: string;
  date: string;
  /** The markdown under the heading. */
  body: string;
}

/**
 * The released versions of a changelog, newest first as written. Its introduction and an
 * `## Unreleased` section are left out; any other `## ` heading is an error, so a typo in a
 * heading fails the build instead of dropping a release.
 */
export function releasesOf(markdown: string): Release[] {
  const releases: Release[] = [];
  let current: Release | null = null;
  let skipping = true;
  for (const line of markdown.split('\n')) {
    if (line.startsWith('## ')) {
      const match = RELEASE.exec(line.trimEnd());
      skipping = !match;
      if (!match) {
        if (line.trim() !== '## Unreleased')
          throw new Error(`Not a release heading: ${line}`);
        current = null;
        continue;
      }
      current = { version: match[1]!, date: match[2]!, body: '' };
      releases.push(current);
    } else if (!skipping && current) current.body += `${line}\n`;
  }
  return releases;
}

const longDate = (date: string): string =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** One release as a section, with an anchor and a placeholder that main.js fills with its files. */
export function releaseHtml({ version, date, body }: Release): string {
  const id = `v${version}`;
  return `<section class="release" id="${id}">
  <h2><a href="#${id}">${version}</a> <time datetime="${date}">${longDate(date)}</time></h2>
  <div class="files" data-release="${id}">
    <a target="_blank" rel="noopener noreferrer" class="link small" href="${REPO}/releases/tag/${id}">All files on GitHub</a>
  </div>
  ${marked.parse(body, { async: false }).trim()}
</section>`;
}

/** Replaces the one occurrence of `from` in `text`, and fails when there is none or more. */
function replaceOnce(text: string, from: string | RegExp, to: string): string {
  const count =
    typeof from === 'string'
      ? text.split(from).length - 1
      : (text.match(new RegExp(from, 'g')) ?? []).length;
  if (count !== 1)
    throw new Error(`Expected one ${String(from)} in the page, found ${count}`);
  // a function, so a `$` in the changelog is not read as a replacement pattern
  return text.replace(from, () => to);
}

/**
 * The changelog page, built on the download page so the header, footer and head stay the same:
 * its title, description, address, current link and main content are swapped.
 */
export function changelogPage(markdown: string, downloadPage: string): string {
  const main = `<main class="wrap changelog">
      <section class="hero">
        <h1>Changelog</h1>
        <p class="lede">What changed in each release of PGSketch.</p>
      </section>
      ${releasesOf(markdown).map(releaseHtml).join('\n')}
    </main>`;
  const steps: [string | RegExp, string][] = [
    [
      '<!doctype html>\n',
      // after the doctype: anything before it puts the page in quirks mode
      '<!doctype html>\n<!-- made by `pnpm site:changelog` from CHANGELOG.md: edit that, not this file -->\n',
    ],
    [/<title>[^<]*<\/title>/, '<title>PGSketch changelog</title>'],
    [
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      '<meta name="description" content="What changed in each release of PGSketch, with its downloads." />',
    ],
    [
      'href="https://pgsketch.pages.dev/download/"',
      'href="https://pgsketch.pages.dev/changelog/"',
    ],
    [
      '<a class="link" href="./" aria-current="page">Download</a>',
      '<a class="link" href="../download/">Download</a>',
    ],
    [
      '<a class="link" href="../changelog/">Changelog</a>',
      '<a class="link" href="./" aria-current="page">Changelog</a>',
    ],
    [/<main class="wrap downloads">[\s\S]*<\/main>/, main],
  ];
  return steps.reduce(
    (text, [from, to]) => replaceOnce(text, from, to),
    downloadPage,
  );
}
