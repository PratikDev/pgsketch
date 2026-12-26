# Changelog

All notable changes to pgsketch are listed here. Versions follow [semantic versioning](https://semver.org/).

## 0.2.0 - 2026-12-26

### Added

- **Undo and redo.** Ctrl+Z undoes an edit and Ctrl+Y redoes it, or use the new buttons in the top bar. The last 100 edits can be undone; moving tables is not undone.
- **Update notice.** At startup PGSketch checks GitHub once for a newer release, and if there is one, a notice offers a Download button that opens the download page for your system. It shows nothing when offline.
- **Settings.** A settings button in the top bar, and on the Connect screen, opens a dialog with:
  - **Theme**: light, dark or follow the system (the default). In dark mode the SQL panel uses One Dark highlight colours.
  - **Compact tables**: the zoom below which tables are drawn compact: never, 30%, 50%, 70% (the default) or 100%.
  - **Change checks**: how often the database is checked for changes: every 3 s (the default), 10 s, 30 s, 1 min or never. Generate SQL and Validate still check before they run.
  - **Validate**: the lock timeout (default 3 s) and statement timeout (default 30 s) of the dry run, and whether to ask before validating on a remote server.

### Fixed

- Loading a schema, checking for changes and Validate no longer hang while another session holds a lock on a table; they give up after a few seconds and say why.

### Changed

- **Large schemas are much faster.** On a 1,000-table database, the first tables show in about 1 second instead of 84, dragging the canvas runs at 60 fps instead of 2–25, and renaming a column takes a fraction of a second instead of over a minute. Only the tables on the screen are drawn.
- **Quicker automatic arrangement for schemas of more than 500 tables.** It takes a few seconds instead of about ten for 2,000 tables, and the tables can end up placed a little differently than before.
- **The first view and the fit view button show where the tables start** when the whole schema can't fit on the screen, instead of a zoomed-out view where nothing can be read.

## 0.1.1 - 2026-11-06

### Added

- **Windows installer** (`pgsketch_0.1.1_x64_setup.exe`): per-user install, no admin needed. It is not code-signed yet, so SmartScreen will warn: click "More info", then "Run anyway". Unix-socket connections are not available on Windows.
- **MIT license**: the license text and the Geist font license now ship inside both packages.

### Fixed

- The program shows the pgsketch icon on Windows instead of the default Electron icon.

## 0.1.0 - 2026-10-31

First release: connect to a Postgres 14+ database, edit its schema on a canvas, and get the migration SQL. pgsketch never applies anything to your database.
