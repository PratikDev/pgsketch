// @ts-check
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  assetSuffix,
  cacheDir,
  findAsset,
  releaseError,
  releaseUrl,
} from './release.js';

const sha = 'a'.repeat(64);
const asset = (/** @type {string} */ name, digest = `sha256:${sha}`) => ({
  name,
  digest,
  browser_download_url: `https://example.test/${name}`,
});

test('picks the build that runs without installing', () => {
  assert.equal(assetSuffix('linux', 'x64'), '_x86_64.AppImage');
  assert.equal(assetSuffix('win32', 'x64'), '_x64_portable.exe');
  assert.equal(assetSuffix('darwin', 'x64'), undefined);
  assert.equal(assetSuffix('linux', 'arm64'), undefined);
});

test('reads the latest release or a pinned one', () => {
  const api = 'https://api.github.com/repos/pratikdev/pgsketch/releases';
  assert.equal(releaseUrl(undefined), `${api}/latest`);
  assert.equal(releaseUrl(''), `${api}/latest`);
  assert.equal(releaseUrl('0.1.2'), `${api}/tags/v0.1.2`);
  assert.equal(releaseUrl('v0.1.2'), `${api}/tags/v0.1.2`);
});

test('says so when the pinned version does not exist', () => {
  const vague = 'could not read the release from GitHub.';
  assert.match(releaseError(404, '9.9.9'), /there is no release 9\.9\.9/);
  assert.equal(releaseError(404, undefined), vague);
  assert.equal(releaseError(403, '9.9.9'), vague);
  assert.equal(releaseError(undefined, '9.9.9'), vague);
});

test('finds the asset only with a SHA-256 digest', () => {
  const release = {
    assets: [
      asset('pgsketch_0.1.2_x64_setup.exe'),
      asset('pgsketch_0.1.2_x64_portable.exe'),
      asset('pgsketch_0.1.2_amd64.deb'),
    ],
  };
  assert.deepEqual(findAsset(release, '_x64_portable.exe'), {
    name: 'pgsketch_0.1.2_x64_portable.exe',
    url: 'https://example.test/pgsketch_0.1.2_x64_portable.exe',
    sha,
  });
  assert.equal(findAsset(release, '_x86_64.AppImage'), undefined);
  const unhashed = { assets: [asset('pgsketch_0.1.2_x86_64.AppImage', '')] };
  assert.equal(findAsset(unhashed, '_x86_64.AppImage'), undefined);
});

test('caches in the user cache folder', () => {
  assert.equal(
    cacheDir('linux', {}, '/home/u'),
    join('/home/u', '.cache', 'pgsketch-npx'),
  );
  assert.equal(
    cacheDir('linux', { XDG_CACHE_HOME: '/c' }, '/home/u'),
    join('/c', 'pgsketch-npx'),
  );
  assert.equal(
    cacheDir('win32', { LOCALAPPDATA: 'L' }, 'H'),
    join('L', 'pgsketch-npx'),
  );
});
