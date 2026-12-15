# pgsketch

Runs [PGSketch](https://pgsketch.pages.dev), a visual Postgres schema editor, without installing it:

```sh
npx pgsketch@latest
```

Linux and Windows (x64) only for now. There is no macOS build yet, so this won't run on a Mac.

It downloads the latest release's single-file build (the AppImage on Linux, the portable `.exe` on Windows, both x64), checks its SHA-256 against the one GitHub publishes, keeps it in your cache folder (`~/.cache/pgsketch-npx` or `%LOCALAPPDATA%\pgsketch-npx`) and starts it. Later runs start the cached copy until a new release comes out.

`PGSKETCH_VERSION=0.1.1 npx pgsketch@latest` runs a given release.

To install PGSketch instead, see the [download page](https://pgsketch.pages.dev/download/).
