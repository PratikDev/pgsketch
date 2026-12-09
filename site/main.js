/* global document, navigator, fetch */
// userAgentData is Chromium-only; Firefox and Safari fall back to the userAgent string.
const platform = navigator.userAgentData?.platform ?? navigator.userAgent;
const os = /win/i.test(platform) ? 'windows' : 'linux';
const files = {
  linux: { name: 'Linux', ext: '.deb' },
  windows: { name: 'Windows', ext: '.exe' },
};
const osFor = {
  primary: os,
  secondary: os === 'windows' ? 'linux' : 'windows',
};

for (const btn of document.querySelectorAll('[data-download]')) {
  const target = osFor[btn.dataset.download];
  btn.dataset.os = target;
  // data-short buttons keep their own label ("Download")
  if (!btn.hasAttribute('data-short')) {
    const small = document.createElement('small');
    small.textContent = files[target].ext;
    btn.replaceChildren(`Download for ${files[target].name} `, small);
  }
}

// Point the buttons at the latest release's files; on failure they keep the releases-page fallback.
fetch('https://api.github.com/repos/pratikdev/pgsketch/releases/latest')
  .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
  .then((release) => {
    for (const el of document.querySelectorAll('[data-version]'))
      el.textContent = release.tag_name;
    const asset = (ext) =>
      release.assets.find((a) => a.name.endsWith(ext))?.browser_download_url;
    const links = { linux: asset('.deb'), windows: asset('.exe') };
    for (const btn of document.querySelectorAll('[data-os]')) {
      if (links[btn.dataset.os]) btn.href = links[btn.dataset.os];
    }
  })
  .catch(() => {});
