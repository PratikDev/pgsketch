// Writes site/changelog/index.html from CHANGELOG.md. With --check it writes nothing and fails when
// the page is not what it would write, so CI catches a changelog edited without the page.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changelogPage } from './changelog.ts';

const root = (path: string): string =>
  fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const out = root('site/changelog/index.html');
const page = changelogPage(
  readFileSync(root('CHANGELOG.md'), 'utf8'),
  readFileSync(root('site/download/index.html'), 'utf8'),
);

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(out, 'utf8');
  } catch {
    // a missing page is out of date too
  }
  if (current !== page) {
    console.error(
      'site/changelog/index.html is out of date: run `pnpm site:changelog` and commit it',
    );
    process.exit(1);
  }
} else {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page);
  console.log('Wrote site/changelog/index.html');
}
