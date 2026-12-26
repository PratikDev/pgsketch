/* global document, navigator, fetch, setTimeout, location, matchMedia, URLSearchParams */
// userAgentData is Chromium-only; Firefox and Safari fall back to the userAgent string.
const platform = navigator.userAgentData?.platform ?? navigator.userAgent;
// null on any other OS: its buttons keep the releases-page fallback.
const os = /win/i.test(platform)
  ? 'windows'
  : /linux/i.test(platform) && !/android/i.test(platform)
    ? 'linux'
    : null;
const files = {
  linux: { name: 'Linux', ext: '.deb' },
  windows: { name: 'Windows', ext: '.exe' },
};
const osFor = {
  primary: os ?? 'linux',
  secondary: os === 'windows' ? 'linux' : 'windows',
};

for (const btn of document.querySelectorAll('[data-download]')) {
  const target = osFor[btn.dataset.download];
  if (os) btn.dataset.os = target;
  const small = document.createElement('small');
  small.textContent = files[target].ext;
  btn.replaceChildren(`Download for ${files[target].name} `, small);
}

// Copy buttons of the install commands on the download page.
for (const btn of document.querySelectorAll('[data-copy]')) {
  btn.addEventListener('click', () => {
    const icon = btn.querySelector('img');
    const command = btn.closest('.oneliner').querySelector('[data-command]');
    navigator.clipboard
      .writeText(command.innerText)
      .then(() => {
        icon.src = icon.src.replace('copy.svg', 'check.svg');
        setTimeout(
          () => (icon.src = icon.src.replace('check.svg', 'copy.svg')),
          1500,
        );
      })
      .catch(() => {});
  });
}

// Point the buttons at the latest release's files; on failure they keep the releases-page fallback.
fetch('https://api.github.com/repos/pratikdev/pgsketch/releases/latest')
  .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
  .then((release) => {
    for (const el of document.querySelectorAll('[data-version]'))
      el.textContent = release.tag_name;
    const asset = (ext) =>
      release.assets.find((a) => a.name.endsWith(ext))?.browser_download_url;
    // `_setup.exe`: the release also has the portable `.exe`
    const links = { linux: asset('.deb'), windows: asset('_setup.exe') };
    for (const btn of document.querySelectorAll('[data-os]')) {
      if (!links[btn.dataset.os]) continue;
      btn.href = links[btn.dataset.os];
      // A direct file download stays in this tab; the releases-page fallback opens a new one.
      btn.removeAttribute('target');
      btn.removeAttribute('rel');
    }
  })
  .catch(() => {});

// `?os=` from the app's update notice: scroll to that system's download and mark it. Any other value
// (`unknown` included) matches no card, so nothing moves.
const picked = { linux: 'linux', windows: 'windows' }[
  new URLSearchParams(location.search).get('os')
];
const card = picked && document.querySelector(`.card[data-os="${picked}"]`);
if (card) {
  card.classList.add('picked');
  card.scrollIntoView({
    block: 'center',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'auto'
      : 'smooth',
  });
}

// The changelog's files: each release's placeholder (`data-release`, made by `pnpm site:changelog`)
// gets a button per file of that GitHub release. On failure the "All files on GitHub" link stays.
const fileLists = new Map(
  [...document.querySelectorAll('[data-release]')].map((el) => [
    el.dataset.release,
    el,
  ]),
);
const fileLabels = [
  ['_setup.exe', 'Windows installer'],
  ['_portable.exe', 'Windows portable'],
  ['.deb', 'Debian, Ubuntu'],
  ['.AppImage', 'AppImage'],
];
if (fileLists.size)
  fetch('https://api.github.com/repos/pratikdev/pgsketch/releases?per_page=100')
    .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
    .then((releases) => {
      for (const release of releases) {
        const list = fileLists.get(release.tag_name);
        if (!list) continue;
        // in the order of fileLabels, any other file after them
        const rank = (asset) => {
          const i = fileLabels.findIndex(([end]) => asset.name.endsWith(end));
          return i === -1 ? fileLabels.length : i;
        };
        const buttons = [...release.assets]
          .sort((a, b) => rank(a) - rank(b))
          .map((asset) => {
            const btn = document.createElement('a');
            btn.className = 'btn sm';
            btn.href = asset.browser_download_url;
            btn.textContent = fileLabels[rank(asset)]?.[1] ?? asset.name;
            return btn;
          });
        list.prepend(...buttons);
      }
    })
    .catch(() => {});
