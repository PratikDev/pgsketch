/* global document, navigator, fetch, setTimeout */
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
      .writeText(command.textContent)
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
      if (links[btn.dataset.os]) btn.href = links[btn.dataset.os];
    }
  })
  .catch(() => {});
