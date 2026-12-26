# Developing PGSketch

You need Node 24, pnpm, and Docker for the database tests. How the code fits together is in [architecture.md](architecture.md).

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts the app with hot reload. `pnpm dev:tmp` does the same with an empty data folder made for that run, so your saved connections and drafts are untouched (and, as it has its own single-instance lock, it can run beside an installed PGSketch).

## A database to open

`pnpm db:setup` starts a throwaway Postgres 16 in Docker and loads the schema the screenshots use ([`basic.sql`](../packages/core/test/fixtures/basic.sql)) into a database called `pgsketch`. Connect with host `localhost`, port `5432`, user `postgres`, password `test`. Set `PG_VERSION`, `PG_PORT`, `PG_PASSWORD` or `PG_DATABASE` to change them. `pnpm db:up`, `pnpm db:load` (which recreates the database, so it can be run again) and `pnpm db:down` (which removes the server and its data) are the steps on their own. `pnpm db:psql` opens psql on the database inside the container.

## Commands

| Command                                       | What it does                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `pnpm lint`                                   | ESLint and a Prettier check                                                                      |
| `pnpm typecheck`                              | Type checks every package                                                                        |
| `pnpm test`                                   | Unit and component tests (no Docker)                                                             |
| `pnpm --filter @pgsketch/core test:db`        | Postgres tests in Docker; set `PG_VERSION` to 14-18                                              |
| `pnpm --filter @pgsketch/desktop test:e2e`    | Builds the app and runs the Playwright tests; needs a display (`xvfb-run` on a server)           |
| `pnpm --filter @pgsketch/desktop package`     | Builds the `.deb` and the AppImage in `apps/desktop/dist/`                                       |
| `pnpm --filter @pgsketch/desktop package:win` | Builds the `_setup.exe` and the portable `.exe` in `apps/desktop/dist/`; run it on Windows       |
| `bash apps/desktop/scripts/check-deb.sh`      | Installs that `.deb` on clean Ubuntu and Debian images in Docker and starts it                   |
| `pnpm site:changelog`                         | Writes the site's `changelog/index.html` from `CHANGELOG.md`; `--check` only says if it is stale |

`site/changelog/index.html` is generated, never edited. Run `pnpm site:changelog` and commit the result whenever `CHANGELOG.md` or `site/download/index.html` changes (the page is built on the download page). CI fails when you forget.

## How it is tested

The test that matters most is the round trip: apply a generated migration to a database at state A, read the database again, and the result must equal the edited state B. It runs on hand-written cases and on random models and edits (`fast-check`: 200 runs on every push, 2,000 per Postgres version every night), against real Postgres 14, 15, 16, 17 and 18 in containers.

Around it: unit tests for quoting, types, validation, the diff of every object kind, ordering and the risk matrix; snapshot tests of the rendered SQL; database tests for introspection, the fingerprint, normalization and the validator; a coverage test that fails if the fingerprint stops covering a catalog table that introspection reads; component tests for the editors; end-to-end tests that drive the real Electron app (connect, edit, generate, validate, persistence, change detection); and a smoke test of the built `.deb`. Every test starts from a fixture of a realistic schema: two schemas, a cross-schema foreign key, a self-reference, an enum, composite keys, a view, a partial index, a generated column, both identity kinds and a `serial`.

## The pictures in the README

The screenshots come from `PGSKETCH_SCREENSHOTS=1 pnpm --filter @pgsketch/desktop test:e2e e2e/screenshots.spec.ts`. The animations in `docs/media/` come from `PGSKETCH_RECORDINGS=1 pnpm --filter @pgsketch/desktop test:e2e e2e/recordings.spec.ts`, which drives the app and needs `ffmpeg`. The canvas picture at the top of the README is the site's `site/assets/canvas.png`, taken by hand. The icon in `apps/desktop/build/icon.png` is the source for the sizes in `build/icons/`; run `apps/desktop/scripts/make-icons.sh` after changing it.
