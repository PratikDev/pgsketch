#!/usr/bin/env node
// @ts-check
/* global console, process, fetch */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  assetSuffix,
  cacheDir,
  findAsset,
  releaseError,
  releaseUrl,
} from './release.js';

/**
 * @param {string} message
 * @returns {never}
 */
function fail(message) {
  console.error(`pgsketch: ${message}`);
  console.error(
    'Download it by hand from https://github.com/pratikdev/pgsketch/releases',
  );
  process.exit(1);
}

/**
 * Downloads to a `.part` file and keeps it only if its SHA-256 matches the release.
 * @param {import('./release.js').Download} asset
 * @param {string} dir
 * @param {string} file
 */
async function download(asset, dir, file) {
  await mkdir(dir, { recursive: true });
  console.error(`Downloading ${asset.name}`);
  const res = await fetch(asset.url).catch(() => undefined);
  if (!res?.ok || !res.body) fail('the download failed.');
  const hash = createHash('sha256');
  const part = `${file}.part`;
  await pipeline(
    Readable.fromWeb(res.body),
    new Transform({
      transform(chunk, _encoding, done) {
        hash.update(chunk);
        done(null, chunk);
      },
    }),
    createWriteStream(part, { mode: 0o755 }),
  );
  if (hash.digest('hex') !== asset.sha) {
    await rm(part, { force: true });
    fail(`the SHA-256 of ${asset.name} does not match the release.`);
  }
  // each build is over 100 MB, so older versions go once a newer one is in place
  for (const old of await readdir(dir)) {
    if (old !== `${asset.name}.part`) await rm(join(dir, old), { force: true });
  }
  await rename(part, file);
}

// shortcut: looks for libfuse 2 in the usual Debian, Fedora and Arch folders; a miss only costs the slower start below
function hasFuse() {
  return (
    existsSync('/dev/fuse') &&
    [
      '/lib/x86_64-linux-gnu',
      '/usr/lib/x86_64-linux-gnu',
      '/usr/lib64',
      '/usr/lib',
    ].some((dir) => existsSync(join(dir, 'libfuse.so.2')))
  );
}

async function main() {
  const suffix = assetSuffix(process.platform, process.arch);
  if (!suffix) {
    fail(
      `there is no build for ${process.platform} ${process.arch}; only Linux and Windows x64.`,
    );
  }
  const version = process.env.PGSKETCH_VERSION;
  const res = await fetch(releaseUrl(version), {
    headers: { accept: 'application/vnd.github+json' },
  }).catch(() => undefined);
  if (!res?.ok) fail(releaseError(res?.status, version));
  // GitHub's response; a missing `assets` throws and is reported by the catch below
  const release = /** @type {{ assets: import('./release.js').Asset[] }} */ (
    await res.json()
  );
  const asset = findAsset(release, suffix);
  if (!asset) fail(`the release has no ${suffix} with a SHA-256.`);

  const dir = cacheDir(process.platform, process.env, homedir());
  const file = join(dir, asset.name);
  if (!existsSync(file)) await download(asset, dir, file);

  // an AppImage mounts itself with FUSE, which Ubuntu 22.04 and later lack by default; without it,
  // it unpacks itself to a temporary folder on each start instead
  const env =
    process.platform === 'linux' && !hasFuse()
      ? { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' }
      : process.env;
  const child = spawn(file, process.argv.slice(2), { stdio: 'inherit', env });
  child.on('error', (err) => fail(`could not start ${file}: ${err.message}`));
  child.on('exit', (code) => process.exit(code ?? 1));
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
