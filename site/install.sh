#!/bin/sh
# Installs (or upgrades) PGSketch on Debian-based Linux, x86_64:
#   curl -fsSL https://pgsketch.pages.dev/install.sh | sh
# PGSKETCH_VERSION=0.1.1 picks a version; the default is the latest release.
set -eu

REPO=pratikdev/pgsketch
RELEASES=https://github.com/$REPO/releases

die() {
  printf 'pgsketch install: %s\n' "$1" >&2
  printf 'Download it by hand from %s\n' "$RELEASES" >&2
  exit 1
}

# Prints "<sha256> <url>" of the release's _amd64.deb.
# shortcut: reads the API JSON with sed instead of jq, which is rarely installed; breaks only if GitHub renames the fields.
deb_asset() {
  # one line per JSON object segment; an asset's digest and URL sit in the same one, after its nested uploader object
  tr -d '\n' | tr '{}' '\n\n' | grep '_amd64\.deb"' | grep '"browser_download_url"' | head -n 1 |
    sed -n 's/.*"digest": *"sha256:\([0-9a-f]\{64\}\)".*"browser_download_url": *"\([^"]*\)".*/\1 \2/p'
}

main() {
  [ "$(uname -s)" = Linux ] || die "this script is for Linux; on Windows use the .exe installer."
  case "$(uname -m)" in x86_64 | amd64) ;; *) die "only x86_64 builds exist." ;; esac
  command -v apt-get >/dev/null 2>&1 && command -v dpkg >/dev/null 2>&1 ||
    die "apt and dpkg were not found; the .deb needs a Debian-based system."
  for cmd in curl sha256sum; do
    command -v "$cmd" >/dev/null 2>&1 || die "$cmd is needed."
  done

  if [ "$(id -u)" -eq 0 ]; then
    sudo=
  elif command -v sudo >/dev/null 2>&1; then
    sudo=sudo
  else
    die "run this as root or install sudo."
  fi

  if [ -n "${PGSKETCH_VERSION:-}" ]; then
    api=https://api.github.com/repos/$REPO/releases/tags/v${PGSKETCH_VERSION#v}
  else
    api=https://api.github.com/repos/$REPO/releases/latest
  fi
  json=$(curl -fsSL "$api") || die "could not read the release from GitHub."
  asset=$(printf '%s\n' "$json" | deb_asset)
  [ -n "$asset" ] || die "the release has no .deb with a SHA-256."
  sha=${asset%% *}
  url=${asset#* }
  file=${url##*/}

  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' INT TERM
  # apt reads the file as the _apt user; a readable folder spares its "unsandboxed download" note
  chmod 755 "$tmp"

  echo "Downloading $file"
  curl -fL --progress-bar -o "$tmp/$file" "$url" || die "the download failed."
  echo "$sha  $tmp/$file" | sha256sum -c --quiet - || die "the SHA-256 of $file does not match the release."

  echo "Installing $file"
  $sudo apt-get install -y "$tmp/$file"

  version=${file#pgsketch_}
  echo "PGSketch v${version%%_*} installed. Launch it from your app menu or run pgsketch."
}

# everything runs from here, so a download cut off mid-way runs nothing
main "$@"
