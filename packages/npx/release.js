// @ts-check
import { join } from 'node:path';

const API = 'https://api.github.com/repos/pratikdev/pgsketch/releases';

/**
 * @typedef {{ name: string, digest?: string | null, browser_download_url: string }} Asset
 * @typedef {{ name: string, url: string, sha: string }} Download
 */

/**
 * The end of the name of the release file that runs without installing on this system.
 * @param {string} platform
 * @param {string} arch
 */
export function assetSuffix(platform, arch) {
  if (arch !== 'x64') return undefined;
  if (platform === 'linux') return '_x86_64.AppImage';
  if (platform === 'win32') return '_x64_portable.exe';
  return undefined;
}

/** @param {string | undefined} version  `PGSKETCH_VERSION`; the latest release when empty */
export function releaseUrl(version) {
  return version
    ? `${API}/tags/v${version.replace(/^v/, '')}`
    : `${API}/latest`;
}

/**
 * Why the release could not be read.
 * @param {number | undefined} status  GitHub's answer; undefined when it could not be reached
 * @param {string | undefined} version  `PGSKETCH_VERSION`
 */
export function releaseError(status, version) {
  return version && status === 404
    ? `there is no release ${version} (from PGSKETCH_VERSION).`
    : 'could not read the release from GitHub.';
}

/**
 * @param {{ assets: Asset[] }} release
 * @param {string} suffix
 * @returns {Download | undefined}
 */
export function findAsset(release, suffix) {
  const asset = release.assets.find((a) => a.name.endsWith(suffix));
  const sha = asset?.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1];
  return asset && sha
    ? { name: asset.name, url: asset.browser_download_url, sha }
    : undefined;
}

/**
 * @param {string} platform
 * @param {Record<string, string | undefined>} env
 * @param {string} home
 */
export function cacheDir(platform, env, home) {
  const root =
    platform === 'win32'
      ? (env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'))
      : (env.XDG_CACHE_HOME ?? join(home, '.cache'));
  return join(root, 'pgsketch-npx');
}
