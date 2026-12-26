# Decisions

Decisions made while building. The settled 0.1.0 decisions are in the build plan's Decisions table. Times are the commit time of the phase (UTC+6) or, for work not committed yet, the time it was done.

## TypeScript pinned to 6.0.x

**Date & time:** 2026-10-23 21:34 (A1)

The latest TypeScript (7.0.2) installed first, but `typescript-eslint` 8.72.0 refuses to run on it and `pnpm lint` crashed. `typescript` is pinned to `~6.0.0`, the range typescript-eslint supports.

**Rationale:** lint must work, and typescript-eslint does not support TS 7 yet. Revisit when it does.

## Strict TypeScript, Prettier for everything but `docs/`, and a minimal ESLint setup

**Date & time:** 2026-10-23 21:34 (A1)

The base TypeScript config is strict and also turns on `noUncheckedIndexedAccess` and `verbatimModuleSyntax`. Prettier uses single quotes and trailing commas, and `.prettierignore` lists `docs/`, so the plan and this log are formatted by hand while everything else, including `AGENTS.md`, is checked by `pnpm lint`. ESLint uses typescript-eslint's recommended rules only: no type-aware rules, and none of the template's React rules (`react-hooks`, `react-refresh`).

**Rationale:** one small config that works for both packages. Indexing that can return `undefined` is where most of the model code's bugs would hide, and prose tables in `docs/` should not be reflowed. The React rules were dropped with the template's own ESLint config and are worth adding once the renderer has real code.

## No `"type": "module"` in the desktop app

**Date & time:** 2026-10-24 00:39 (A3)

`apps/desktop/package.json` has no `"type"` field, so electron-vite builds the main and preload scripts as CommonJS (`index.js`).

**Rationale:** with `"type": "module"` the preload was built as `index.mjs` while the main process loads `index.js`, so the window opened with no `window.electron`. The plan's `sandbox: true` also requires a CommonJS preload.

## Preload is context-isolated only; template `sandbox: false` kept for now

**Date & time:** 2026-10-24 00:39 (A3)

The preload uses `contextBridge` only. The template's non-isolated fallback branch was removed. `sandbox: false` from the template stays in `src/main/index.ts` until phase I2.

**Rationale:** the fallback branch needed `@ts-ignore` and can never run under the security baseline. Switching to `sandbox: true` belongs with the typed preload bridge in I2.

## Renderer alias is `@/*`, not `@renderer/*`

**Date & time:** 2026-10-24 01:20 (A4)

The path alias in the desktop app is `@` and maps to `src/renderer/src` in `electron.vite.config.ts`, `tsconfig.json` and `tsconfig.web.json`.

**Rationale:** the shadcn CLI needs an `@/*` alias in `tsconfig.json`.

## shadcn initialised with the `radix-nova` preset through a temporary stub

**Date & time:** 2026-10-24 01:20 (A4)

`shadcn init` could not detect the electron-vite layout. It was run with a throwaway `vite.config.ts` stub (since deleted) and the `nova` preset on the `radix` base, which produced `components.json` with style `radix-nova`.

**Rationale:** the plan uses Radix popovers, and the stub was the smallest way to let the CLI generate the standard files.

## Desktop test setup

**Date & time:** 2026-10-24 01:29 (A5/A6)

Component tests run in Vitest with jsdom from their own `vitest.config.ts` (not the electron-vite config), with the setup file at `src/renderer/src/test-setup.ts`, next to the code, rather than the plan's `renderer/test-setup.ts`. `test:e2e` builds the app first because Playwright launches `out/main/index.js`. The window title is now `pgsketch` so the E2E spec has something to check.

**Rationale:** the renderer's source root is `src/renderer/src` in this template, and the E2E test must run the real build.

## Electron binary download skipped in non-E2E CI jobs

**Date & time:** 2026-10-24 01:31 (A7)

The `check` and `db` jobs set `ELECTRON_SKIP_BINARY_DOWNLOAD=1`. Only the `e2e` job downloads Electron.

**Rationale:** lint, typecheck, unit and DB tests never launch Electron, and the download costs minutes per job.

## CI runs on every push and pull request, with a Postgres matrix and an xvfb E2E job

**Date & time:** 2026-10-24 01:45 (A7/A9)

`ci.yml` has three jobs on `ubuntu-latest`: `check` (lint, typecheck, unit and component tests), `db` (Postgres 14 to 18 with `fail-fast: false`, so one bad version doesn't hide the others) and `e2e` (under `xvfb-run --auto-servernum`). Node is 24 and pnpm comes from `packageManager`. The runner image is not pinned.

**Rationale:** the plan asks for these three checks, and an unpinned runner keeps security updates flowing at the cost of an occasional image change.

## Docker-based DB tests split from the default test run

**Date & time:** 2026-10-24 01:43 (A8)

DB tests are named `*.db.test.ts`. `pnpm test` excludes them and `pnpm --filter @pgsketch/core test:db` runs them. CI runs `test:db` as a Postgres 14-18 matrix.

**Rationale:** the default test run, and the first CI job, stay fast and don't need Docker.

## Unneeded dependency build scripts denied

**Date & time:** 2026-10-24 01:43 (A8)

`cpu-features`, `protobufjs` and `ssh2` are set to `false` under `allowBuilds` in `pnpm-workspace.yaml`.

**Rationale:** pnpm 12 blocks dependency build scripts and refuses the install until each is approved or denied. These come in through Testcontainers and nothing here needs their build steps.

## `unmodeledId` helper with a kind prefix

**Date & time:** 2026-10-24 02:23 (B2)

Unmodeled objects get IDs of the form `u:<kind>:<oid>`, for example `u:view:8`. The plan's ID list did not cover them.

**Rationale:** their OIDs come from different catalogs (`pg_proc`, `pg_trigger`, ...), so the same number could collide without the kind.

## Quoting rejects empty names and NUL, and uses `E'...'` for backslashes

**Date & time:** 2026-10-24 02:23 (B3)

`quoteIdent` throws on an empty name, and both quote functions throw on a NUL character. `quoteLiteral` emits an `E'...'` string with doubled backslashes whenever the value contains a backslash.

**Rationale:** Postgres cannot hold either of those characters, so the output would be invalid SQL. The `E'...'` form stays correct whether or not `standard_conforming_strings` is on, which a DB test checks against real Postgres.

## Built-in type names use short SQL aliases in the model

**Date & time:** 2026-10-24 02:36 (B4)

`parsePgType` turns `format_type` text into `PgType` with the names the type picker offers: `varchar`, `bpchar`, `timestamp`, `timestamptz`, `time`, `timetz` and `varbit`. Other built-ins keep their `format_type` spelling (`integer`, `double precision`, `"char"`, `interval day to second`). Types with a schema keep their own name and are always quoted when rendered.

**Rationale:** the plan's examples and the risk tables use these short names, and each one renders back to valid SQL with the same meaning (for example `bpchar(10)` is `character(10)`). A DB test checks that parse then render gives the same `format_type` on real Postgres.

## Non-integer type modifiers are not representable and throw

**Date & time:** 2026-10-24 02:36 (B4)

`parsePgType` throws on modifiers like PostGIS `geometry(Point,4326)`, because `PgType.params` only holds integers. `renderPgType` also rejects built-in names that aren't plain lowercase words and parameters that aren't non-negative integers.

**Rationale:** failing loudly is safer than silently dropping the modifier, and rendering a name unquoted must never carry SQL. Phase C5 (columns query) has to catch this error and mark the column read-only; the plan has no read-only reason for it yet, so C5 will need to add one.

## Validation checks more than the plan lists, and skips read-only foreign keys

**Date & time:** 2026-10-24 02:52 (B5/B6)

`validateModel` also reports duplicate schema names and duplicate column names within a table, and treats constraint names as unique per table across all kinds (PK, unique, check, FK, exclusion), not just check and FK. Exclusion constraints join the relation namespace like PK and unique ones, since they create an index. Foreign keys that are read-only (deferrable, `NOT VALID`, `MATCH FULL`) are not checked for a target key or column types. A read-only unique index counts as an FK target unless it is partial, expression-based or not a B-tree, and for those a subset of its columns is enough.

**Rationale:** the plan's list leaves out obvious collisions Postgres rejects. Read-only objects are preserved as they are in the database, so an error on them would block SQL generation for a state that is already valid. A read-only index lists every column it touches (INCLUDE columns too), so exact matching would wrongly reject valid keys.

## Validation lives in three files; FK type compatibility is shared

**Date & time:** 2026-10-24 02:52 (B5/B6)

The plan puts validation in `model/validate.ts`. The name rules are in `model/validate-names.ts`, the error types in `model/errors.ts`, and the FK type rule in `model/fk-types.ts`.

**Rationale:** keeps each file short, and phase E10 (the FK type-change rule) needs the same compatibility check.

## FK type compatibility is a table taken from Postgres

**Date & time:** 2026-10-24 02:52 (B6)

`fkTypesCompatible(fkType, keyType)` is a directed table of built-in types, plus "same type, any length or precision". Numbers and times only go one way: an integer column can reference a numeric or float key but not the reverse, and `time` can reference `timetz` or `interval` but not the reverse. `text`, `varchar` and `bpchar` match each other, as do `date`, `timestamp` and `timestamptz`. Arrays and user-defined types (enums, domains) only match the exact same type. `test/fk-types.db.test.ts` checks all 676 pairs of 26 common types against real Postgres and passes on 14, 16 and 18.

**Rationale:** my first guess (two symmetric families) was wrong for 27 pairs. A wrong "incompatible" blocks a valid migration and a wrong "compatible" only shows up later in Validate, so the table follows what Postgres accepts. Types not in the matrix (for example `bit`, `inet`) only match themselves until they are tested.

## Auto-names follow Postgres's two namespaces, not the plan's single "per schema" rule

**Date & time:** 2026-10-24 03:09 (B7)

`assignNames` picks a free name for PK, unique and index objects among all relation names in the schema (tables, indexes, views, sequences, PK/unique names), and for FK and check objects among all constraint names in the schema, across tables. So a foreign key on `a(b_c)` and one on `a_b(c)` get `a_b_c_fkey` and `a_b_c_fkey1`. Validation (B5) still only requires constraint names to be unique per table, which is what Postgres enforces.

**Rationale:** this is what Postgres itself does when choosing a default name; a DB test over six scenarios (repeats, very long names, multibyte names, cross-table collisions, names already taken) matches it exactly on 14, 16 and 18. Breaking the namespace rule makes three scenarios fail.

## Auto-names are assigned in a fixed order

**Date & time:** 2026-10-24 03:09 (B7)

Objects are named in the order schema name, table name, kind (PK, unique, FK, check, index), column names, then id. Collision numbers depend on that order, not on object ids or when they were added.

**Rationale:** the plan asks for deterministic collision numbers. Objects can only collide with others of the same kind (the label differs), so the order across kinds has no effect on the result.

## Shared UTF-8 helpers

**Date & time:** 2026-10-24 03:09 (B7)

`model/utf8.ts` holds `utf8Length` and `clipUtf8`, used by both name validation and naming.

**Rationale:** both need Postgres's 63-byte limit counted in bytes, and one copy avoids drift.

## Introspection functions take a `Query`, and the snapshot is a helper around it

**Date & time:** 2026-10-24 03:40 (C1)

Every introspection function is `introspectX(query)`. `Query` is `(sql, params?) => Promise<Row[]>` with params limited to strings, numbers, booleans and null. `withSnapshot(query, fn)` wraps a run in `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` plus `SET LOCAL search_path = ''`, then commits, or rolls back and rethrows. The caller must give it a connection nothing else uses.

**Rationale:** core stays driver-free, and the empty search path makes `pg_get_expr` and `format_type` return schema-qualified text that matches across connections.

## Extension-owned objects are excluded in SQL, not after the fact

**Date & time:** 2026-10-24 03:40 (C2)

`notExtensionOwned(catalog, oidExpr)` is a SQL condition used by the schema, table, enum and unmodeled-object queries. `listExtensionOwned` is the same data as a list, for tests and diagnostics.

**Rationale:** one rule applied where the rows are read, with no separate filtering pass to forget.

## Everything on a read-only table is read-only

**Date & time:** 2026-10-24 03:40 (C4/C5/C6/C7)

A partitioned table or a partition makes its columns, constraints and indexes read-only too, with the table's reason (`partitioned-table` or `partition`). If a table is both, `partition` wins.

**Rationale:** the plan only marks the table, but nothing on a partition can be changed safely, and doing it once in introspection means the editor and the diff don't need to remember.

## Two more read-only reasons, and a few classification choices

**Date & time:** 2026-10-24 03:40 (C5/C6/C7)

Added `unsupported-type` (a column whose type has non-integer modifiers; its type is kept as the raw text) and `fk-set-columns` (Postgres 15+ `ON DELETE SET NULL (cols)`). A unique or primary key constraint is read-only for the same reasons as its backing index: INCLUDE columns, a non-default operator class, storage options or tablespace, NULLS NOT DISTINCT. Any non-default sort order (DESC, or NULLS FIRST/LAST) is `desc-index`. `NO INHERIT` only counts for check constraints, because Postgres marks every other constraint non-inheritable. Columns added in Postgres 15 and later are read through `to_jsonb(row) ->> 'column'`, which returns NULL on 14.

**Rationale:** the plan's rule is "any attribute PGSketch doesn't model makes an object read-only"; these are the attributes it doesn't model. Each was checked against a real Postgres.

## Index columns include everything the index touches when it is read-only

**Date & time:** 2026-10-24 03:40 (C7)

An editable index lists its key columns in order. A read-only one also lists the columns inside its expressions and predicate and its INCLUDE columns, so removing any of those columns is blocked.

**Rationale:** the diff's read-only guard needs to know every column an index depends on.

## Unmodeled objects link to what they read directly

**Date & time:** 2026-10-24 03:40 (C9)

Each view, materialized view, foreign table, sequence, trigger, function and policy records the tables and columns it depends on directly. A view on another view has no links of its own, because the view it reads already blocks the change. All sequences are kept, including those behind identity and serial columns, because their names are taken in the schema.

**Rationale:** enough for the guard and for name collisions, without walking dependency chains.

## Cast data is keyed by model type names

**Date & time:** 2026-10-24 03:40 (C10)

`CastData` holds type categories, domain base types and all of `pg_cast`, keyed by the same names `parsePgType` produces (`integer`, `varchar`, `public.mood`). `needsUsing` treats anything, arrays included, converting to a string type as not needing `USING`; an array never converts to a non-array otherwise; arrays follow their element types and domains their base type. The DB test compares it with Postgres for all 900 pairs of 30 types, using `ALTER COLUMN TYPE` on an empty table and an `INSERT ... SELECT`, which always agree.

**Rationale:** the first version missed that arrays convert to strings; the matrix found it. Types outside the matrix (ranges, geometric types) are only as accurate as `pg_cast`.

## Known gaps

**Date & time:** 2026-10-24 03:40 (C-phases)

A foreign key from a user table to an extension-owned table is returned with a reference to a table that is not in the model, which validation would report as missing. A table's own collation, `UNLOGGED`, and storage settings are not modeled and are not flagged. The Node driver does not parse arrays of the `name` type, so queries cast such columns to `text`.

**Rationale:** none of these showed up in the planned tests; noted so a later phase can decide.

## The fingerprint hashes the introspection queries' own inputs

**Date & time:** 2026-10-24 04:03 (D1)

`FINGERPRINT_SQL` is one statement made of one md5 per kind of object, each over rows rendered with `format('%L|...')` and sorted. It reuses the introspection building blocks (the user-schema, user-table and extension filters, the index read-only reason, and the unmodeled-object and dependency SQL) instead of restating them. It hashes OIDs and definition text (names, types, flags, defaults, constraint and index definitions, comments, enum labels), never statistics. Unmodeled objects contribute only OID, name, kind and dependencies. `ENABLE ROW LEVEL SECURITY` does not change it, because the flag itself is not read, only the policies.

**Rationale:** the fingerprint covers exactly what introspection reads by construction, so the two can only drift if a query is added without being added here, which D2 checks. It must be run on a connection with an empty `search_path`, like introspection, so definition text matches.

## The coverage guard captures the SQL that introspection really runs

**Date & time:** 2026-10-24 04:03 (D2)

Instead of scanning exported SQL constants, the test runs `introspectModel` with a spying `Query` that records every statement, then looks for the database's own catalog table names in that text and in the fingerprint SQL. The helpers are `catalogsRead` and `uncoveredCatalogs` in `fingerprint.ts`. Cast data is outside `introspectModel`, so it is excluded by construction, and a test asserts the fingerprint does not mention `pg_cast`.

**Rationale:** scanning what actually executes can't miss a query built from fragments, and matching real catalog names ignores functions like `pg_get_expr`.

## `introspect` is a snapshot around three reads

**Date & time:** 2026-10-24 04:03 (D3)

`introspectModel(query)` runs the seven model queries one after another. `introspect(query)` runs it, then the cast queries, then the fingerprint, all inside one `withSnapshot`, and returns `{ model, casts, fingerprint }`. The fixture `basic.sql` is checked by a snapshot of the model with ids replaced by names (`describeModel`), which is identical on Postgres 14, 16 and 18.

**Rationale:** the fingerprint must describe exactly the schema that was loaded; a test creates a table from another connection mid-introspection and checks it appears in neither the model nor the fingerprint.

## Each part of the diff returns operations and blocking errors together

**Date & time:** 2026-10-24 04:11 (E1–E5)

The plan writes `diff(baseline, desired): ChangeOp[]`. Each part (`diffSchemas`, `diffTables`, `diffColumns`, ...) returns a `DiffPart`, `{ ops, errors }`, and the final `diff` will concatenate the parts. Errors use the existing `ValidationError` type, so the editor shows them the same way as validation errors.

**Rationale:** the plan also needs the diff to report "blocking errors" (a table moved to another schema, a column a view depends on), and returning them next to the operations avoids a second pass.

## Edits the editor can't produce block generation instead of being ignored

**Date & time:** 2026-10-24 04:11 (E2/E3/E5)

Besides the plan's table-schema case, the diff reports a blocking error when an existing schema is renamed or removed (`schema-changed`) and when an existing column's identity is turned on, off or switched (`column-identity-changed`). None of these has an operation in 0.1.0.

**Rationale:** these are bugs if they ever happen, and a migration that silently leaves out a visible change is the worst failure the plan lists.

## Column change operations follow the order they run in

**Date & time:** 2026-10-24 04:11 (E4/E5)

A column that changes in several ways gets one operation per change: rename, type, default, nullability. A default counts as changed only when its SQL text changes, so a preset and a typed-in expression with the same text are the same default. Types are compared structurally, including length, precision and array-ness (`samePgType`). A new table's `createTable` carries its columns in table order and its primary key only; other constraints and indexes are separate operations.

**Rationale:** matches the operation phases in the plan (alter columns: type, defaults, nullability), and keeps the diff from reporting changes Postgres would not see.

## A changed constraint or index is dropped and added; the plan's other rules hold

**Date & time:** 2026-10-24 04:13 (E6/E7)

Constraints and indexes are compared by id and by definition (kind, table, columns in order, check expression, foreign key target and actions, unique flag). A different definition gives `drop` then `add`, even if the name also changed; a different name alone gives a rename. A new table's primary key is part of its `createTable`; its other constraints and all its indexes are separate `add` operations. A table being dropped takes its constraints and indexes with it.

**Rationale:** Postgres can't alter either in place, and keeping the id-based rename means a rename is never turned into a recreate.

## Empty comments are the same as no comment

**Date & time:** 2026-10-24 04:14 (E8)

`diffComments` treats `''` and `null` as equal and always emits `null` for a cleared comment. New tables and columns that already carry a comment get a `setComment` after they are created.

**Rationale:** Postgres removes a comment set to an empty string, so comparing them would produce a change that reappears on every reload.

## Unmodeled objects record the table that owns them

**Date & time:** 2026-10-24 04:15 (E9)

`UnmodeledObject` has a new `ownerTableId`: the table a trigger or policy is on, null for everything else. `tableIds` still lists every table the object depends on, owner included.

**Rationale:** the read-only guard has to tell a trigger or policy that goes away with its own table from one on another table that reads it, and `tableIds` alone can't.

## The read-only guard is one pass over the finished operations

**Date & time:** 2026-10-24 04:15 (E9)

`guardReadOnly` removes any operation that would modify or recreate a read-only table, column, constraint or index (rename, retype, comment, or a drop plus add), and any drop of a table or column that a view, materialized view, policy, trigger or function still depends on, or that another table's read-only foreign key references. Each removal is a blocking error (`read-only-changed`, `read-only-dependency`). Sequences behind a column and foreign tables never block. A read-only foreign key on a table that is dropped too does not block. Read-only objects that go with their own table or column are dropped by ordinary `dropConstraint`/`dropIndex` operations, which still carry the object's `readOnly` reason, so the risk step (G) can flag them as destructive.

**Rationale:** one place enforces "never modified or recreated", so the other diff parts stay simple and no future operation can bypass it.

## The foreign key type rule compares the states in between

**Date & time:** 2026-10-24 04:16 (E10)

When both columns of a foreign key change type, the key is dropped and added again unless Postgres can compare each in-between pair (new foreign key type with old key type, and old with new). It uses the same compatibility table as validation (`fkTypesCompatible`). A key that also changed another way is left to the constraint diff.

**Rationale:** the alter statements can run in either order, so both in-between states must be valid, and reusing the verified table avoids a second set of type rules.

## The assembled diff adds a backstop and returns errors with the operations

**Date & time:** 2026-10-24 04:17 (E11)

`diff` runs the parts in this order: schemas, tables, columns, constraints, foreign key type changes, dangling foreign keys, indexes, comments. Then it applies the guard and concatenates all errors. The dangling-key step drops any foreign key still in the edited model whose target table or column is gone. The result has no particular order, since the renderer sorts it into phases.

**Rationale:** the editor normally removes those keys, and an explicit drop is safer than leaving it to Postgres.

## Known gaps in the diff

**Date & time:** 2026-10-24 04:17 (E6–E11)

A generated column that depends on a dropped column is not detected (the model doesn't record column-to-column dependencies); Validate would catch it. Triggers, policies and functions block a drop even when they would be harmless; this errs towards blocking.

**Rationale:** blocking too much is recoverable, and silently generating a failing migration is not.

## Source cleanup after reviewing the work against `AGENTS.md`

**Date & time:** 2026-10-24 11:32 (cleanup)

One `Oid` type (exported from `model/ids.ts`) replaces five copies. `relationEntries` in `model/lookup.ts` is the single list of what takes a name in a schema's relation namespace, used by name validation and by auto-naming. The five non-null assertions in `src` are gone: `baseKey` and `utf8Length` no longer need them, the FK rebuild check, the fingerprint query and the unmodeled-object mapping handle the empty case explicitly. The guards for impossible cases are gone too: a cap on domain chains (Postgres forbids cycles) and a fallback for unknown foreign key action codes, which are now a closed type. Tests share an `oidOf` helper and a diff-part runner.

**Rationale:** `AGENTS.md` asks for no duplicated logic, no assertions that bypass the type checker and no handling for impossible cases. Behavior is unchanged: the unit tests are identical and the DB tests are the same files.

## Rendering works from the two models, not from names inside the operations

**Date & time:** 2026-10-24 12:03 (F1/F3)

`orderOps` and the renderers take a `ModelPair` (`{ baseline, desired }`) next to the operations and look names up there. The plan's `render(ops, risks, context)` lists only the timestamp, database name and cast data in `context`, but operations carry ids, so something has to resolve schema, table and column names. The alternative was to put names in every operation; that would have changed all the E-phase operations.

**Rationale:** smallest change that makes qualified names available. Schema names come from the edited model (it has every schema, including ones created in the same migration); a table that exists before the migration is found in the loaded one.

## Operation order is phase, then name, with a fixed tie-break

**Date & time:** 2026-10-24 12:03 (F1)

`orderOps` puts each operation in one of the plan's twelve phases (all foreign key drops in 2, other drops in 3, foreign key adds in 11), then sorts by group, qualified name, step and finally operation kind. Renames run tables, columns, constraints, then indexes. One column's statements run as type, default, nullability and stay together. The name is only a sort key (`schema.table.column`).

**Rationale:** the plan asks for byte-identical SQL for identical changes. The operation-kind tie-break was added after a shuffle test found two operations on one column with the same key and a different order depending on the input.

## Renderers return statements without a trailing semicolon

**Date & time:** 2026-10-24 12:03 (F2/F3)

Each renderer returns `string[]`, one statement per entry and no `;`. The migration text (F7) adds the separators, and Validate can send each entry as one message.

**Rationale:** one operation can need more than one statement (later phases), and Validate sends them one at a time.

## Table statements: identity implies NOT NULL, DROP has no CASCADE

**Date & time:** 2026-10-24 12:03 (F3)

`columnDefinition` (in `render/columns.ts`, shared with F4's `ADD COLUMN`) leaves out `NOT NULL` on identity columns, since they are NOT NULL by themselves, and writes defaults as the normalized expression text. `CREATE TABLE` carries the columns and the primary key only. `DROP TABLE` has no `CASCADE`. A DB test runs the rendered schema, create, rename and drop statements on Postgres 14, 16 and 18 and checks what introspection finds.

**Rationale:** anything that depended on the table was dropped or blocked earlier, so a failing DROP means something was missed, and CASCADE would hide it.

## Statements use the names the object has when they run

**Date & time:** 2026-10-24 12:16 (F4/F5/F6)

A statement that runs before the renames (dropping a constraint or index) is written with the loaded schema's names; one that runs after them (adding, renaming, altering, commenting) uses the edited model's names, and a dropped column keeps its own name. Renaming runs tables first, so a column, constraint or index rename already sees the table's new name. `tableRef` and `columnName` in `render/names.ts` do this lookup; the renderers take a `RenderContext` (`ModelPair` plus cast data).

**Rationale:** this is the only way every statement refers to something that exists at that point of the migration. A DB test runs a migration that renames a table and then changes its columns and constraints, which only works if this is right.

## What the constraint, index and column statements write

**Date & time:** 2026-10-24 12:16 (F4/F5)

A type change gets `USING col::type` only when `needsUsing` says there is no assignment conversion. Foreign keys write `ON DELETE`/`ON UPDATE` only for actions other than NO ACTION. A check is written as `CHECK (expression)`, with extra parentheses so `a > 0 AND b > 0` stays one expression. An exclusion constraint is never rendered: it is read-only. Nothing is dropped with CASCADE. Defaults and check expressions are the database's normalized text, written as they are.

**Rationale:** SQL that says only what differs from Postgres's defaults is easier to read in a migration, and a failing DROP shows a missed dependency instead of hiding it.

## The migration text, and why risks are not a parameter yet

**Date & time:** 2026-10-24 12:16 (F7)

`renderMigration(ops, context)` returns `{ text, statements }`. The text is a header (generated by, time, database, operation count), a blank line, `BEGIN;`, each statement followed by `;` and a blank line, and `COMMIT;`. `statements` is the same list without semicolons, `BEGIN` or `COMMIT`, which Validate sends one at a time. Line breaks in the database name and timestamp are replaced by spaces, so a value can't end the comment line and start SQL. The plan writes `render(ops, risks, context)`; the risks parameter, the warning comments and the risk counts arrive with G3, when `assessRisk` exists.

**Rationale:** the file must be byte-identical for identical input, and a database name is attacker-controllable text that goes into a file the user will run. A reviewed snapshot of one migration with every kind of change covers the text, and a DB test runs a whole migration, with a rename plus column, constraint and index changes and a new schema, table and foreign key, on Postgres 14, 16 and 18.

## Type changes: only the plan's two lists are known, and plain `varchar` counts as the largest length

**Date & time:** 2026-10-24 23:16 (G1)

`classifyTypeChange(from, to)` returns `safe`, `lossy` or `may-fail`. Safe: `smallint` to `integer` to `bigint`; `varchar(n)` to a longer `varchar` or one with no length; `varchar` to `text`; `numeric` with more digits and the same scale; `text` to `varchar` with no length; and a column changed to exactly the same type. Lossy: a `numeric` scale decrease, a float to an integer, `timestamp`/`timestamptz` to `date`, and `text` to `varchar(n)`. Everything else is `may-fail`, including arrays, enums, domains and any schema-qualified type, narrowing an integer, shrinking a `varchar` length, `varchar` with no length to `varchar(n)`, `integer` to `real`, and `timestamp` to `timestamptz`.

**Rationale:** the plan says an unknown change must be a warning and never safe, so the classifier only says more than "may fail" for what the plan lists. Two readings are mine: plain `varchar` is a length larger than any `n` (so `text` to plain `varchar` loses nothing), and `text` to `varchar(n)` stays lossy as listed even though the SQL we write makes Postgres refuse too-long values instead of cutting them. The plan lists `text` to `varchar(n)` as lossy but not `varchar(20)` to `varchar(10)`, which is the same risk; that gap is left as the plan has it. Whether a change rewrites the table (the "slow" level) is not decided here.

## The classifier is checked against Postgres

**Date & time:** 2026-10-24 23:16 (G1)

A unit test goes through every ordered pair of 20 common types and requires exactly the listed pairs to be safe or lossy. A DB test runs 14 changes on real Postgres and checks that every pair called safe keeps its value and every pair called lossy changes it or is refused.

**Rationale:** the risk is calling something safe that is not, and only the database can say.

## What `assessRisk` flags, and what it leaves alone

**Date & time:** 2026-10-25 17:59 (G2)

`assessRisk(op, baseline)` returns a list of `{ level, message }` with level `destructive`, `may-fail`, `breaks-app` or `locks` (shown as "locks or slow"); no risks means safe. Dropping a table or column is destructive, and so is dropping a read-only constraint or index, which PGSketch can't recreate, named in the message. Renaming a table or column breaks app code. `setNotNull` may fail and scans the table. A new NOT NULL column with no default and no identity may fail. Adding a primary key, unique, check or foreign key constraint to a table that already exists may fail and scans the table; adding an index blocks writes. A type change is destructive if `classifyTypeChange` says lossy, may fail if it says may-fail, and also takes a lock if it rewrites the table. Constraints and indexes on a table created in the same migration are safe: it is empty. Everything else (renaming a constraint or index, defaults, dropping NOT NULL, comments, creating schemas and tables) is safe. Messages use the loaded schema's names, and `assessRisk` never throws, because it runs on every edit, even while the model is invalid.

**Rationale:** the plan's table, applied operation by operation. Two points are mine: a unique index may fail on duplicates just as a unique constraint does, and "the table rewrites" is decided by `typeChangeRewritesTable`, which says no rewrite only for the widenings that change a type modifier or share a representation (a longer `varchar`, `varchar` to `text`, `text` to plain `varchar`, more `numeric` digits at the same scale) and treats every other change as a rewrite. That can only add a warning, and a DB test checks the "no rewrite" claims against the table's file on disk.

## The migration computes its own risks, writes one warning per risk, and counts them in the header

**Date & time:** 2026-10-25 17:59 (G3)

`renderMigration(ops, context)` calls `assessRisk` for each operation, so there is no `risks` parameter (the plan's `render(ops, risks, context)`): a caller can't pass risks that don't match the operations, and the context already holds the loaded model. Each risk becomes a `-- WARNING (<level>): <message>` line above the first statement of its operation, in the order `assessRisk` returns them. The header gets a `-- Risks:` line counting risks (not operations) from worst to least, for example `3 destructive, 3 may fail, 2 breaks app code, 4 locks or slow`, or `none`. Warnings are only in the text; the statement list for Validate stays plain SQL. Line breaks in a message are replaced by spaces, because a message can contain a table or column name.

**Rationale:** the file is something the user reads and runs, so the dangerous statements should be marked where they are, and an object name must not be able to end a comment line and start SQL.

## Models are compared by names, and the first difference is reported as a sentence

**Date & time:** 2026-10-25 20:03 (H1)

`firstDifference(actual, expected)` turns each model into a list of objects keyed by qualified name (`schema "app"`, `column "app"."users"."id"`, `constraint …`, `index "app"."name"`) with everything about the object except its id, then compares them in the order of `expected`: schemas, enums, tables with their columns, constraints, indexes, then anything extra. It returns `Missing …`, `Different … expected … found …` or `Unexpected …`, or `null`; `matchesByName` is the boolean. Columns are compared as a list in table order plus each column's own facts, not by position number. A default is compared by its SQL text only, so a preset and a typed-in expression with the same text match, as in the diff. Read-only reasons and the saved `definition` of read-only constraints and indexes are compared too. Unmodeled objects are ignored. Names are only for display, so building them never throws on a half-edited model.

**Rationale:** the plan asks for this comparison by name and definition, with the first difference named. An extra column shows up as a difference in the table's column order rather than as "unexpected column", because the order fact is checked first; the message still names the table and lists both orders. Expressions are compared as written: normalizing them is phase H4.

## Round-trip tests: shared edit helpers, one database per case, and the invariant they check

**Date & time:** 2026-10-25 20:03 (H2, H3)

`test/edits.ts` holds `applyEdit`, which changes a model by names the way the editor will (add or drop a schema, table, column, key, index or foreign key, rename, retype, comment). It also does what the editor will do around an edit: dropping a column or table removes the constraints and indexes that use it and the foreign keys that point at it, identity and key columns become NOT NULL, new constraints and indexes are auto-named. `test/roundtrip.ts` runs one case: it creates a fresh database, runs the setup SQL, loads the schema, lets the test edit a copy, runs `assignNames`, validates, diffs, renders, runs the whole migration text in one go, loads the schema again and compares with `firstDifference`. A migration Postgres rejects, or edits that fail validation, throw with the SQL included. `test/roundtrip.db.test.ts` has 33 hand-written cases, and `test/roundtrip-property.db.test.ts` runs the same helper on random schemas and edits.

**Rationale:** the cascade and coupling rules belong to the editor stores (phases K4 and K7), which don't exist yet; the tests need them now to produce edits the editor could make. When the stores are built they should share this logic with `edits.ts` or replace it. A fresh database per case (`CREATE DATABASE`, dropped after) keeps cases independent without a container each.

## The property test: random schemas, edits chosen against the current model, runs set by an environment variable

**Date & time:** 2026-10-25 20:03 (H3)

`test/arbitraries.ts` draws a starting schema (one to four tables in `app` with one to five columns, optional primary key, unique constraint, index, identity, default, and a foreign key to an earlier table's key) and one to six edit intents. An intent doesn't name its target: three numbers choose among whatever exists when it is applied, so any intent list works on any schema and shrinks well. An intent with nothing to act on is skipped, and so is one that leaves the model invalid. `PGSKETCH_PROPERTY_RUNS` sets the number of runs (default 200; the nightly run will use 2,000), and `PGSKETCH_PROPERTY_SEED` with `PGSKETCH_PROPERTY_PATH` replays a failure. Types are limited to ones that can be converted into each other with `USING` on empty tables, defaults to values Postgres prints back unchanged, and a default is only kept across a type change inside the numbers. Not generated yet: check constraints, enums, read-only objects, turning identity on or off, and renames that take a name another rename is giving up (see below).

**Rationale:** normalization (H4, H5) isn't built, so the generator only produces expressions that need none. Rows aren't generated, so migrations that depend on data (NOT NULL, unique, USING casts) can't fail on it; that is covered by the hand-written cases and the G tests.

## What the round-trip tests found in core, and how it was fixed

**Date & time:** 2026-10-25 20:03 (H2, H3)

The property test failed on valid edits several times; each was reproduced as a fixed case and fixed in core.

- **Drops go before renames and new objects.** Phases are now: create schemas, drop foreign keys, drop other constraints and indexes, drop columns, drop tables, renames, create tables, add columns, alter columns, add constraints and indexes, add foreign keys, comments. Before, dropping a table and creating another with its name, dropping a column and adding or renaming another to its name, all failed with "already exists". `DROP COLUMN` is now written with the table's loaded name, since it runs before the table's rename.
- **New columns are added in the order of their positions**, not by name, so the table's column order after the migration is the edited one.
- **A default that is replaced while the type changes is dropped first and set again after.** Postgres casts the old default to the new type, which fails for a default that can't be cast (a text default on a column becoming an integer). Within a column the order is now drop default, type, set default, nullability.
- **A foreign key on a dropped table is dropped explicitly when it points at another table.** The table, key or column it points at may be dropped earlier than the table that owns the key, and Postgres refuses. A self-reference needs nothing.
- **A foreign key is rebuilt when a primary or unique key over its referenced columns is dropped or changed** (for example a primary key replaced by a unique constraint), since Postgres won't drop a key while a foreign key uses it. This is a new diff part, `diffFkKeyChanges`, next to the type-change rebuild; a foreign key already rebuilt for its types, or whose target is gone, is left to those.
- **Introspection listed too few indexes:** a unique index that a foreign key relies on was hidden because the query skipped any index named by `pg_constraint.conindid`, which a foreign key also sets. Only primary key, unique and exclusion constraints own their index.

**Rationale:** these are bugs in the plan's ordering and diff rules (the plan assumed table drops need no ordering because every foreign key was dropped earlier, and didn't cover names being freed). The plan's operation-order section is updated to match.

## Known limit: a rename that takes a name another rename is giving up

**Date & time:** 2026-10-25 20:03 (H3)

Renames run in name order, so renaming table `a` to `b` while `b` is renamed to `c` fails with "already exists", and swapping two names can't work without a temporary one. The same holds for columns, constraints and indexes. This is not handled in 0.1.0: the property generator avoids such renames (`heldByRenamed` in `test/arbitraries.ts`, marked with a `shortcut:` comment), and Validate shows the Postgres error before anything runs.

**Rationale:** ordering renames by dependency is small, but swaps need a temporary name and extra statements and warnings, which is a change of its own. A later phase can order renames by what they free and break swaps with a temporary name.

## `normalizeExpression` asks Postgres in a rolled-back temporary copy of the table

**Date & time:** 2026-10-25 20:46 (H4)

`normalizeExpression(query, expression, target, context)` returns `normalized` (the text and, for a check, the ids of the columns it uses), `invalid` (Postgres's own message) or `raw` (the text as typed, trimmed). `target` is a default on one column or a check; `context` is every column of the table, existing and pending, with its id, name and type, plus the connection's original `search_path`, which `currentSearchPath(query)` reads. It runs `BEGIN`; checks the role may create temporary tables (`has_database_privilege(…, 'TEMP')`, not in recovery, and the transaction not read-only); sets the user's `search_path` with `set_config(…, true)`; creates `pg_temp.pgsketch_expression` with a copy of every column; adds the expression with `ALTER TABLE … SET DEFAULT` or `ADD CONSTRAINT … CHECK`; sets an empty `search_path`; reads it back with `pg_get_expr` (the same call introspection uses, so the texts match); and always ends with `ROLLBACK`. An error while adding the expression is the `invalid` result; any other error is thrown.

**Rationale:** it follows the plan's five steps. Two details are mine. The privilege check runs first, instead of trying to create the table and matching a SQLSTATE, because core can't see the driver's error type and the check also covers a read-only replica or session. The default is added with `ALTER TABLE … SET DEFAULT` after the table exists, not inside `CREATE TABLE`, so the user's text is never inside the column list.

## The query function must send one statement per message

**Date & time:** 2026-10-25 20:46 (H4)

`normalizeExpression` documents that `query` has to use the extended protocol, and `test/pg.ts` has `extendedQuery(client)` and `TestPostgres.singleQuery` for it (`pg` takes `queryMode: 'extended'` but its types don't declare it, so the options object is built in a variable). Tests show both sides: `1; COMMIT; DROP TABLE …` as a default and `true); COMMIT; DROP TABLE …; --` as a check are `invalid` on the extended `Query` and leave the table alone; sent through the simple protocol on a separate connection, the same text really does run `COMMIT` and drop the table. The expression can still change the throwaway table (a payload can add a column to it), but never anything else, and a test checks that a function called in a default or check is never run.

**Rationale:** the plan only guarantees the `COMMIT` case, and that depends on how the caller sends the SQL, which core can't enforce. A first version of the injection test passed with the simple protocol too, because its payload failed type checking before the other statements ran; the control test and the boolean payload fix that, so the test now fails if the protocol changes.

## What "normalize alike" means, and the order of a check's columns

**Date & time:** 2026-10-25 20:46 (H4)

The plan says `CURRENT_TIMESTAMP` and `now()` "normalize alike". In Postgres they are different expressions (`CURRENT_TIMESTAMP` is read back as `CURRENT_TIMESTAMP`, `now()` as `now()`), so they stay different. The test instead checks that every way of typing one of them (`current_timestamp`, extra spaces, `NOW()`, `now ( )`) gives one text, and that the text is what a real table with that default reads back. A check's columns come back in the order Postgres stores them (`conkey`, the order they first appear in the expression), which is also the order introspection gives; sorting them by column position made the round trip report a difference for `hi > lo`.

**Rationale:** turning `now()` into `CURRENT_TIMESTAMP` is a real change to the column's default text, even though both give the current time, and merging them would hide it. The order matters because the comparison treats a check's column list as an ordered list.

## Round trips normalize what the user typed, as the editor will

**Date & time:** 2026-10-25 20:46 (H5)

`roundTrip` now calls `normalizeExpression` on every default whose text or column type changed and every new check before it names, validates and diffs the model, and uses `extendedQuery` for all its queries. Hand-written cases type defaults the way a user would (`CURRENT_TIMESTAMP`, a bare `'new'`, `4.50`, `uuid_generate_v4()` with the extension in `public`, an enum value, `1 + 2`) and add checks on one and several columns; one case types a column's current default in other forms (`NOW()`) and requires an empty migration. The property test now generates defaults as typed text and keeps them across type changes where they still make sense (a number to any convertible type, a string to another string type, either time type).

**Rationale:** the plan keeps only normalized text in the desired model, so the round trip has to do what the editor will, or every typed default would look like a phantom difference. A default is normalized again when its column's type changes because Postgres coerces it (`42` on an integer column becomes `'42'::text` when the column becomes text). Checks are only in the hand-written cases: a check keeps its text as typed, so renaming a column it uses leaves the edited text stale, which the editor has to handle (Postgres rewrites a stored check itself).

## Nightly property run

**Date & time:** 2026-10-25 20:46 (H6)

`.github/workflows/nightly.yml` runs only `roundtrip-property` on Postgres 14 to 18 (one job each, not stopping the others on a failure) at 02:17 UTC every day, with `PGSKETCH_PROPERTY_RUNS` set to 2,000, or to the `runs` input of a manual run. A failure prints its seed and path in the log; the `PGSKETCH_PROPERTY_SEED` and `PGSKETCH_PROPERTY_PATH` variables replay it.

**Rationale:** the plan's check for H6 is a manual trigger of the workflow, which needs the file to be on GitHub, so it is not marked done until that run passes. The same command with 2,000 cases was run locally on Postgres 16.

## A constraint that is rebuilt is not also renamed

**Date & time:** 2026-10-25 21:05 (H5)

When a foreign key is dropped and added again (its column types change, or the key it relies on is replaced) and it is also renamed, `diff` no longer emits the `renameConstraint`: the add already uses the new name, and the rename would run after the drop and fail with "constraint does not exist". It is a small pass in `diff()` over the collected operations, before the read-only guard, so it covers both rebuild reasons.

**Rationale:** found by the property test on Postgres 18 (a dropped unique index and a renamed foreign key in one edit), then added as a hand-written case and a diff test. The rename is dropped rather than the rebuild changed because the rebuild is needed whatever the name is.

## The IPC contract: schemas for inputs, types for results, and a `ping` channel

**Date & time:** 2026-10-25 22:21 (I1)

`shared/ipc-contract.ts` lists every channel of the plan's IPC table with a zod schema for its input, an `IpcResults` type for what it returns, and the two events (`schema:changed`, `connection:lost`) with their payload schemas. The schemas have no defaults or transforms, so what the renderer sends is what a handler receives (unknown fields are dropped). A channel with no input uses `z.void()` and is called with no arguments. Results that already exist in core are core's own types (`Introspection`, `CastData`, `NormalizedExpression`). The compiler checks that every channel has both a schema and a result type. A `app.ping` channel (echoes its message) is added for the bridge test; it is in the contract because the contract is what the preload lets through.

The shapes the plan only names are mine and can change when their phases come: connection parameters are `params` (host, port, user, optional password), `url` (the string) or `socket` (a directory starting with `/`), each with a database and an SSL mode, and `verify-full` requires a CA file path; session info carries the server version, database, host, a `local`/`remote`/`socket` kind and the `dbKey`; a saved connection has `hasPassword` and never the password; a draft is the fingerprint and the edited model as JSON text, which main stores without reading; Validate returns `stale` or a result per statement (`passed`, `failed` with message and code, or `not-run`); layout positions are a map from table id to `{x, y}`.

**Rationale:** only inputs are validated, as the plan says, so results need no runtime schema, and typing them from core avoids a second copy of the model. Draft JSON stays text because validating a whole model with zod would duplicate core's types for no gain: it is only read back by the renderer.

## The bridge is two generic functions, the preload is sandboxed, and the raw Electron API is gone

**Date & time:** 2026-10-25 22:21 (I2)

`registerIpc(ipc, channel, handler)` parses the raw payload with the channel's schema and calls the handler with the parsed value; a mismatch rejects with `IpcValidationError`, whose message names the channel and fields but never a value (a password may be among them). `main/ipc/index.ts` is the domain registry (a list of register functions; `app.ts` has `app.ping`), and `main/index.ts` calls `registerAllIpc(ipcMain)`. The preload exposes `window.api` with `invoke(channel, input)` and `on(event, listener)`, typed from the contract, instead of one function per channel; it refuses channels and events that aren't in the contract and passes listeners the payload without Electron's event. `createApi` lives in `preload/api.ts` so a test can drive it with a stand-in for `ipcRenderer` (`main/ipc/fake-ipc.ts` plays both sides and throws on a channel registered twice, as Electron does). `sandbox` is now `true`, so the preload bundles zod instead of requiring it (`externalizeDeps: false` for the preload only; the bundle is 188 kB). `window.electron` from `@electron-toolkit/preload` is no longer exposed, since it hands the renderer a raw `ipcRenderer`, and the package is removed. Vitest has two projects: `renderer` (jsdom) and `main` (node, for `main`, `preload` and `shared`), and both tsconfigs include `src/shared`. An e2e test runs a ping and a bad payload through the real preload, and checks the renderer has no `electron`, `require` or `process`.

**Rationale:** the build plan's security baseline says the preload exposes only the typed API and never raw `ipcRenderer`, and DECISIONS said the template's `sandbox: false` stays until this phase. Two generic functions keep the contract as the only list of channels, where one function per channel would be a second list to keep in step. The renderer's `api.ts` can wrap them with friendlier names later.

## The logger removes passwords from every line

**Date & time:** 2026-10-25 22:21 (I3)

`createLogger({ write, now })` gives `debug`, `info`, `warn` and `error`, each writing `<ISO time> <LEVEL> <message> <context as JSON>`. The message and every string in the context go through `redact`, which replaces the password in `scheme://user:password@host` (up to the last `@` before the path), and the value of `password=`, `sslpassword=` and `PGPASSWORD=` in a query string, a libpq string or an environment; the value of any context key containing `pass`, `secret`, `token`, `credential` or `private` is replaced whole. An `Error` is logged with its name, message, stack and cause, redacted. Line breaks in a message become a literal `\n`, so an entry is always one line. `fileSink` appends to a file (mode 600) in a folder made on the first line, and `defaultLogPath` is `~/.local/state/pgsketch/main.log`, or under an absolute `XDG_STATE_HOME`. The exported `log` does nothing until something writes to it, and nothing in `main` does yet.

**Rationale:** the plan says logs never contain passwords or full connection strings. Only the password is removed, so the host, user and database stay in the log where they help; a URL without a password is left as it is. The sink writes synchronously and never rotates, marked with a `shortcut:` comment: a session writes a few lines. Phase I10 decides where the data directory is and can route the log path through it.

## The app database uses `node:sqlite`, not `better-sqlite3`

**Date & time:** 2026-10-25 22:58 (I4)

The app database is opened with Node's built-in `node:sqlite` (`DatabaseSync`). The plan named `better-sqlite3` and listed `node:sqlite` as "to be revisited once stable"; this was asked and chosen. The plan's mentions (tech stack, services table, packaging, risks) are updated to match. The check that settled it: Electron 44 embeds Node 24.22 (ABI 149), the local Node is 25 (ABI 141) and CI uses Node 24 (ABI 137), and `better-sqlite3` is a native module built for one ABI, so unit tests under Node and the app under Electron would have needed separate builds and a rebuild step in every job. `node:sqlite` works under Vitest and inside Electron's main process (probed: migration files bundled, WAL on, `user_version` 1) with nothing to rebuild.

**Rationale:** it removes the native-module risk the plan listed for packaging. The cost is that the API is still a release candidate, so all use goes through `store/db.ts` and the repositories, and the packaged smoke test in CI is what proves it opens the database in the packaged app.

## Migrations are numbered SQL files bundled as text

**Date & time:** 2026-10-25 22:58 (I4)

`store/migrations/NNN_name.sql` files are found with `import.meta.glob` (as raw text, so they are inside the bundle and need no path at run time). `migrate(db)` runs each file above the database's `PRAGMA user_version` in its own transaction together with the version bump, so a failing step rolls back and leaves the earlier ones. A database whose version is higher than the newest file (from a newer PGSketch) is refused with a clear error and left alone. `openAppDb(path)` opens the file or `:memory:`, sets `journal_mode = WAL` and `foreign_keys = ON`, migrates, and closes the database again if anything fails. `001_init.sql` is the plan's schema as written. Where the file lives is I10's job.

**Rationale:** the plan fixes the mechanism (numbered files, `user_version`, those two pragmas); the glob avoids a list of files to keep in step, and refusing a newer database avoids silently running an old schema over new data.

## The connections repository stores what it can without secrets

**Date & time:** 2026-10-25 22:58 (I5)

`createConnectionsRepo(db)` has `add`, `get`, `list` (most recently used first, a tie going to the one saved later), `touch`, `remove` and `passwordEnc`. Rows are read through a zod schema, so a bad row fails loudly instead of being cast. `add` takes the connection parameters, a label and the already-encrypted password (or null); the password in the parameters is never read. A connection-string connection is stored with its URL through `splitConnectionUrl`, which removes the password (from the user info or `?password=`), `sslpassword` and `sslmode`, returns the password so the caller can encrypt it, and refuses anything that isn't a `postgres://` or `postgresql://` URL, with errors that never repeat the text. A `SavedConnection` has `hasPassword`, never the password; the ciphertext comes only from `passwordEnc(id)`. `remove` deletes the connection row only.

**Rationale:** the plan's test asks for the URL without password or `sslmode`; doing it in the repository means no caller can store them by forgetting to. Deleting a connection's drafts and layouts (`connection.forget`) waits for those repositories, because their key format (`dbKey`) belongs to session start. Saving the same connection twice makes two entries; whether to match an existing one is decided with the `connection.open` channel in I11.

## Passwords are encrypted only with a real system keyring

**Date & time:** 2026-10-25 22:58 (I6)

`createSecrets(safeStorage, isReady)` gives `problem()`, `encrypt` and `decrypt`. A password is only handled when the app is ready, `safeStorage` can encrypt, and the selected backend is one of `gnome_libsecret`, `kwallet`, `kwallet5` or `kwallet6`; otherwise `encrypt` and `decrypt` throw `SecretsUnavailableError` with the reason (`not-ready`, `unavailable` or `weak-backend`) and call nothing on `safeStorage`. Before ready, neither `isEncryptionAvailable` nor `getSelectedStorageBackend` is called. The check runs on every call, so a keyring that appears later is used. In the real Electron main process on this machine it reports `gnome_libsecret`.

**Rationale:** the plan says to refuse `basic_text` and `unknown`; an allow-list of keyrings refuses those and anything Electron adds later that isn't known to be safe. `decrypt` is guarded the same way because with a weaker backend it could not read ciphertext made with a keyring anyway. Nothing calls these yet; the connection channels (I11) will.

## Connection errors become messages in one place, matched on codes

**Date & time:** 2026-10-25 23:09 (I7)

`describeConnectionError(error, { host, port, user })` turns a failure into the message of the plan's table: `ECONNREFUSED` (and `ENOENT`, a missing socket file) gives "Couldn't reach Postgres at host:port. Is it running?"; `ENOTFOUND` and `EAI_AGAIN` give "Host not found"; a connection timeout gives "Connection timed out"; `28P01`, `28000` and `3D000` give the password, authentication and database messages; the server answering an SSL request with "no" gives the SSL message; Node's certificate error codes (and anything starting `ERR_TLS_CERT`) give the certificate message; and `UnsupportedVersionError` carries "pgsketch needs Postgres 14 or newer (found X)". Anything else is the first line of the driver's message with passwords removed (`redact`). `ConnectionError` is what the connection code throws: its message is ready to show and the original error is its `cause`.

**Rationale:** a signal is read from the error's `code`, never from words in a message, with two exceptions where the driver gives no code: the timeout (`Connection terminated due to connection timeout` or `timeout expired`, not the word "timeout" alone, so a lock or statement timeout in Validate isn't called a connection timeout) and the refused-SSL text, which is a constant. Added beyond the table: `ENOENT` for sockets and `EAI_AGAIN` for a DNS lookup that can't be answered.

## SSL modes are tried in order, and no `sslmode` ever reaches `pg`

**Date & time:** 2026-10-25 23:09 (I8)

`sslAttempts(mode, ca)` gives the `ssl` options to try: `disable` is `false`; `require` is `{ rejectUnauthorized: false }`; `verify-full` is `{ ca, rejectUnauthorized: true }` (Node also checks the host name) and needs the CA text; `prefer` is encrypted first and `false` second. The next attempt is made only when the server's answer to the SSL request was "no", so a wrong password or an unreachable host is reported as it is instead of being tried again in plaintext. A connection string is split into its parts (`splitConnectionUrl` removes the password and `sslmode`, `pg-connection-string` reads host, port and user) and the parts are passed to `pg`, never the string, so nothing in a URL can set SSL options. The CA file is read only for `verify-full`, and an unreadable one is "Couldn't read the CA certificate file".

**Rationale:** the plan says the selector is the only source of truth and that `pg`'s own parsing of the weaker modes can't be relied on. `pg-connection-string` is a direct dependency (pinned like `pg`) because the app now imports it.

## The main connection

**Date & time:** 2026-10-25 23:09 (I8)

`openMainConnection(params, { onLost })` returns `serverVersion`, `originalSearchPath`, `exclusive(work)`, `query` and `close`. It connects (5 s timeout, `application_name = 'pgsketch'`), checks `server_version_num` is at least 140000 and closes the connection if not, records the `search_path` with core's `currentSearchPath`, then runs `SET search_path = ''` (Postgres shows that as `""`). Every statement goes through `runSingle` (extended protocol, one statement per message); `runSingle` is in `services/run-single.ts` now because the main connection needs it, and I9 adds its test and the task connections. `exclusive` runs a function with the connection to itself and queues the next caller behind it, whether it fails or not; `query` is one statement queued the same way. A break in an open connection is passed to `onLost` once (`pg` can raise several errors for one break, and an unhandled one would crash the process) and not at all after `close`.

**Rationale:** `pg` queues single statements by itself, but a transaction is several, and core's snapshot helper needs the connection for all of them, so the queue has to be around whole sections. Reporting a loss once keeps the later `connection:lost` event from firing repeatedly.

## Desktop DB tests: their own project, helper and CI step

**Date & time:** 2026-10-25 23:09 (I8)

Desktop tests named `*.db.test.ts` are a third Vitest project (`db`, with the long container timeouts); `pnpm test` runs the renderer and main projects and `pnpm --filter @pgsketch/desktop test:db` runs the DB one, which the CI `db` job (Postgres 14 to 18) now runs after core's. `test/postgres.ts` starts a container (version from `PG_VERSION`), optionally with SSL: certificates are made with the `openssl` command (a CA, a server certificate for `localhost` only, and a second CA that signed nothing), and the key is installed by the entrypoint with the owner and mode Postgres insists on. The `ssl` tests use `localhost` for a match and `127.0.0.1` for a host-name mismatch. The Postgres 13 test starts its own server.

**Rationale:** it is a second small container helper next to core's, because the desktop tests need SSL and a chosen version and core's helper doesn't, and sharing one across packages would mean importing one package's tests from the other. The tests need Docker and `openssl`; both are on the CI runners.

## Task connections share the main connection's opener

**Date & time:** 2026-10-25 23:41 (I9)

`openConnection` (the former `openMainConnection`, renamed with `ServerConnection` and `ConnectionOptions`) opens both the main connection and task connections, so SSL, `application_name`, the version check and the `search_path` recording and pinning are the same code. `openTaskConnection` adds `rolledBack(work)`: `BEGIN`, the work, then `ROLLBACK` always (also when the work fails; a rollback on a broken connection is ignored), with the connection to itself meanwhile. It is for Validate's dry run; expression normalization runs core's `normalizeExpression`, which does its own `BEGIN` and `ROLLBACK`, on a task connection's `query`. Everything sent through `runSingle` is one statement per message. Tests: a transaction opened on a task connection is invisible to the main connection and gone after the rollback; `SELECT 1; SELECT 2`, `…; COMMIT` and `…; DROP TABLE` are refused with "multiple commands" and run nothing; a `COMMIT` can't be smuggled into a rolled-back section; and the same call on a plain `pg` client with no values really does run several statements, which is why `runSingle` exists. The 30-second idle close and the "at most three connections" rule are the normalizer's and Validate's to keep (M9, O phases).

**Rationale:** the plan says task connections have "the same settings" as the main one, and a second copy of the opener would drift. A section can't call the connection's own `query` (it would wait for itself), so work gets the `query` it is handed.

## Where the app keeps its files, and one instance per folder

**Date & time:** 2026-10-25 23:41 (I10)

`resolveAppPaths` gives the data folder, the database file and the log file. `PGSKETCH_DATA_DIR` puts all three in that folder (`pgsketch.db`, `main.log`); without it the data is under `~/.local/share/pgsketch` and the log under `~/.local/state/pgsketch`, following absolute `XDG_DATA_HOME` and `XDG_STATE_HOME`. `main/index.ts` reads it first, creates the folder (mode 700), makes it Electron's `userData` folder, and only then asks for `requestSingleInstanceLock`, which Electron scopes to that folder: a launch that doesn't get it quits, and one that does focuses its window when a second launch hands over. The app database is opened and the handlers registered once the app is ready. The exported `log` singleton in `log.ts` is gone: the logger is now made in `index.ts` with the log path from here. Every e2e test starts the app through `launchApp`, which gives it a folder of its own, so tests side by side and a developer's own copy never share a database, a log or the lock. The two new e2e tests start two instances with different folders, and a second launch with the same one, checking that it exits with code 0 and that the first instance receives the hand-over.

**Rationale:** the plan says all paths come from one folder with this override, and that the override also sets the user-data folder the lock belongs to. Putting the log in the same folder when overridden keeps a test's files together.

## The connection channels return a result instead of throwing

**Date & time:** 2026-10-25 23:41 (I11)

`connection.open` and `connection.openSaved` return `{ status: 'opened', session }` or `{ status: 'failed', message }`, as `connection.test` already did, instead of rejecting. Electron wraps a rejection's message as "Error invoking remote method 'x': ConnectionError: …", which the renderer would have to take apart. `SessionInfo` gained `saved`: the saved connection's id and `passwordNotSaved` (a password was given but there is no keyring to keep it), or null when the connection isn't saved. The handlers (`main/ipc/connection.ts`) take their dependencies as `IpcDeps` (the repository, secrets, the session, an event emitter and the function that opens connections), so unit tests run them with a fake connection; `registerAllIpc(ipc, deps)` passes them to every domain. The behavior:

- `open` connects first, then remembers if asked, so a connection that doesn't work is never saved. A password is encrypted only when `secrets.problem()` is null; otherwise the connection is still saved and opened, without the password, and `passwordNotSaved` says so. A connection string's password is taken out and encrypted like any other.
- `openSaved` decrypts the password in main and builds the parameters from the saved row (a URL gets its password put back inside it); the renderer gets a `SessionInfo` and never the password. A password that can't be read gives "Enter the password again" and doesn't connect. A saved connection moves to the top of the recent list when opened.
- The `dbKey` is `<saved id>:<database>` for a saved connection and a SHA-256 of host, port, user and database for one that isn't; `hostKind` is `socket` for a socket kind or a host starting with `/`, `local` for `localhost`, `127.0.0.1` and `::1`, `remote` otherwise.
- Opening another database closes the first only once the new one is open; a failure leaves the old one open. A connection that can't be saved is closed again.
- A connection that breaks by itself emits `connection:lost` once, with the reason redacted, and is forgotten; a connection that was already replaced reports nothing.
- `forget` removes the saved connection only; drafts and layouts wait for their repositories. Saving the same connection twice makes two entries.
- `defaults` gives the operating system user and `/var/run/postgresql`.

**Rationale:** the plan's table says "session info" and "OK or a mapped error"; a result object keeps the message clean. The e2e test of the saved-connection flow attaches to the app over the DevTools protocol (`launchWithKeyring`) because Playwright's own launcher starts Electron with `--password-store=basic`, which removes the keyring; on a machine with no keyring it skips itself with that reason, and the flow is also covered by unit tests with a fake keyring.

## Core is bundled into the main process

**Date & time:** 2026-10-25 23:41 (I11)

`electron.vite.config.ts` stops externalizing `@pgsketch/core` for the main process. The workspace package is TypeScript source with extension-less imports, so Node couldn't load it at run time (the app failed at startup with `ERR_MODULE_NOT_FOUND`); bundled, only what main uses (`currentSearchPath` for now) is included.

**Rationale:** the first run of the app with a runtime import of core is what showed it, and the e2e launch test caught it. Core has no runtime dependencies, so bundling it costs nothing else.

## The renderer's API client, and how the App switches screens

**Date & time:** 2026-10-25 23:55 (J1)

`renderer/api.ts` has one function per use of a connection channel (`api.connection.open(params, remember)`, `openSaved`, `recent`, `close`, `defaults`, `test`, `forget`), typed from the contract and calling `window.api.invoke` when it is called, not when the module loads, so a test can put its own in place (`test-utils.ts` has `installFakeApi`, which answers from a table and records each call). Only the connection channels are wrapped; each later screen adds the ones it uses. `App` holds the open session in state: no session shows Connect, an open one shows the Editor placeholder (the database, host and server version, a notice when a password could not be saved, and Disconnect, which calls `connection.close` and goes back). `shared/hosts.ts` has `isLocalHost`, now used by both the main process (the `hostKind` of a session) and the form (the SSL default), so the list of local hosts is in one place.

**Rationale:** one wrapper per channel in use keeps components from spelling channel names, and reading `window.api` late is what makes the component tests possible without a real preload. Plain state is enough for two screens; the stores of milestone K come when there is an editor to put in them.

## The Connect form

**Date & time:** 2026-10-25 23:55 (J2, J3)

The form (`screens/Connect/`) has three modes, as tabs: **Fields** (host, port, user, password, database), **Connection string** and **Local socket** (socket directory, port, user, database; choosing it fills the directory and the operating system user from `connection.defaults` and drops the password, and choosing it again doesn't overwrite what was edited). The SSL selector follows the host (`disable` for `localhost`, `127.0.0.1`, `::1`, a socket directory or a connection string pointing at one, `require` otherwise) until one is picked, and `verify-full` shows a field for the CA file. Pasting a connection string with `sslmode` sets the selector and removes it from the text (`allow` becomes `prefer`, `verify-ca` becomes `verify-full`, since those are the nearest of the four modes; an unknown value is removed and leaves the selector alone); the database comes from the string's path, and a string without one is an error on that field. Validation is a zod schema per mode in `connect-form.ts` with messages for people ("Enter a port between 1 and 65535"), shown under each field; the contract's schema in main is still the real check. Connect sends `connection.open` with the "Remember this connection" box (off by default); a failure shows the message from main in an alert and leaves the form as it was, and success leaves the screen. Recent connections are buttons above the form, most recent first, and one click calls `connection.openSaved` with its id; a failure to load the list or the defaults is ignored (the form still works). The code is split into the pure form logic (`connect-form.ts`), a hook for the screen's state (`use-connect-screen.ts`) and small components for the fields, SSL and recent list, with a shared `TextField`. shadcn components added: input, label, select, checkbox, card, alert, tabs; the tests polyfill what Radix needs in jsdom (`ResizeObserver`, pointer capture) and use `@testing-library/user-event`.

**Rationale:** the plan's connection-screen section, built on the contract from I1. The CA file is a text field with a path because the contract has no file-dialog channel and the sandboxed renderer can't read a chosen file's path; a native picker can come with the file service. Not built, because it wasn't asked for: forgetting a recent connection from the list, a Test button for `connection.test`, and showing that a password could not be saved anywhere but the placeholder Editor.

## Plan change: the Connect form moves to TanStack Form (J4 to J7)

**Date & time:** 2026-10-26 22:00

The build plan gains four phases after J3 and the phase count goes from 121 to 125: J4 a show/hide toggle on password fields (`PasswordInput`, shadcn `input-group`), J5 one zod schema (a union by mode) that checks each field and produces the connection parameters, J6 a `FormTextField` for a TanStack form field (shadcn `field`), and J7 the form itself on `useForm`. The tech stack, the connection-screen section and the repository structure in the plan are updated to match. Decisions behind it: the password stays optional, and a server that wants one says so in its own words (the error table is not extended); fields that react to each other use TanStack field listeners (the socket mode fill and a pasted connection string's `sslmode`), while the SSL default that follows the host is worked out from the host instead of being a listener; the submit handler parses the values with the schema to get the connection parameters; a failure from `connection.open` or `openSaved` is set on the form with `setErrorMap` and clears on the next edit.

**Rationale:** checked in a scratch project with `@tanstack/form-core` 1.33.5 and zod 4.6.7: `onSubmit` receives the raw values, not the schema's transformed output (so it parses again); listeners can set other fields and also fire when a field is set from code, so they have to be idempotent; `setErrorMap` from `onSubmit` shows a form-level error that clears on an edit. J7 is over the three-file limit and deletes two files, since the old and new forms can't both drive the same fields; the old `TextField` is replaced by `FormTextField` rather than changed in place for the same reason.

## Show and hide on password fields (J4)

**Date & time:** 2026-10-26 22:09

`PasswordInput` is shadcn's `InputGroup` with the input and a trailing icon button (Eye or EyeOff from lucide), masked until the button is pressed. The button is a real button (`type="button"`, so it never submits the form) with `aria-label` "Show password" or "Hide password" and `aria-pressed`, and is reached by Tab. It is used for any password field. The e2e locator for the password became `getByLabel('Password', { exact: true })`, since Playwright matches labels by substring and the button's name contains "password".

## The Connect schema and form are on TanStack Form (J5 to J7)

**Date & time:** 2026-10-26 22:09

`connect-schema.ts` is one `z.discriminatedUnion('mode', …)` over the form's values, with a message for each field, a refinement that `verify-full` needs a CA file, one that a connection string names a database, and a transform to `{ params, remember }`. It also has the SSL helpers (`defaultSslMode`, `effectiveSslMode`) and `takeSslMode`, which lifts a pasted string's `sslmode` out of the text. The form is `useForm` with `validators: { onSubmit: connectSchema }`; its submit handler parses the values with the schema again to get the transformed parameters (TanStack passes the raw values) and calls `connection.open`. A failure is set with `setErrorMap({ onSubmit: { form: message, fields: {} } })`: the form then holds the message as a plain string in `state.errors` (schema failures are objects keyed by field, so the screen reads only the strings), and it clears on the next edit. Fields use `FormTextField` (shadcn `Field`, `FieldLabel`, input or `PasswordInput`, `FieldError`), which shows the schema's message once the field is touched and invalid; a submit touches every field. Two field listeners do the reactions: the mode field's `onChange` fills the socket directory and operating system user and clears the password when it becomes `socket`, and the URL field's `onChange` moves `sslmode` into the selector. The SSL selector keeps `null` until a mode is picked and shows `effectiveSslMode` of the form's values, so it follows the host without a listener. `use-connect-screen.ts` now builds the form, loads the defaults and recent connections, and opens a recent one (reporting its failure on the form); the old `connect-form.ts`, its tests, `TextField` and its tests are gone, their cases moved to the schema, `FormTextField` and Connect tests.

**Rationale:** as agreed in the plan change above. A password left empty is still sent as no password and the server's own message is shown for a missing one, so no error-table row was added. J7 changed four source files and deleted two, as the plan says it would; the old and new forms couldn't both drive the same fields.

## schema.load reads the open database on the main connection (K1)

**Date & time:** 2026-10-28 17:34

`loadSchema(connection)` runs core's `introspect` inside `connection.exclusive`, so the snapshot (`BEGIN … COMMIT`) is the connection's own while it runs and a statement from elsewhere waits behind it. The `schema.load` handler (`main/ipc/schema.ts`, registered in the domain list) takes no input, uses the session's open connection, and throws "No database is open" when there is none; any other failure also rejects, and the renderer is the one that marks the session stale. `schema.fingerprint` and `schema.casts` stay unbuilt until the poller and the SQL generation need them. Tests: a DB test loads core's `basic.sql` fixture (tables, cast data, a fingerprint that is the same twice and changes after a `CREATE TABLE`, the exclusive section, and a copy through `structuredClone`, which is what IPC does), and an e2e test opens the fixture through the real app and checks the model, the enum, the view and the read-only partial index.

**Rationale:** the plan has the introspector return `{ model, casts, fingerprint }` from one snapshot, which core already does; the service only has to keep the connection to itself. The fixture is read from core's test folder so the app and core start from the same schema. In that fixture the unmodeled objects include the sequences behind identity and serial columns, not only the view.

## The schema store (K2)

**Date & time:** 2026-10-28 17:34

`renderer/src/stores/schema/` is a Zustand store in slices: `core.ts` (`baseline`, `desired`, `casts`, `loadedFingerprint`, `stale`, `version`, `load`, `markStale`, `edit`) and `tables.ts` (`addTable`, `renameTable`, `removeTable`, `restoreTable`), put together in `index.ts`, which also gives `createSchemaStore()` (a store of its own, for tests) and the app's `schemaStore` and `useSchemaStore`. `edit(change)` changes a copy of `desired` (`structuredClone`) and bumps `version`, so every model the store has handed out stays as it was; this is marked with a `shortcut:` comment (copying the whole model on each edit). A new table is a random-UUID table in the schema with an `id bigint` identity `ALWAYS` primary key (an auto-named, empty-named `pk` constraint; names are given by `assignNames` when the diff is worked out), and is called `new_table`, `new_table_2`, … within its schema. Removing a table takes its columns, constraints and indexes and the foreign keys of other tables that point at it, and returns `null`, or a message when something read-only depends on it (core's `blockersOfTable`, now exported along with `blockersOfColumn`, so the action and the diff's guard give the same answer): `Can't delete table "invoices": view "open_invoices" still depends on it`. Restoring copies the table and everything of it from `baseline`; foreign keys come back once the tables at both ends are there, so two tables that point at each other are restored in either order. A pending table is removed for good; restoring it does nothing.

**Rationale:** this is the plan's "Editor state" section. A foreign key that was removed on its own before its table was removed comes back with the table: the store doesn't track why something was removed (a shortcut to revisit if that matters). `renderPgType` is now exported from core for the status map.

## Derived diff and status map (K3)

**Date & time:** 2026-10-28 17:34

`derive(baseline, desired)` (`stores/derived.ts`) gives `named` (`assignNames` of `desired`), `ops`, `errors` (validation plus the diff's own), `risks` (each `Risk` with the operation it belongs to) and `statuses`; `derived()` remembers the result per pair of models in nested WeakMaps (an edit makes a new `desired`, a load a new `baseline`), so it runs once per edit however many components ask, and two stores never share a result; `useDerived()` is the hook. `statusMapOf(ops, baseline)` (`canvas/status.ts`) gives each changed object `added`, `modified` or `removed` and, for modified ones, only the fields that changed with their old values (`name`, `type`, `notNull`, `default`, `comment`), taken from `baseline`. A dropped table's columns, keys and indexes are marked removed too, since they have no operation; an object that is dropped and added again (a key whose columns changed) is one modified object; added wins over modified.

**Rationale:** as the plan's "Derived diff" bullet describes it. A blocked removal (a view on the column) leaves the diff without the drop and an error instead, so the status of such an object stays unchanged and the error says why.

## Column actions and their coupling rules (K4)

**Date & time:** 2026-10-28 21:23

`stores/schema/columns.ts` adds `addColumn` (a nullable `text` column at the end of the table, `new_column`, `new_column_2`, …), `renameColumn`, `setColumnType`, `setNotNull`, `setPrimaryKey`, `setColumnDefault`, `setColumnComment`, `removeColumn` and `restoreColumn`. The coupling rules are in the actions: `setPrimaryKey(id, true)` puts the column in the table's primary key (making one if there is none) and turns NOT NULL on; `false` takes it out and leaves NOT NULL on, removing the key when no column is left; neither touches the type or adds identity. `setNotNull(id, false)` is refused for a column in the primary key and for an identity column; `setColumnDefault` refuses a default on an identity column; `setColumnType` keeps an identity column to `smallint`, `integer` or `bigint` (plain, not an array). A refused action returns the reason as a string and changes nothing; one that was done returns `null`. An action on a column that isn't there does nothing, not even bump the version. A column joining an existing primary key changes it, so the diff drops and adds the key; a foreign key that relied on the old key is then reported by validation or rebuilt by the diff, as before. `helpers.ts` has `firstFree` (the unique default names, now also used by tables) and `nextPosition`.

**Rationale:** the plan's "Editor state" section. The primary key toggle is a column action because the coupling is about the column; unique, foreign key and index actions are constraints (K5). K4 changed four files (`columns.ts`, `helpers.ts`, `tables.ts`, `index.ts`) because the shared naming helper replaced a copy in `tables.ts`.

## Constraint, index and schema actions (K5, K6)

**Date & time:** 2026-10-28 21:23

`constraints.ts`: `setUnique` (adds or removes the unique constraint on just that column; composite ones are left alone), `addForeignKey` (any two tables, self-references included, `NO ACTION` both ways), `setForeignKeyActions`, `addCheck` (the expression and columns come from the normalizer), `renameConstraint`, `removeConstraint` and `restoreConstraint`. `indexes.ts` (a separate file, so neither grows long): `addIndex`, `updateIndex` (columns and unique), `renameIndex`, `removeIndex`, `restoreIndex`. `schemas.ts`: `addSchema` (`new_schema`, `new_schema_2`, …) and `setTableSchema`, which moves a table the migration creates and refuses one that is in the database, saying why. New constraints and indexes are auto-named with an empty name and `autoName: true`; naming one yourself sets `autoName: false`, so a pending one stops following its table and columns. Restoring a constraint or index copies it from the loaded schema and does nothing until the table and columns it is built on are there. A foreign key that points at a column or table is created without checking that a key covers it: validation reports that, as the plan says.

**Rationale:** the plan's K5 and K6 rows; the extra `indexes.ts` is the one file beyond them.

## Cascade on column removal (K7)

**Date & time:** 2026-10-28 21:23

`removeColumn` removes the column and, with it, every constraint and index that lists it (read-only ones on its table too, such as a partial index or an exclusion constraint) and every foreign key on any table that points at it. It first asks core's `blockersOfColumn` and refuses, naming them, when a view, policy, trigger or function uses the column or a read-only foreign key on another table points at it (`Can't delete column "total": view "open_invoices" still depends on it`); a partial index on the column does not block, and its drop is listed as destructive. `restoreColumn` copies the column back and, from the loaded schema, each of those that is connected again, so a foreign key whose table is still removed waits and comes back with the table. The functions are in `cascade.ts`, shared with the constraint and index restores. Removing a pending column removes the pending constraints and indexes built on it for good. A constraint that lists the column is removed whole, so removing one column of a composite primary key removes the key, as for a composite unique constraint.

**Rationale:** the plan's cascade rule and its K7 test (a composite unique, a multi-column check and a foreign key from another table go with the column, the diff drops them before it, and nothing blocks generating). `cascade.ts` is a separate file for the pure functions so the same code serves the column actions and the tests.

## The canvas, and the Editor loads the schema (L1, L2)

**Date & time:** 2026-10-28 21:33

The Editor (`screens/Editor/`, a folder now, with `use-load-schema.ts`) asks `schema.load` once when it opens and puts the result in the schema store; until then it says "Loading the schema…", and if the call fails it shows "Couldn't load the schema: <message>" and still has Disconnect. Above the canvas is a slim bar with the old placeholder's content (the heading, which database is open, the "password not saved" notice, Disconnect) until the top bar of phase O1 replaces it. `api.schema.load()` is added to the renderer's client. `Canvas` (`canvas/Canvas.tsx`) is a React Flow canvas with a background and zoom controls, fed by `unionOf(baseline, desired)` (`canvas/model-view.ts`): the edited object where there is one, otherwise the loaded one, so a table the user removed stays on the canvas and a new one appears; one node per table. Nodes are not draggable or connectable yet, and sit on a plain grid in table order (marked with a `shortcut:` comment: auto-layout is L4 and saved positions L6). `tableViews` turns the model into what a node shows; `TableNode` is `schema.table` over one `ColumnRow` per column in table order. A row shows the name, the type as people write it (no quotes, no `public.`), badges for PK, NN and UQ (UQ only for a column that is alone in a unique constraint; a unique index doesn't count), the default as a `= …` chip, and a `→ table.column` chip for each foreign key it is in, with the schema in front when it is another schema's table; a composite foreign key points each column at its own target. The badge and chips are shadcn `Badge`. The jsdom tests need `DOMMatrixReadOnly` stubbed, and look nodes up with `hidden: true` because React Flow keeps a node hidden until the browser has measured it; the e2e test checks they are visible.

**Rationale:** the plan's canvas section: the union of baseline and desired is what lets removed objects stay restorable. L1 changed more than three files (`Canvas.tsx`, the Editor folder and its hook, `model-view.ts`, `api.ts`) because the union and the loading both had to exist for a node to appear; the node and row are L2. The Canvas test, the Editor test and the node and row tests run in jsdom; the e2e test (`editor.spec.ts`) opens the `basic.sql` fixture through the real form and counts the nodes.

## Foreign key lines (L3)

**Date & time:** 2026-10-28 22:02

Every row has four handles (left and right, each as a start and an end of a line, with ids `<column>:<side>-<role>`), so a line can leave or arrive on either side without handles being added later. `foreignKeyEdges(model, positions)` (`canvas/edges.ts`) gives one edge for each foreign key in the union of the loaded and the edited schema, from its first column to the first column it points at (a composite key is one line, not one per column pair); a key whose table or column isn't in the model is skipped. A line leaves the side of its table that faces the other: right to left when the table with the key is to the left, the other way round when it is to the right (the `x` of the table positions decides, so the lines follow the layout). A foreign key to its own table leaves and returns on the right and is drawn by `loopPath`, a curve whose control points are 60 px out to the right of both ends: the ordinary curve between two points at the same `x` has no bulge and ran along the table's edge, which the first e2e run showed. `FkEdge` draws a line with a crow's foot at its start (the table with the key: many rows may point at one) and a double bar at its end (one), as SVG markers (`FkMarkers`, defined once with the theme's muted colour); the edge element carries `data-self-reference`.

**Rationale:** the plan's "FK edges are custom SVG edges with crow's-foot markers; a self-referencing foreign key draws as a loop on the node's side". Handles are not connectable yet: drawing a key by dragging between handles is a later phase.

## Auto-layout (L4)

**Date & time:** 2026-10-28 22:02

`autoLayout(tables, links)` (`layout/autoLayout.ts`) builds an ELK graph with a node per table and, for each foreign key, a port on the row it starts from (east side) and one on the row it ends at (west side), fixed in place so the layout takes the rows into account; it uses the layered algorithm running left to right, so a table with a key sits to the left of the table it points at. `toElkGraph` is exported and tested apart from the layout. The layout runs in a worker (`layout/elk.worker.ts` is ELK's own worker script, `elkjs/lib/elk-worker.min.js`), driven by ELK's API class, which is created when it is first needed; the bundled single-thread build of ELK can't be used in the app, since it looks for a `Worker` it can't find once bundled (the first e2e run failed with `_Worker is not a constructor`). `layout/` takes a `LayoutRunner` so tests run the real layout in the same thread. `useAutoLayout` gives the Canvas positions for the tables that have none: it lays out the whole graph and only the new tables take their place, so one already placed stays; until it answers (and if it fails) tables stay on the plain grid, and the canvas root says `data-layout` = `pending`, `ready` or `failed`. The view is fitted once when the layout first finishes. Positions are still kept in the Canvas's own state, marked with a `shortcut:` comment; the layout store (L6) will keep and restore them.

Tables are now drawn at exactly the size the layout assumes: 300 px wide, a 40 px header, rows of 28 px and 4 px padding, with long names, types and chips cut short (the chips show the full text as a tooltip). Before that the layout assumed 300 px while a long default chip made a node much wider, and the e2e overlap check found two tables on top of each other. The constants are exported from `autoLayout.ts` and used by the node, so they can't drift apart; a component test adds them up.

**Rationale:** the plan has ELK in a worker with one port per column. Using fixed sizes avoids drawing nodes, measuring them and laying out again. The e2e checks that the layout is ready (so the worker works under the page's content security policy), that no two tables overlap, that a table sits left of the one its key points at, and that there is one line per key, each with the markers, one of them a loop reaching beyond its table's right edge.

## Saved layouts: repository and channels (L5)

**Date & time:** 2026-10-28 22:50

Positions live in the app database's `layouts(db_key, object_id, x, y)` table, behind `createLayoutsRepo` (`main/store/layouts.ts`): `get`, `put` (replaces every position of a database in one transaction, rolled back on error), `prune` and `removeForConnection`. Two channels: `layout.get` takes `{ dbKey, tableIds }`, deletes the rows of any table not in `tableIds` and returns what is left; `layout.put` takes `{ dbKey, positions }` and replaces. `connection.forget` now also deletes the layouts of that connection (every `dbKey` that starts with `<id>:`, with `%`, `_` and `\` in the id escaped for `LIKE`).

**Rationale:** the plan has pruning happen on load. Doing it inside `layout.get` (the renderer says which tables exist) keeps the renderer from needing a separate cleanup call and means a table dropped in the database never leaves a row behind. Replace-on-put keeps the repository free of per-table updates.

## Layout store with debounced save (L6)

**Date & time:** 2026-10-28 22:50

`stores/layout.ts` (`createLayoutStore`, with `layoutStore` for the app) holds `positions` for the open database and whether they have `loaded`. `restore(dbKey, tableIds)` runs once the schema is loaded (in `useLoadSchema`); a failed read is treated as no saved layout, so the Canvas lays everything out afresh. `move` (dragging) and `place` (auto-layout) change positions and save 500 ms after the last change; `flush` saves at once and runs when the Editor closes and before another database is restored. A failed save is tried again with the next change or flush. Auto-layout now waits until the positions are loaded and only places tables that have none, so a saved layout is never rearranged; the canvas root stays `pending` until then. Nodes are draggable. A table that has a position but is still pending (new) is saved too and removed by the prune on the next load, since its id changes when it is created.

**Rationale:** the debounce keeps a drag from writing on every mouse move; flushing on unmount avoids losing the last move when the user disconnects within the delay. The e2e test moves a table, waits for the save, restarts the app on the same data folder and checks the node is in the same place in canvas coordinates (its place on screen depends on the zoom the view is fitted to).

## Compact nodes (L7)

**Date & time:** 2026-10-28 22:50

Below 70% zoom (`COMPACT_ZOOM`) a table is drawn by `CompactNode`: the name and the number of columns, at the same width and header height as the full node, with no rows. All of a table's handles are still rendered (hidden), so foreign key lines keep their ends. Clicking a compact node zooms to it with `fitView` (at most 100%), which brings the full node back. `Canvas` is wrapped in a `ReactFlowProvider` so it can read the zoom from the store and call `fitView`. The compact node is shorter than the full one the layout assumed; the gap was accepted rather than laying out again on every zoom change.

**Rationale:** the plan asks for compact nodes at low zoom to keep a large schema readable. The fit on load for the three-table fixture lands at 0.69 in a 900 px window, so the first view can already be compact; the e2e tests zoom with the controls until they are on the side they need.

## Status styling (L8)

**Date & time:** 2026-10-29 10:20

Each table and column of a view carries a `state` (`canvas/object-state.ts`): its diff status (`added`, `modified`, `removed`, from `statusMapOf`), the first validation error on it, and its read-only reason. `tableViews(model, { statuses, errors })` fills it in from the derived diff, which `Canvas` takes from `useDerived()`; without those it is empty, so the views can still be made from a model alone. `stateClasses` gives the look: added is a green left edge and tint, modified amber, removed a red edge and tint with the text struck through and faded, an error a red outline, read-only grey with a lock icon (`LockIcon`, labelled "Read-only"). `stateTitle` gives the hover text: the error message, `Read-only: <reason>` (`READ_ONLY_LABELS` turns each core reason into words), and `Was: type varchar(100)` for what a modified object used to be, from the old values the status map already keeps. The table node and the column row set `data-status` and `aria-invalid` besides, so the tests and the accessibility tree can see them. The status colours are CSS variables in `main.css` (`--added`, `--modified`, and three opaque tints mixed into the card colour, opaque so a foreign key line under a node doesn't show through).

An error is only shown on the table or column it belongs to; errors on constraints and indexes get their place with the footer (M17), and the clickable restore of a removed object comes with the editing phases.

**Rationale:** the plan's diff highlighting table. Putting the state in the view keeps `TableNode` and `ColumnRow` free of store access, so their component tests pass a state in and check the style it gives. The Canvas test edits the real store and checks the rows follow.

## Schema filter and stubs (L9)

**Date & time:** 2026-10-29 10:20

`stores/ui.ts` (the plan's UI store; only the filter is in it so far) keeps `hiddenSchemas`, the ids of the schemas to hide, so a schema that appears later is shown. `chrome/SchemaFilter.tsx` is a shadcn `DropdownMenu` (added with the CLI) with a checkbox item for each schema of the loaded and edited schemas together, which stays open when one is toggled, and "Show all"; its button says how many are shown (`Schemas (1/2)`). Until the top bar (O1) it sits in the Editor's slim bar. `Canvas` leaves out the tables of hidden schemas from the nodes but still lays all of them out, so showing a schema again puts its tables back where they were and never rearranges the rest.

A foreign key from a drawn table to a hidden one ends in a stub: `foreignKeyStubs` (`canvas/edges.ts`) gives a small dashed node (`StubNode`) to the right of the table, level with the key's row and named `→ schema.table`, and a line to it; it can't be dragged or selected, and follows its table. A key the other way round, from a hidden table to a drawn one, has no line and no stub. `foreignKeyEdges` takes the set of drawn tables, and both functions share `endsOf`, which finds the first pair of columns of a key.

**Rationale:** the plan says "FK edges to hidden tables end in a small stub labeled with the target table". Stubs are ordinary React Flow nodes so the existing edge and handle code draws the line to them, instead of a second kind of edge that has no target node. Nothing is drawn for a hidden table's own keys because there is no row to draw them from; the hidden table's schema is one click away in the filter.

## Inline name editing (M1)

**Date & time:** 2026-10-29 12:05

`editors/InlineText.tsx` shows a name as a text button; clicking it turns it into a shadcn `Input` with all the text selected. Enter, Tab or the input losing focus commits, Esc cancels. Text that is empty (after trimming) or unchanged commits nothing, so it never makes a change. A commit calls `renameTable` or `renameColumn` on the schema store; the name is not checked here, since a name that is taken or empty is a validation error shown by L8. The table name in the header and the column name in a row use it. A read-only object and one that is being removed show a plain name with nothing to click (`isEditable` in `object-state.ts`); compact nodes have none, since clicking one zooms to it.

The plan says "Click → inline input" in the interaction table and "double-click the name" in the node section: the table wins, so it is a single click for tables and columns alike. The UI store now holds `editing`, the key of the one input that's open (`<id>:name`), as the plan's UI store lists "the cell being edited"; opening a second input commits the first, as its input loses focus, and `stopEditing(key)` does nothing if another has opened since. The change handler (phase P) can wait on it.

Leaving the input commits instead of discarding because the plan says typed text is never lost. Tab commits on its own key as well as on the blur that follows, so a `finished` flag keeps it from committing twice.

The e2e test needs the change count: until the top bar (O1) there is a small `ChangeCount` (`chrome/ChangeCount.tsx`) in the Editor's bar saying "N changes", from the number of operations in the derived diff. O1 replaces it with its own counters.

**Rationale:** the plan's M1 test, "rename a column; it turns amber and the change count updates". The e2e test brings a table into view by clicking its compact node (`showTable`), since zooming in with the controls can push a table off screen where Playwright can't reach it.

## Input safety (M2)

**Date & time:** 2026-10-29 12:05

The input carries `nodrag nopan` (React Flow's classes), so selecting its text with the mouse doesn't move the table or pan the canvas, and the name button and the PK/NN/UQ buttons carry `nodrag` so dragging from them moves the table instead of starting nothing. React Flow already ignores key presses that come from an input; on top of that `Canvas` sets `deleteKeyCode={null}`, so Backspace and Delete never delete a node, whether or not an input has focus. The canvas ignores node removal changes anyway; a table is deleted from its toolbar (a later phase).

**Rationale:** the plan's rule, "Delete/Backspace never remove nodes while an input has focus". Turning the key off outright is safer than relying on focus checks and costs nothing, since the key was never meant to do anything. The e2e test selects text by dragging, checks the table hasn't moved, presses Backspace in the input (it edits the text) and with the table selected (it stays).

## PK, NN and UQ switches (M3)

**Date & time:** 2026-10-29 12:05

`KeyBadges` renders the three badges on every column as buttons with `aria-pressed`, faded when off. PK calls `setPrimaryKey` (which turns NOT NULL on and leaves it on when PK is turned off), NN `setNotNull`, UQ `setUnique`. NN is disabled while the column is in the primary key or is an identity column, with the reason as its hover text; all three are disabled on a read-only column and on one being removed. `ColumnView` now has `identity`. The badges used to appear only when on; they now always show, so a row has less room for a long name or default (both are cut short as before).

**Rationale:** the plan's M3. Locking NN instead of showing the store's refusal message means the message can't happen from the UI. The component test runs the real store: PK on a nullable column turns NN on and locks it; PK off leaves NN on and unlocks it. The e2e test does the same on the fixture and checks an identity column's NN is disabled.

## Fixes found while trying M1–M3 by hand

**Date & time:** 2026-10-29 13:10

Three things showed up when the app was tried by hand.

**Column names were squeezed out of their row.** With PK, NN and UQ always shown (M3) plus the type and the chips, the name and type were cut to a letter or nothing. `ColumnRow` now gives the name `max-w-28 shrink-0`, lets the type and the default and foreign key chips shrink (the chips first, `shrink-3`, and cut with an ellipsis; the full text is in their hover), and the lock and the switches never shrink; the switches are a little narrower (`px-1.5`). The e2e test checks no name is cut. The row is still 300 px wide, so a long default or target is cut short.

**Turning UQ (or PK) on or off didn't change how the row looked.** The diff gave the new constraint a status, not the column, and a column's PK and UQ badges are drawn from those constraints. `statusMapOf` now marks a column modified, with `old: { unique: false }` or `{ primaryKey: true }` and so on, when a primary key it is in, or a unique constraint on just that column, is added or dropped (`Was: not unique`). A column that is in a key that is dropped and made again with it still in (widening a key) isn't marked. A unique constraint on several columns isn't a UQ badge, so it marks nothing.

**The e2e suite was flaky under load**, failing now and then on the layout or the nodes not being ready within 5 s while two apps and the container ran together. Playwright's `expect` timeout is now 10 s (`playwright.config.ts`); the test timeout is as before.

## Type picker (M4)

**Date & time:** 2026-10-29 15:40

`editors/TypePicker/` is the type of a column as a button that opens a shadcn `Popover` with a `Command` (cmdk, added with the CLI along with `popover`): a search box over the built-in types and the database's enums. The built-in list (`types.ts`) uses the names the model uses (`format_type`'s short names: `integer`, `bigint`, `varchar`, `timestamptz`…) and says which have parameters: `varchar` and `bpchar` a length, `numeric` a precision and a scale, `timestamp`, `timestamptz`, `time` and `timetz` a precision. Choosing a type changes the column at once; a type without parameters closes the popover, one with them stays open and shows a number input for each, and an empty input means none (a scale with no precision is dropped, since it means nothing). The array switch is a checkbox. Enums come from the loaded schema (`use-enum-types.ts`; they can't be edited in 0.1.0), listed as `schema.name`; domains and other user types are not offered.

If the store refuses the change (an identity column has to stay an integer) the popover stays open and says why, and the column keeps its type. A read-only column or one being removed shows its type as plain text. `ColumnView` has `pgType` (the type itself) and `tableId` besides its `type` label.

**Rationale:** the plan's type picker. Applying each change as it is made means there is no apply button, and the diff, the amber row and the change count follow while the popover is open.

## Adding and deleting columns, and the keyboard (M5)

**Date & time:** 2026-10-29 15:40

Enter on the name of the last column of a table commits it and goes on to a new column with its name ready to type (`addColumnAndEdit`); typing a name and Enter makes the next one. Esc on a column that was made that way and not yet named takes it away again (the UI store's `addedColumn`, cleared whenever an edit ends), so a run of Enters ends with Esc and no stray `new_column`. Esc on any other name only cancels the edit. A `⋯` at the end of each row, shown when the row is hovered or has focus, deletes the column, or, for one that is being removed, restores it (the plan says "click to restore"; this is that click). A read-only column has no menu. If something depends on the column (a view, a read-only foreign key elsewhere) the store refuses and the reason is shown as a notice under the bar (`ui.notice`, with Dismiss), which the table toolbar uses too.

`InlineText` changed with this: Enter and Esc give focus back to the name (a moment later, so that Enter's own key press doesn't land on the button and open it again), Tab commits and leaves the input where the browser would have taken it, and the input is focused from an effect that tries again for a few frames, because React Flow keeps a table hidden for an instant after its content changes and a hidden input can't take focus (`autoFocus` lost it every time a column was added). The plan's Tab order, name → type → next row, is the page's own order here: the PK, NN and UQ switches are tab stops between the type and the next row, so they stay reachable with the keyboard.

**Rationale:** the plan's M5 ("Enter on last row adds a column") and its e2e test, three columns with the keyboard alone. The Esc rule is mine, so that the keyboard flow doesn't leave an extra column behind.

## New tables and the table toolbar (M6)

**Date & time:** 2026-10-29 15:40

A double-click on the empty canvas makes a table with its top left corner at the cursor and its name ready to type (`createTableAt`). It does nothing on a table, and when the tables are compact (they can't be edited at that zoom). React Flow's own double-click zoom is off. The schema is `newTableSchema`: the one schema the filter leaves showing, otherwise `public` if it is shown, otherwise the first by name. The new table has the identity key column the store gives it, and its position is saved like any other (and dropped on the next load, since its id changes once it exists).

`TableToolbar` is React Flow's `NodeToolbar` above the table while it is hovered or selected, with Add column (as the Enter flow: the new name is ready) and Delete table, whose refusal is shown as the notice; a removed table has only Restore table, and a read-only one has no toolbar. Add index, add check and comment come with their own phases. In the tests `NodeToolbar` is replaced by a pass-through, as jsdom has no measured node to put it next to.

**Rationale:** the plan's M6. The e2e test finds a point of empty canvas on the page and checks the new table's corner is there.

## The e2e suite is still flaky

**Date & time:** 2026-10-29 15:40

Across about a dozen full runs, some pass whole (26 of 26) and others lose one to six tests that wait for the Editor or a connection message and time out at 10 s, always on code unrelated to what changed (the connect screen's wrong password test fails too). Thirty app launches in a row in one test all got the Editor in under a second, and one with a single worker fails in clusters too, so it looks like the machine or Docker stalling now and then, not a race in the app; it has not been found. Every new test passes on its own and in the runs where the suite is whole.

## Closing the type picker, and a safe strip above the table (M4, M6 follow-up)

**Date & time:** 2026-10-29 16:20

**The type picker stayed open when the empty canvas was clicked.** The click reached the page but the popover didn't close for it (it did for a click on the bar above the canvas; React Flow's pane is the odd one out). The picker's open state is now the UI store's `editing` (key `<column id>:type`), the "open popover" the plan lists there, instead of its own state, and `Canvas` ends any open edit on a pane click (`cancelEditing`). One side effect: opening the picker ends an inline name edit that is open, which commits it first as its input loses focus.

**The toolbar went away on the way up to it.** The toolbar floats 4 px above the table, and for an instant the pointer was over neither. `TableNode` is now a wrapper `div` that holds the hover, with the table and, while the toolbar is shown, an invisible strip above the table's top edge (`h-14`, 56 px, widened by hand from the first `h-5`), which covers the gap and the toolbar. It is outside the table box (the table clips its content) but inside the wrapper, so the pointer over it counts as over the table. The e2e test moves the pointer from the header to the toolbar 40 steps and checks the toolbar is visible at each; without the strip it fails. A double-click on the strip above a hovered or selected table no longer reaches the canvas, so it doesn't make a table there.

## Schema picker for new tables (M7)

**Date & time:** 2026-10-29 19:10

For a table the migration creates, the schema before the dot in the header is a menu (`editors/SchemaPicker.tsx`, a shadcn `DropdownMenu`): the schemas as radio items, the current one ticked, and "New schema…". That makes a pending schema, moves the table into it and opens its name to type, in its row of the menu, which stays open. A table that is in the database shows its schema as plain text, as before. `TableView` has `schemaId`.

Both this menu and the Schemas filter put a pen and a trash can at the end of the row of each schema the migration creates (`editors/SchemaRowActions.tsx`; a schema in the database has neither, since renaming and dropping those waits for 0.2). The pen turns the name into an input in the row (the existing `InlineText`); the trash can deletes the schema, or, if a table is in it, says so in the notice bar and deletes nothing. Neither icon also chooses or ticks the row. The store has `renameSchema` and `removeSchema`, both for schemas the migration creates only; deleting also removes it from the diff, so the migration no longer creates it. Both menus take their list of schemas from `hooks/use-schemas.ts`.

While a name is being typed in a menu, the input is not a menu item, its keys don't reach the menu (no typeahead, no Enter or Space choosing an item), and the other items stop the menu from moving the focus: a Radix menu focuses the item under the pointer, and the menu itself when the pointer leaves an item, which took the focus from the input (the e2e test showed it) until the items were given a handler that prevents it (`whileRenaming`). Esc in the input gives up the rename and, as it is Esc, closes the menu too.

**Rationale:** the plan's M7 says "New schema…" creates a pending schema, and says nothing about naming it. A schema that could only be called `new_schema` would be of little use, so the name opens as soon as it is made.

## Removed objects and their foreign keys (M8)

**Date & time:** 2026-10-29 19:10

A foreign key the change drops is drawn red, dashed and faded (`FkEdge`, from `data.removed`, which `foreignKeyEdges` sets from the set of removed ids that `Canvas` takes from the status map). Deleting a table marks the keys it has, and the keys other tables have to it, as removed, since the diff drops both; restoring the table brings both back. A click on a removed column's row brings it back; a click on the header of a removed table brings the table back, and so does a click on a row of a removed table, since a column can't be there without its table. The `⋯` menu's "Restore column" does the same for the keyboard; the menu stops the click so the row doesn't restore it a second time. The hover text of a removed object says "click to restore".

A removed foreign key can't be restored on its own by clicking its line: that comes with the foreign key popover (M12).

**Rationale:** the plan's "Removed: red, struck through, faded; click to restore" and its M8 test, deleting a referenced table. The e2e test deletes `users` from the fixture and expects two removed lines (its own to itself and invoices' key to it), the third staying, and none after a restore.

## Normalizer service and `expr.normalize` (M9)

**Date & time:** 2026-10-29 19:10

`services/normalizer.ts` (`createNormalizer`) answers `expr.normalize` requests on one task connection, opened by the first request and kept for the next, and closed after 30 s with none (`IDLE_MS`; a request in progress holds it open, and a request restarts the 30 s). Requests queue on the connection (`exclusive`), and `normalizeExpression` from core runs each in its own `BEGIN … ROLLBACK` on a temporary copy of the table, so it needs no transaction from the task connection (which would nest). A connection that fails to open is not kept, and one that breaks (`onLost`) is dropped, so the next request opens a new one. The normalizer is part of the open session (`ActiveSession.normalizer`): it is made when a database is opened, and closed when the session is replaced, closed or lost. `IpcDeps` has `openTask` (the way task connections are opened) for tests. `ipc/expr.ts` is the channel: it needs an open database, and the input is checked by the contract's schema before anything runs.

The answer is core's: `normalized` with the text (and, for a check, the columns it uses in the order Postgres stores them), `invalid` with Postgres' own message, or `raw` with the text as typed when the role can't create temporary tables or the session is read-only. Core now exports `quoteIdent` and `quoteLiteral` (the DB test needed them).

**Rationale:** the plan's "one reused task connection per window (closed after 30 s idle)". Tying it to the session means Disconnect closes it at once instead of leaving a connection for 30 s. The DB test (Postgres 14, 16 and 18) covers a default, a check's columns, an error, six requests at once on one connection, the idle close and a role without TEMP; unit tests cover the sharing, queueing, timer and failure cases; an e2e test calls the channel through the preload bridge and sees two backends.

## Errors are shown as toasts

**Date & time:** 2026-10-29 21:30

Everything the app tells the user went wrong is an error toast from `sonner` (the shadcn `Sonner` component, with its `Toaster` in `main.tsx`), instead of a banner or text in the page. What was changed:

- **Refusals of an edit** (a column or table something depends on, a schema with a table in it, a table that can't move, a schema in the database): the store actions return the reason, and `showRefusal` (`lib/refusal.ts`) shows it. The message is the toast's id, so the same refusal again shows one toast, not a pile. The `notice` in the UI store and its bar under the top bar are gone.
- **A type the store refuses** (an identity column that has to stay an integer): a toast; the picker stays open and the column keeps its type. The red text inside the popover is gone.
- **A schema that can't be loaded**: a toast that stays (`id: 'load-failed'`, no time limit) until the Editor goes, which dismisses it. The red banner in the Editor is gone; Disconnect is still in the bar.
- **A connection that fails to open** (and a saved one that fails): a toast with the message. The red alert in the Connect form is gone, and so is the form error it was kept in; the form is no longer marked invalid by a server failure, so it can be tried again straight away.

What stays as it was: the messages under a field while it is filled in (the form's validation, like "Enter a host"), which belong to the field; the red outline and hover text of a table or column with a validation error, which the plan puts on the node (M17); and the note that the password was not saved, which is a notice and not an error.

**Rationale:** one place and one look for everything that goes wrong. A toast also stays out of the way of the canvas, unlike the bar that moved it down.

## Toast colours

**Date & time:** 2026-10-30 09:40

The Toaster (`components/ui/sonner.tsx`) has `richColors` on, and each kind takes its colours from the ones the diff highlighting already uses in `main.css`: error is the red tint with `--destructive`, success the green tint with `--added`, warning the amber tint with `--modified`. The text is darkened by mixing it with `--foreground` (45–75 %), since the plain amber and green read poorly on their own tint. Info and the plain toast keep the popover colours, as asked. No colour is written in the component; they are all variables.

**Rationale:** one set of colours for "added", "modified" and "removed" everywhere, so a red toast and a removed row are the same red. Checked by screenshots of each kind in the built app.

## Expression input with live normalization (M10)

**Date & time:** 2026-10-30 13:30

`editors/ExpressionInput` is an input for a SQL expression (a default now, a check later). Its hook asks `expr.normalize` 400 ms after the last key, and shows Postgres' own error under the input, and, when the canonical text is not what was typed, "Stored as …". It hands each answer (a cached one too) to `onAnswer`. An empty input asks nothing. A request that fails (no database open) says "Couldn't check the expression: …" and is asked again the next time. The renderer's `api` has `expr.normalize`.

Answers are cached by request in `normalize-cache.ts` (`normalize` for anything that needs one, `cachedAnswer` to look): the key is the fingerprint of the loaded schema, the expression, what it is for and every column of the table, so another table or column is another request, and nothing outlives a reload of the database. A request in flight is shared, so the same thing asked twice at once is asked once; a failed one is not remembered. The first `raw` answer (a role that can't create temporary tables) sets `normalizationFallback` in the UI store, for the check editor to read (M14), and shows one warning toast that stays.

**Rationale:** the plan's M10 test: errors inline, one request 400 ms after typing stops, cached results not asked again. Errors of an expression are inline because they belong to the input, as the form's field errors do.

## Default popover (M11)

**Date & time:** 2026-10-30 13:30

The default of a column is a chip (`editors/DefaultPopover/`) that opens a popover with three tabs: presets for the type (`presets.ts`: `0` for numbers, `false` and `true`, `''` for text, `gen_random_uuid()`, `now()` for timestamps, `CURRENT_DATE`, `LOCALTIME`/`CURRENT_TIME`, `'{}'` and `'[]'` for json, `'{}'` for any array, and the labels of an enum), a constant (quoted for any type but numbers and booleans) and any expression (typed in an `ExpressionInput`; Set default is on once Postgres has read it). Whatever is chosen goes through the same normalizer, so it is stored the way Postgres reads it back (`'banned'::public.user_status`) and a default put back as it was is not a change (the e2e test takes `now()` off `created_at` and puts it back, and the count is 0). Postgres rejecting it is said in the popover and nothing is set. "Remove default" clears it. A column with no default shows a faint "+ default" chip while its row is hovered or has focus; an identity column shows nothing, since it can't have one, and a read-only column shows its default as plain text.

The chip's open state is the UI store's `editing` (`<column id>:default`), like the type picker, so a click on the empty canvas closes it. Because a chip is now something to click, the node is wider (360 px, was 300) and a default keeps at least 3.5 rem for itself, with the type giving way first; before that a row with a long type left the chip 18 px wide.

**Rationale:** the plan's M11. Presets are the ones that make sense for the type; there is no list for types such as `inet`, which take a constant or an expression.

## Foreign keys by dragging, and their popover (M12)

**Date & time:** 2026-10-30 13:30

A line can be dragged from the edge of one row to the edge of another, in any table, including the same one. The handles of a row are connectable (React Flow in loose mode, so it doesn't matter which of the four handles is used), except in a removed row and in compact nodes. The key belongs to the row the drag started from, and points at the one it ended on (`onConnectStart` keeps the start, since React Flow calls the source whichever handle kind a drag begins at). `connectColumns` makes it with `addForeignKey`, and if the model can't have it (the other column is not a key, the types differ…) takes it away again and shows the validation message as a toast; a column or table that is read-only can't start a key, but can be pointed at.

A click on a line opens `editors/FkPopover.tsx` where it was clicked: the key (`invoices.user_id → users.id`), what happens on delete and on update (shadcn `Select`: no action, restrict, cascade, set null, set default), and Remove. For a key the change drops it offers Restore instead (which M8 left for here), and for a read-only key it says why and offers nothing. Changing the action of a key that is in the database is a drop and an add in the diff (two changes), which the e2e test checks. Its open state is `editing` = `<key id>:fk` again, with the position of the click kept by the canvas.

**Rationale:** the plan's M12, with the validation done on the new key instead of leaving an invalid one that no node shows until M17.

## The node footer, and the index and check editors (M13, M14)

**Date & time:** 2026-10-30 18:20

Every table has a bar at its foot (`canvas/NodeFooter.tsx`, `FOOTER_HEIGHT` 28 px, counted in `nodeHeight`): "2 indexes · 1 check", and, to the right, what depends on the table and PGSketch doesn't edit ("1 view", names on hover; sequences are left out, since an identity or serial column has its own). A click opens it into two lists, Indexes and Constraints, with "+ Index" and "+ Check" under them; opening it is local to the node, and an index or check being added opens it and leaves it open. The toolbar has Add index and Add check too, which open the same editors. The lists show state like rows do (green, amber, struck through, red outline, lock), a removed one comes back by a click, and the name of an index or constraint is renamed in place (which stops its name following its table and columns).

`IndexEditor` picks columns in the order they are clicked (each shows its place; clicking again takes it out) and has a Unique box; its name is the one `assignNames` gives (`invoices_total_user_id_idx`). `CheckEditor` is an `ExpressionInput` whose answer carries the columns the check uses, and "Add check" is on once Postgres has read it; the name follows the columns (`line_items_check` for several, `line_items_label_check` for one). When the role can't create temporary tables (the fallback flag from M10) it says so instead of showing an input, and adds nothing.

The footer lists checks and every constraint that is read-only (an exclusion constraint, a deferrable key), but not primary keys, unique constraints or foreign keys, which the rows and lines already show. `ExpressionInput`'s `onAnswer` now gets `null` the moment the text changes, so an editor can never add an answer that belongs to older text (the default popover had the same gap).

**Rationale:** the plan's "N indexes · M checks, expands inline" and its M13 and M14 tests. The layout is made once, so a footer opened into lists makes the node taller than it was laid out for; it can then overlap the table under it until the next arrange.

## Comments (M15)

**Date & time:** 2026-10-30 18:20

A table's comment is edited from its toolbar, a column's from `⋯` → Comment…; both open `editors/CommentPopover.tsx`, a textarea over the header or the row (UI store `editing` = `<id>:comment`). Saving nothing removes the comment. An object with a comment shows a small speech bubble on its header or row, with the text on hover and a click to open it. The store has `setTableComment`. The popover from the row menu opens when the menu has let go of the focus (`onCloseAutoFocus`): opened sooner, the menu took the focus back and closed it at once, which the e2e test showed.

**Rationale:** the plan's M15; the e2e test checks a column's and a table's comment each count as one change and that saving nothing puts the count back.

## Read-only objects and errors on nodes (M16, M17)

**Date & time:** 2026-10-30 18:20

What PGSketch doesn't edit has a lock (`LockIcon`) and the reason on hover, as the table and column had since L8, and now the footer lists too: a read-only index (hover also has its definition from Postgres) or constraint has a lock, its name is text, and it has no delete. Whatever depends on a table is counted in the footer. The e2e test uses a second server with a table of a generated column and an exclusion constraint, and the fixture's partial index and view.

An error on an index or a constraint of a table is an error on the table too: its node is outlined (`aria-invalid`) with the message on hover, and the entry in the footer that has it is outlined too. The e2e test names a new index `invoices`, which clashes with the table of that name in the same schema, and sees both; renaming it again takes them away.

**Rationale:** the plan's M16 and M17. Putting a child's error on the table means a collapsed footer can't hide it.

## Drafts repository and channels (N1)

**Date & time:** 2026-10-31 10:10

`store/drafts.ts` keeps one draft for each database (`dbKey`) in the app database's `drafts` table: the edited schema as JSON text the main process never reads, the fingerprint it was made on, and when. `put` replaces the draft, `clear` removes it, `removeForConnection` removes those of every database opened through a saved connection (the keys start with the connection's id; `%` and `_` in it are escaped, as for layouts). `ipc/drafts.ts` is `draft.get`, `draft.put` and `draft.clear`, their input checked by the contract, which refuses an empty fingerprint or text. `connection.forget` deletes the drafts with the layouts. A draft of an unsaved connection is under its hash key, which is the same on every start.

**Rationale:** the plan's N1; written like the layouts repository, so the two work the same.

## Fingerprint poller (N2)

**Date & time:** 2026-10-31 10:10

`services/poller.ts` (`startPoller`) reads the fingerprint of the open database every 3 s (`POLL_INTERVAL_MS`) and calls `onChange` once for each change from the one before; the first reading is only remembered. Readings never overlap (the next is timed from the end of the last), one that fails is skipped, and the timer doesn't keep the app from quitting. A change that is made and undone between two readings isn't seen, which is fine: the poller only says when to look. The session starts one when a database is opened (`ActiveSession.poller`, stopped when the session is replaced, closed or lost), and it emits `schema:changed`; `IpcDeps.pollMs` lets tests choose how often.

`schema.fingerprint` reads it from the database now, on the main connection, and is not what the poller last saw: a script or a draft is checked against the fingerprint of the moment, as the plan says, so correctness never depends on poll timing.

The DB test (Postgres 16; 14 and 18 too) has an `ALTER TABLE` from outside give exactly one event within seconds and none after, `ANALYZE`, `VACUUM`, `VACUUM FULL`, `TRUNCATE` and writes give none, and a table dropped and made again as it was give one (the fingerprint has OIDs). An e2e test sees the event reach the renderer once, and none for `ANALYZE`.

**Rationale:** the plan's N2.

## Saving and restoring edits (N3)

**Date & time:** 2026-10-31 10:10

`stores/persistence.ts` watches the edited schema of the open database and, a second after the last edit, saves it with the fingerprint it was loaded with; when the edits have come to nothing (the diff has no operations) it clears the draft instead, so undoing everything leaves nothing to restore. It saves what is left when the Editor goes (disconnecting) and before the window unloads. A save that fails is tried again with the next edit or flush. Nothing is saved before the first edit, and a schema loaded again (which has no edits) clears the draft.

On opening, `useLoadSchema` asks for the draft after the schema is loaded, and `restoreDraft` (`stores/draft-restore.ts`) gives it back only if it was made on the schema that has just been loaded, that is, the same fingerprint, which has every OID in it, and if every object in it that has an id from the database (`t:16394`, `c:16394:2`…) is in the loaded schema; objects made in the editor have random ids, and are not looked for. It also checks that the text is a schema model. Anything else is thrown away (`draft.clear`) with a toast that stays: "Your unsaved edits were not restored: the database changed since they were made." A draft that can't be asked for doesn't keep the database from opening. The positions of the tables of a restored draft are restored too, since the layout is asked for with the ids of the tables of the edited schema, not only the loaded one.

This is the plain discard of the plan's N3; N4's change handler replaces it with "Changes applied" when the database now matches the edits.

**Rationale:** the plan's N3. The e2e tests restart the app on the same data folder and see the edit again; undoing it leaves nothing for the next start; and dropping and making a table again while the app is closed, as a dump and restore does, leaves the draft thrown away, with the notice, and gone for next time.

## When the database changes under the open schema (N4)

**Date & time:** 2026-10-31 15:20

`stores/schema/change-handler.ts` (`createChangeHandler`) is the plan's `onSchemaChanged`. It reads the schema again (`schema.load`, changing nothing yet), waits if an input or popover is open, and then decides in one step from the edits as they are at that moment: the same fingerprint as was loaded is nothing to do (and makes a stale schema fine again); no edits take the new schema as it is (`adopt` in the core slice); edits that the database now has by name (core's `matchesByName`, against the edited schema with auto-names given) are taken as applied, with a "Changes applied" toast; any other edits mean the schema goes stale (`markStale`) and the edits are kept. Because the decision is made after the wait, never before, an edit made while the database was being read, or text committed from an input that was open, is part of what is compared: the edit is kept and the schema goes stale instead of being overwritten. If the read fails the schema goes stale too. Handlers run one at a time; a change that comes in meanwhile makes one more look afterwards. The edits of an applied schema are gone from the store, so the draft is cleared by the persistence that watches it.

It runs when the main process says `schema:changed`, once when the Editor is ready if the fingerprint then differs from the loaded one (the poller may have spoken before the Editor listened), and after a reconnect. At session start the draft is classified (`classifyDraft`): restored when it fits, "Changes applied" when the database changed to what it asked for (the draft is cleared), and discarded with the notice otherwise, replacing N3's plain discard. `schema.fingerprint` and `onEvent` are in the renderer's `api`.

**Rationale:** the plan's N4. The handler is a module of its own, not part of the store's core slice, to keep the slice to state; the slice has `adopt` and `clearStale`. Not decided: while stale, Generate SQL and Validate are to be disabled, which waits for the SQL panel (O); the flag `stale` is there for it.

## Places of tables when the database makes them (N5)

**Date & time:** 2026-10-31 15:20

A table made in the editor has a random id and a saved position; when the database makes it, its id is the database's. `tableIdMap` (`stores/schema/table-remap.ts`) finds, by the names of the schema and the table, which table of the old model is which of the new, and `layoutStore.remap` moves each position to the new id and forgets the old one (a place already taken under the new id stays, and it is saved like a move). It runs when the handler adopts applied edits, and at session start for applied edits (where the layout is asked for with the ids of the draft's tables as well, or the pending ones would be pruned before they can be moved).

Not remapped: schemas made in the editor are hidden or shown by id in the schema filter, and that is not carried over, so one that was hidden shows again.

**Rationale:** the plan's N5; the e2e test checks a new table is at the same place after "Changes applied", with a database id, and after a restart.

## Stale banner and reload (N6) and lost connection (N7)

**Date & time:** 2026-10-31 15:20

`chrome/StaleBanner.tsx` shows what can't be trusted as toasts that stay (`duration: Infinity`, `dismissible: false`, so they can be neither swiped away nor closed; the only ways out are their button and the trouble going by itself). Stale: a warning toast, "The database schema changed outside pgsketch.", with the button Reload, which does not close the toast but asks "Reload and discard N unsaved changes?" (a shadcn `Dialog`; N counts the operations); confirmed, it reads the schema and loads it, which drops the edits and the stale flag (the draft then clears by itself, and the toast goes with the flag); a read that fails says so in another toast and keeps the edits and the notice. Lost: an error toast, "The connection to the database was lost (reason). Your edits are kept.", with the button Reconnect (it says "Reconnecting…" while it works and a second press does nothing), which opens the database again and then lets the handler look at it, since it may have changed while it was down; the toast goes when the connection is back. Both go with the Editor. The component is still called a banner, since that is what the plan calls it.

Detection was in `services/connection.ts` for errors; a server that stops can also close the connection with no error, so `end` counts as lost too (once, and never for a close the app asked for). `connection.reconnect` is a new channel: the main process keeps, in memory only, the parameters and saved-connection details of what was opened last, so an unsaved connection can be opened again without asking for the password; it is forgotten when the user disconnects. A reconnect that fails answers with the message and can be tried again. The e2e tests end the sessions with `pg_terminate_backend` (banner, reconnect, edits kept) and stop the container (banner, and Reconnect says it can't while it is down).

**Rationale:** the plan's N6 and N7. The plan says "reconnect banner"; without the parameters in the main process it could only send the user back to the Connect screen.

## The top bar (O1)

**Date & time:** 2026-11-01 11:30

`chrome/TopBar.tsx` replaces the slim bar: the database, its host and the Postgres version on the left (with an invisible "Editor" heading, which is what the app's screens and tests look for), and on the right the count of changes, the schema filter, **Reload**, **Auto-arrange**, **Generate SQL** and **Disconnect**. The count (`ChangeCount`) is "N changes" with a span for each kind of risk beside it ("· 1 destructive", "· 1 breaks app code"), so the plain count is still one piece of text of its own.

Generate SQL is off, with the reason as the tooltip of the element around it (a disabled button has none of its own), while the schema is loading, the connection is lost, the schema is stale, an edit has an error (the first message is named), or there are no changes; `generateBlocker` (`chrome/generate-state.ts`) says which, in that order, and the SQL panel uses it too. Reload reloads at once when there are no edits and otherwise asks "Reload and discard N unsaved changes?" (`ReloadDialog`, which the stale toast's Reload button opens too through the UI store; `reloadSchema` and `requestReload` are in `chrome/reload.ts`). Auto-arrange (`canvas/arrange.ts`) lays every table out again, those that had a place included, and asks the canvas to fit them in the view; the layout otherwise only places tables that have no place.

**Rationale:** the plan's top bar and its O1 test, Generate SQL off with no changes or errors.

## The SQL panel (O2)

**Date & time:** 2026-11-01 11:30

Generate SQL opens a drawer under the canvas (`sql/SqlPanel.tsx`) with a read-only CodeMirror 6 view (`sql/SqlView.tsx`, `@codemirror/lang-sql` with the PostgreSQL dialect, line numbers, themed with the app's colour variables; it can be selected and copied but not changed). The SQL is made by `useMigration` (`sql/use-migration.ts`) with core's `renderMigration`, again whenever the edits, the loaded schema, the stale flag or the connection change. Before each time, `schema.fingerprint` is asked, and it must be the fingerprint the schema was loaded with, not what the poller last saw. If it isn't, `onSchemaChanged` looks first: if the edits were applied they are taken and there is nothing left to generate; if not, the schema goes stale and generation is blocked; if the handler leaves everything as it was and the database still differs, it is blocked too ("the change is not taken yet"), so SQL is never made for a database that changed under the edits. Fresh cast data is read for every generation through `schema.casts` (a handler added now, with core's `introspectCasts` exported). A failure of any step shows "Couldn't generate the SQL: …" and no SQL.

Not in the panel yet: Copy, Save and Validate (O4–O7).

**Rationale:** the plan's SQL panel and its pre-check. The e2e tests ask for the SQL at once after an external change, before the poller can have said anything, which is the pre-check's own path.

## The risk summary (O3)

**Date & time:** 2026-11-01 11:30

`sql/RiskSummary.tsx` shows the risks of the migration counted by kind in the fixed order destructive, may fail, breaks app code, locks or slow, each count a button that opens into the list of what it is about (each by itself); the destructive count is red. With none it says "No risks found." It is in the panel's header while the SQL is ready.

**Rationale:** the plan's O3; the component test has the counts, the order, opening and closing each list on its own.

## Copy and Save (O4, O5)

**Date & time:** 2026-11-01 00:10

**Copy** writes the text of the migration (the whole file, as shown) to the clipboard with `navigator.clipboard.writeText`, and the button says "Copied" for 1.5 s; a clipboard that refuses is an error toast. **Save** sends the text and a suggested name to `sql.save`. The name, `YYYYMMDD_HHmmss_pgsketch.sql` in the time of whoever saves, is made by `migrationFileName` in `shared/file-name.ts` and not in `services/files.ts` as the plan lists it, because the channel takes the name from the renderer and the renderer can't import from the main process. In the main process `services/files.ts` opens the native dialog (`electron`'s `dialog`, attached to the focused window, with a `.sql` filter) at the folder of the last save, or the Documents folder when there was none, writes the file, and remembers the folder of the chosen path. Only the last part of the suggested name is used, so the renderer can't pick a folder with it, and the folder is remembered only after the file was written. The folder is kept in the `settings` table (`store/settings.ts`, a repo with `get(key, schema)` and `set(key, value)`: values are JSON, and one that is not what the schema accepts counts as none). A cancelled dialog is not an error and says nothing; a saved file shows "Saved <path>"; a write that fails is an error toast.

**Rationale:** the plan's O4 and O5. The native dialog can't be driven by Playwright, so the e2e test replaces `dialog.showSaveDialog` in the main process; the second save opening in the first one's folder is a unit test of `services/files.ts`.

## The validator (O6)

**Date & time:** 2026-11-01 00:10

`services/validator.ts` makes a dry run: a task connection opened for the run and closed after it (in a `finally`, whatever happened), `rolledBack` (`BEGIN` … `ROLLBACK`), then the statements one by one through the connection's `query`, which is `runSingle`, so a statement that carries a `; COMMIT;` is refused by the server (the e2e and DB tests check that the fingerprint is unchanged after it). The run stops at the first failure; the statements after it are `not-run`. Postgres's message (with passwords removed, as for connection errors) and SQLSTATE are kept with the failed statement. The session has a `validator` next to its `normalizer`, built from the same connection parameters, so `sql.validate` needs nothing but the open session.

Two differences from the plan's wording. The lock and statement timeouts (`3s`, `30s`) and the original `search_path` are set with `set_config(name, $1, true)` and a bound value, not `SET LOCAL … = <text>`: it does the same for the transaction, and the `search_path` text (which is a list of names, as Postgres wrote it) never goes into SQL text; `expr.normalize` does the same. And the check that the database is still what the statements were made for (`sql.validate` takes the fingerprint they were made on) is made on the task connection, inside the transaction, before the first statement and before the `search_path` is set (the fingerprint is defined with it empty): if it differs the answer is `stale` and nothing was run, so the window between check and run is as short as it can be. The renderer checks the fingerprint first too (the plan's step 1), for the handler to run before anything is asked of the server.

**Rationale:** the plan's O6 and its Validate flow. The DB test has the six cases the plan asks for: `SET NOT NULL` over nulls fails at its own statement with `23502` and the ones after it are not run; the fingerprint is the same after; the poller reports nothing during a run (a statement sleeps while it polls every 50 ms); a statement with `; COMMIT;` can't end the transaction; a changed fingerprint runs nothing; a name without a schema works because of the original `search_path`.

## Validate results and the question for remote servers (O7)

**Date & time:** 2026-11-01 00:10

`useValidate` (`sql/use-validate.ts`) does the renderer's part in the plan's order: ask `schema.fingerprint` and compare it with `loadedFingerprint` (a difference runs `onSchemaChanged` and stops: the SQL is made again from what that leaves), then, if the server is `remote`, ask first (`ConfirmValidateDialog`: "Validate on <host>?", saying that it takes locks), then `sql.validate`. A `stale` answer is handled like the first check. Only `remote` asks: a socket and the loopback addresses are this machine (`hostKind`, from `isLocalHost`). It asks every run, not once per session, since the locks are the same every time. A run that throws is an error toast and Validate works again.

The results (`sql/ValidateResults.tsx`) are a list beside the SQL, one row for each statement in the order they ran: passed, failed with Postgres's message and code, or not run, with a line over the list saying "All N statements passed" or "Statement K of N failed", and in both cases "Nothing was kept." They are tied to the exact text of the SQL they were run for: when the SQL changes they go, so a result is never shown against SQL it wasn't run on. The plan says "next to each statement"; a list beside the view was chosen over marks inside the CodeMirror view because the statement array and the text are two renderings of the same ops with no line mapping between them, and a mapping would be a second thing to keep in step with core.

**Rationale:** the plan's O7. The e2e tests use `127.0.0.2` as a host the app doesn't know as local, which on Linux is still this machine, so the question can be asked and answered against the test container.

## Small things made while building O4–O7

**Date & time:** 2026-11-01 00:10

- `lib/errors.ts` has `messageOf(error)`, which ten places had written out; the files of O1–O7 use it, the older ones are not changed.
- The helpers that the e2e specs share (`zoomOf`, `zoomUntil`, `spot`, `rowOf`, `showTable`, `startScratchServer`, `changes`, `toastWith`) moved from `e2e/editor.spec.ts` to `e2e/canvas.ts` so that `e2e/sql.spec.ts` can use them; they are the same code.
- `testSession()` in the renderer's `test-utils.ts` makes the open-database object for component tests.
- A scratch table made by the test's admin user must be given to the app's user (`ALTER TABLE … OWNER TO`) before Validate on it can pass: the dry run really runs the `ALTER`, and Postgres refuses it to anyone but the owner, which is the right answer.

## The .deb, its icon and desktop entry (P1)

**Date & time:** 2026-11-01 01:27

`apps/desktop/electron-builder.yml` builds one target, `deb`, with `pnpm --filter @pgsketch/desktop package` (a build with its type check, then `electron-builder --linux deb`), into `apps/desktop/dist/pgsketch_<version>_amd64.deb` (`dist/` is ignored). The package installs the program in `/opt/pgsketch`, a `pgsketch.desktop` entry (category Development and Database, with keywords for the menu's search) and the icon in every size from 16 to 512 pixels under `/usr/share/icons/hicolor/`. `desktopName` in `package.json` with `syncDesktopName` makes the window's app id match the entry, so a running window is shown under its icon.

**The icon is `apps/desktop/build/icon.png`**, the folder electron-builder reads and AGENTS.md says holds the icons. It used to be `resources/icon.png`, used only for the window in development; the window now imports the same file, so there is one icon and not two to keep alike. It must be a square PNG of at least 512 × 512 pixels (electron-builder's minimum on Linux). The one in the repository is still the scaffold's placeholder.

**The sizes in `build/icons/` are made from it** by `apps/desktop/scripts/make-icons.sh` (ffmpeg; run it again after changing the icon) and are committed. electron-builder installs a lone icon in the folder named for its own size, and the desktop themes stop looking at 512: the first build, from a 1024 × 1024 icon, put it in `hicolor/1024x1024/`, which nothing reads, so the menu showed no icon. A folder of `<size>x<size>.png` files (`linux.icon: build/icons`) gives one folder for each size.

**Only what the main process needs at run time is in `dependencies`** (`@electron-toolkit/utils`, `pg`, `pg-connection-string`, `zod`); everything the renderer, the preload and core need is bundled into `out/` by Vite, so those packages (and `@pgsketch/core`, a workspace link to TypeScript source) moved to `devDependencies`. Otherwise electron-builder would copy all of them into the package, `shadcn` and its CLI included. The package metadata electron-builder asks for is in `package.json` (`description`, `homepage`, `author`, which is also the .deb's maintainer); the author line is the git identity of this repository and can be changed there. There is no `license` yet, so the package says `License: unknown`.

**Dependencies of the .deb.** electron-builder's own list lacks the sound library the Electron binary links against, so a clean system (a container, a server with a forwarded display) installed the package and then failed to start. `libasound2t64 | libasound2` is added, in that order: on Ubuntu 24.04 `libasound2` is a virtual name, and apt took `liboss4-salsa-asound2`, a stub that has not got the functions, for it. A Debian system has no `libasound2t64` and takes `libasound2`. The windows-only build script of `electron-winstaller` is switched off in `pnpm-workspace.yaml`, like the other scripts that are not run.

**Rationale:** the plan's P1 and its test. `apps/desktop/scripts/check-deb.sh` is that test: for `ubuntu:24.04` and `debian:12` it installs the `.deb` on a clean image, checks the program, desktop entry and icon, then starts the program as an ordinary user under Xvfb until its log says "pgsketch started". Docker's default seccomp profile stops Chromium making its sandbox, so the container runs with seccomp off; that is the container's, not the package's.

## The packaging job and the packaged smoke test (P2)

**Date & time:** 2026-11-01 01:27

`e2e/packaged.spec.ts` launches a packaged build (Playwright's Electron launcher, with `executablePath` now an argument of `launchApp`) from `PGSKETCH_EXECUTABLE`, checks that `app.isPackaged` is true and the Connect screen is shown, then closes it and expects exit code 0. Without the variable the test skips, so the ordinary e2e run is not affected. The `package` job in `.github/workflows/ci.yml` builds the `.deb`, **installs it with apt** and runs the test against `/opt/pgsketch/pgsketch`, so the package itself, and not just the unpacked folder, is what is checked; it then uploads the `.deb` as an artifact. Locally: `PGSKETCH_EXECUTABLE=$PWD/dist/linux-unpacked/pgsketch pnpm exec playwright test e2e/packaged.spec.ts` after packaging.

**Rationale:** the plan's P2. The job has not been run on GitHub from here; the same steps were run locally against the unpacked build, and the install against clean images by P1's script.

## The README and its screenshots (P3)

**Date & time:** 2026-11-01 05:40

`README.md` has the install steps, a tour of the connect, edit and generate loop, what 0.1.0 leaves out, where the files are, the architecture in a few lines (with links to the build plan and this file for the detail) and the commands to develop. Every statement about the app was checked against the code or the UI; the install steps are the ones that were run on a real desktop and in the Docker check. The package is said to be tested on Ubuntu 24.04 and Debian 12, the two it was installed on, and not on other releases. It says nothing about a licence, as there is none yet.

**The screenshots are taken by a test, not by hand.** `apps/desktop/e2e/screenshots.spec.ts` starts the app on the fixture every core test uses (three tables over two schemas), makes two edits and validates them, and writes `connect.png`, `canvas.png` and `sql.png` into `docs/screenshots/` at 1280 × 800. It skips unless `PGSKETCH_SCREENSHOTS` is set, so the normal e2e run does not touch the pictures, and they can be made again when the screens change.

**Rationale:** the plan's P3. A picture taken by hand goes out of date with the first change to a screen and nobody remembers how it was made; a test that makes them also fails when the flow it shows stops working.

## The 0.1.0 release (P4)

**Date & time:** 2026-11-01 06:10

Release `v0.1.0` is at https://github.com/PratikDev/pgsketch/releases/tag/v0.1.0, tagged on `001cdca` (the commit that added the README), with `pgsketch_0.1.0_amd64.deb` attached.

**The attached `.deb` is the one the CI `package` job built for that commit**, taken from the run's artifact, and not one built on a developer machine. That job had installed it with apt and run the packaged smoke test on the same commit, so the file that was tested is the file that is published. The tag was made only after every job of that run (lint, types, unit, the database tests on Postgres 14 to 18, the e2e tests and the packaging job) had passed. The file downloaded from the release page is byte for byte the CI artifact.

**The notes are short on purpose:** what it is, the install command, the systems it was tested on, and a link to the README for the rest. The release has no licence to state, as the repository has none yet.

**Rationale:** the plan's P4. Releasing the tested file, not a rebuild of it, is what makes "tested" mean something for the download.

## Root scripts for running the app and a dev database

**Date & time:** 2026-11-01 07:00

The root `package.json` has `dev` (the desktop app with hot reload), `dev:tmp` (the same with `PGSKETCH_DATA_DIR` set to a new `mktemp -d` folder, so each run starts with no saved connections or drafts and has its own single-instance lock, which lets it run beside an installed copy), and `db:up`, `db:load`, `db:setup` (both in order) and `db:down`.

**The database steps are one script,** `apps/desktop/scripts/dev-db.sh up|load|down`, next to the other scripts, and the `package.json` entries only call it: waiting for the server and recreating a database are too long for a one-line script. `up` starts `postgres:$PG_VERSION` (16 by default) detached as `pgsketch-dev-pg` on `$PG_PORT` (5432 by default, so the Connect form's own default works) with user `postgres` and password `test`, and returns once the server takes connections. The image starts a temporary server to set itself up and then the real one, and `pg_isready` answers on the first, so `up` waits for the second "ready to accept connections" in the log. `load` drops and creates a database called `pgsketch` and loads `packages/core/test/fixtures/basic.sql`, the same fixture the core tests and the README screenshots use, into it; it can be run again at any time, and it leaves the `postgres` database alone. `down` removes the container, and the data with it (it was started with `--rm`, with no volume).

**Rationale:** one command each to get the app, a server and sample data, and the same sample data as everywhere else in the repository. The password `test` is for a container that exists only on the developer's machine.

## Tooltips: shadcn `Tooltip` for the fixed labels, `title` still on the canvas rows

**Date & time:** 2026-11-02 09:30

The tooltips on the table toolbar, the PK, NN and UQ badges, the show-password button and Generate SQL are now shadcn's `Tooltip` (`components/ui/tooltip.tsx`, added with the CLI) and not the browser's `title`. The `title` attributes that say what changed on a row, a foreign key, a default, a comment, an index or a constraint (`ColumnRow`, `TableNode`, `NodeFooter`, `StubNode`, `DefaultPopover`, `CommentPopover`, `ExpressionInput`) are left as they were.

**One wrapper, `components/Hint.tsx`,** is `<Hint label="…"><element/></Hint>`: a provider, a tooltip and a trigger around the element. Radix's tooltip throws without a provider, and one provider at the root would have meant every component test had to render inside it; each `Hint` carries its own, which costs only that the exit animation of one tooltip and the entrance of the next overlap while the pointer moves between buttons. It always renders the same tree and leaves out only the content when there is no label, so Generate SQL's tooltip (which comes and goes with its reason) never remounts the button.

**A disabled element gets no pointer events**, so a tooltip on one never shows. Generate SQL already had its reason on the `span` around it, and the tooltip stays there; the badges are now inside a `span` of their own for the same reason, because the locked NN badge is the one whose reason matters ("NOT NULL: required by the primary key"), and the badge itself got `disabled:pointer-events-none`.

**The rows were left out on purpose.** Every row of every table would get a provider, a tooltip and a trigger, which on a large schema is thousands of them, and nothing has measured what that costs the canvas. They can move over once that has been tried on a big schema. Their `title`s are also dynamic, multi-line text, which is where a styled tooltip would help most, so it is worth trying.

**Tests:** the tests that read a title now hover and read the tooltip; `e2e/canvas.ts` has `tooltip(window)`, which skips one that is closing, as there are two on the page for a moment when the pointer goes from one button to the next. A new e2e test hovers a toolbar button on the real canvas, which is zoomed and where the toolbar is a React Flow `NodeToolbar`, to see that the tooltip shows outside both and does not take the toolbar away.

**Rationale:** AGENTS.md asks for shadcn/ui wherever it fits. A native tooltip can't use the app's colors, shows after a long delay and not on keyboard focus.

## Large-schema measurements, and what they say about the tooltips

**Date & time:** 2026-11-02 11:10

A generated schema (`public.t_1` … `t_N`: twelve columns each, an identity key, a unique column, a foreign key to an earlier table, an index) was opened in the built app in a 1280 × 800 window, once with the tooltips and once with `Hint` made a pass-through, to see what they cost. Numbers are from one run each on one machine, so they show size and not precision.

|                                       | 100 tables (1 200 rows)                 | 300 tables (3 600 rows)                                     |
| ------------------------------------- | --------------------------------------- | ----------------------------------------------------------- |
| Connect until the layout is ready     | 6 to 11 s                               | 14 to 17 s                                                  |
| Pan zoomed out (compact nodes)        | 60 fps                                  | 60 fps                                                      |
| DOM nodes zoomed out / zoomed in      | 5 856 / 26 883                          | 17 456 / 80 455                                             |
| Tooltip triggers zoomed in            | 3 606                                   | 10 801                                                      |
| Zoom into one table from far out      | 7.5 s without, 9.2 s with               | 16.8 s without, 19.9 s with                                 |
| Pan zoomed in, 15 moves               | 162 s of long tasks without, 202 s with | did not finish in 15 minutes without; 430 s with (60 moves) |
| Hover a table until its toolbar shows | 11.7 s without, 9.4 s with              | not measured                                                |

**The tooltips are not the problem.** They add about 20 to 25 % to a zoom-in and a pan that are already unusable without them. A tooltip that opens takes about 0.2 s. The first group (toolbar, badges, password button, Generate SQL) stays as it is.

**The problem is the canvas when zoomed in on many tables.** Zoomed out it is smooth, at both sizes. Zoomed in (70 % and more, where tables show their rows) it spends about 7 s of JavaScript and some seconds of style recalculation for each pointer move at only 1 200 rows. A CPU profile of a pan shows React rendering (`beginWork`, `updateFunctionComponent`, `jsxProd`) and a lot of garbage collection, and no layout; the cause was not found. Nothing subscribes to the viewport but the one `compact` boolean in `Canvas.tsx`, and React Flow does not draw only what is visible (`onlyRenderVisibleElements` is off), so every table is mounted whatever is on screen.

**The fit stops at 10 %.** With 300 tables `fitView` reaches the canvas' `minZoom` of 0.1 and most tables are off screen, so a large schema can't be seen as a whole.

**The rows' `title` tooltips stay as they are,** and cost nothing at all next to this. Moving them to `Tooltip` waits for the canvas to be fast zoomed in: 11 000 more triggers would not help.

**Not done here:** finding and fixing what re-renders on a pan. That is a task of its own.

## README rewritten, with the film and recorded animations

**Date & time:** 2026-11-02 19:27

The README is now a guide to the whole project: why it exists, a tour with a picture or an animation for each feature, the real generated SQL, the safety model, what is and is not edited, install, how it works, how it is tested, and the roadmap. It links the build plan and this file for the reasoning and does not copy them.

- **The film lives in `docs/media/pgsketch-friday.mp4`**, and `docs/media/hero.gif` is its first 22 seconds. The README embeds the GIF and links the MP4: GitHub plays a repository MP4 on its own page, but a relative `<video>` in a README is not reliable. The film's source project (HyperFrames, with the recordings) is not in this repository.
- **The four feature animations are recorded by `e2e/recordings.spec.ts`**, gated by `PGSKETCH_RECORDINGS=1` like the screenshots, so they can be made again when the interface changes. `e2e/recorder.ts` records with Chromium's screencast, draws the pencil into the page, and encodes one GIF with `ffmpeg`. They show the real app on `basic.sql`: a rename and a type change, a foreign key dragged between two rows, a removed column restored, and SQL run from outside being adopted.
- **`emptyPoint` moved from `editor.spec.ts` to `e2e/canvas.ts`**, so the editor tests and the recordings share one.
- **A row is found by its place in the recordings, not by its name**, because a rename changes the name the other lookups use. Typing waits until an input has the focus: the first key of a new input is lost otherwise.
- **The README says the canvas is slow zoomed in on very large schemas**, from the measurements above, and not that a big schema stays usable.
- **No licence section**: the repository has no `LICENSE` yet, and choosing one is not a README decision.

**Rationale:** the old README said how to use the app and said nothing of what it is for or how it keeps your database safe, which is the whole point of the project.

## The film and all music are removed, and the project is MIT

**Date & time:** 2026-11-02 21:09

- **`docs/media/pgsketch-friday.mp4` is deleted.** It carried a music track from a catalog whose terms are not known to this project, and the repository is meant to be fully open source and free to use: nothing in it may depend on a licence the project does not hold. No other audio file is in the repository. The animations are GIFs and so cannot carry sound, and `hero.gif` is silent. The README no longer links a film; it says `hero.gif` is cut from one that is not in the repository.
- **The file is still in git history**, in the commit that added it (`cf66cd1`), which is on `origin/main`. Deleting it from the tree does not take it out of history. Removing it from history needs a rewrite and a force-push, which was not done.
- **The licence is MIT.** `LICENSE` (Copyright (c) 2026 Pratik Dev), `"license": "MIT"` in the root, desktop and core `package.json`, and a README section. It is permissive, accepted by SignPath's free signing, and compatible with the dependencies: the main ones are MIT or ISC, Geist is OFL-1.1 (allowed to bundle, its text should ship with the app) and elkjs is `EPL-2.0 OR GPL-3.0-or-later`.
- **The Windows plan is updated** to match: the licence row in its decisions table, the licence texts packaged with both installers (W6) and checked by the smoke tests (W8), the SignPath requirement met (W7), and the documentation item (W12).

**Rationale:** a licence that says "free for any purpose" cannot cover a file whose own terms say otherwise, and a README film was never essential to the project.

## Windows support: platform as an argument, one fact for the renderer, installers per user

**Date & time:** 2026-11-02 21:39

Built from `docs/pgsketch — Windows Support Plan.md` (phases W-A to W-D; the Windows CI jobs are in but have not run yet).

- **The platform is a parameter, read once in `main/index.ts`.** `resolveAppPaths`, `defaultLogPath` and `createSecrets` take `platform` last and default to `process.platform`, as they already take `env`, `home` and `isReady`. Tests pass `linux`, `win32` and `darwin`, so every layout is tested on any machine. Paths use `node:path`'s `win32` and `posix` explicitly (`main/platform-paths.ts`), so a Windows path is built the same way on Linux CI.
- **Windows keeps its data in `%LOCALAPPDATA%\pgsketch`** and the log in `logs\main.log` there. `%APPDATA%` roams between machines, which would carry an encrypted password to one that cannot decrypt it. Linux paths are unchanged.
- **The keyring check is Linux-only.** `getSelectedStorageBackend()` is a Linux-only call in Electron, so it is never made elsewhere; on Windows and macOS `isEncryptionAvailable()` decides (DPAPI, Keychain). The weak-keyring refusal stays on Linux.
- **The renderer learns about sockets from `connection.defaults`.** `socketPath` is `string | null`; Windows answers `null`, and the Connect screen leaves out the "Local socket" tab, and shows a saved socket connection disabled with the reason. Until the answer arrives there is no socket tab, so the tab appears a moment late on Linux. No new channel and no platform name in the renderer.
- **`APP_ID` (`io.github.pratikdev.pgsketch`) replaces the template's `com.electron`** as the Windows app user model id, and a test keeps it equal to the `appId` in `electron-builder.yml`.
- **The Windows installer is NSIS, per user, with the folder choosable,** and uninstalling keeps the saved connections and drafts, like `apt remove`. `LICENSE` and the Geist `OFL.txt` are copied next to the executable in both the Windows and the Linux packages (`extraFiles`), and `check-deb.sh` and the Windows smoke test check for them. The OFL text is read from the font package, not copied into the repository.
- **`.gitattributes` sets `eol=lf`** so a Windows checkout does not fail `prettier --check`, or break the shell scripts.
- **The dev scripts are TypeScript run by Node.** `dev:tmp` and the dev database (`up`, `load`, `down`) are `apps/desktop/scripts/dev-tmp.ts` and `dev-db.ts`, replacing `dev-db.sh` and the `mktemp` one-liner: no shell, so they run in bash, PowerShell and cmd. Node 24 strips the types itself; `scripts/package.json` marks that folder as ESM. The pure parts are unit-tested.
- **The e2e launcher** starts `electron.exe` on Windows and passes `--no-sandbox` only on Linux. The Docker-based tests stay on Linux.
- **Not done:** the README's Windows install text, signing, a release (W-F), and the manual pass on real Windows hardware (W-E).

**Rationale:** the Windows differences are few and each has one cause; putting each behind an argument or a single response field keeps them testable here and keeps platform names out of the renderer.

## The Windows program had Electron's icon: the icon is set for the Windows build

**Date & time:** 2026-11-06 20:27

Found on the first Windows installer: the Start menu and the taskbar showed the default Electron icon, not the elephant. The cause was in `electron-builder.yml`: only `linux.icon` was set, and electron-builder warns "application icon is not set" and uses Electron's icon when it is not told of one; it does not look for `build/icon.png` by itself.

- **`win.icon: build/icon.png`.** The 1024 px PNG is converted by electron-builder into the 16 to 256 px icons of the `.exe`. Checked here by building `win-unpacked` and reading the resources out of `pgsketch.exe`: seven icons, and the 256 px one is the elephant. No `.ico` is added to the repository, so there is still one source for the icons (`build/icon.png`).
- **A unit test keeps it set.** `builder-config.test.ts` fails if the `linux` or `win` section of `electron-builder.yml` has no `icon`, or names a file that is missing. It is a test of the file and not a check of the build log, because for Electron electron-builder takes Electron's own icon without a warning, so the build succeeds with the wrong icon and says nothing.
- **The window's `icon` option stays Linux-only.** On Windows the window and the taskbar use the icon of the executable.

**Rationale:** the CI smoke test proved the installer installs and starts, which is all it could see; the wrong icon was silent in the build and visible only to a person.

## The docs say Linux and Windows: README updated, the 0.1.0 build plan kept as written

**Date & time:** 2026-12-09 14:40

0.1.1 shipped a Windows installer on Nov 6, 2026 and the Windows CI jobs are green, but the README, the build plan and the Windows plan's status table still described a Linux-only app.

- **README:** the opening line says Linux and Windows. Install has a Linux part and a Windows part (the installer, the SmartScreen warning, per-user install, uninstalling, where the files are). Connect says the Unix socket is Linux only and names Windows' own password encryption. The command table lists `package:win`.
- **Windows Support Plan:** every phase is `done`. W-C and W-F rest on the green Windows CI jobs and the 0.1.1 release; W-E on the manual pass on real Windows, which was carried out and found the app working.
- **Build plan (0.1.0):** not rewritten. A dated note at the top says Windows came in 0.1.1 and points to the Windows plan. Its Decisions row "Platform" and the Non-goals line stay as they were.

**Rationale:** the build plan is the record of what 0.1.0 set out to do, so changing its decisions after the fact would misstate that history; a note keeps it accurate and stops it from misleading. The README is what users read, so it has to match what ships.

## A download page: a static `site/` folder, published by Cloudflare Pages

**Date & time:** 2026-12-10 01:56

A landing page where people download the `.deb` or the `.exe`.

- **Plain HTML, CSS and one script in a top-level `site/` folder.** No framework, no build step and no `package.json`, so it is not a workspace package and stays out of `apps/`. It opens straight from the file as well as from a server.
- **Published by Cloudflare Pages' own Git integration**, not a workflow: the project points at this repository with the output directory `site`, no build command, and `site/*` as the build watch path. No secrets live in the repository.
- **Download links follow the latest release.** The release files carry the version in their names, so `main.js` asks the GitHub API for the latest release and points the buttons at its `.deb` and `.exe`; if that fails they lead to the releases page. The primary button is the visitor's OS, from `navigator.userAgentData` with the user-agent string as the fallback for Firefox and Safari.
- **The app's look.** The colours are the light tokens of the renderer's `main.css`, copied as CSS variables (the site cannot import it), with Geist from a CDN; the dot background matches React Flow's default `<Background />`. Icons come from Lucide and Simple Icons. The images are copies of the ones in `docs/`.

**Rationale:** one page with download buttons needs no tooling; reading the latest release keeps it correct after every release without editing it.

## A Linux install one-liner: `site/install.sh`, served by the download page

**Date & time:** 2026-12-10 03:40

`curl -fsSL https://pgsketch.pages.dev/install.sh | sh` installs or upgrades PGSketch on Debian-based x86_64 Linux.

- **It lives in `site/`**, so Cloudflare Pages serves it beside the page with no other hosting.
- **It reads the release from the GitHub API**, the latest one or the one in `PGSKETCH_VERSION`, so it needs no edit after a release. It takes the SHA-256 from the asset's `digest` field, as the releases publish no checksum file, and stops if the download does not match.
- **POSIX `sh`, no `jq`.** The JSON is read with `tr`, `grep` and `sed`, which every Debian system has. The whole script is one `main` called on the last line, so a download cut off mid-way runs nothing.
- **`apt-get install -y` on the downloaded file**, with `sudo` unless already root, so apt pulls in the dependencies and a second run upgrades in place. `apt-get` rather than `apt` because `apt` warns that its command line is not stable for scripts. The temporary folder is made readable so apt does not note an unsandboxed download.
- **The page shows it under the hero's download button, and the README's Linux section leads with it.** Windows keeps the `.exe`.

**Rationale:** one command is the shortest path for Linux users, and checking the published digest keeps it as safe as downloading the `.deb` by hand.

## A Windows install one-liner and a `/download` page

**Date & time:** 2026-12-10 04:14

`irm https://pgsketch.pages.dev/install.ps1 | iex` installs or upgrades PGSketch on Windows, and a new page at `/download` lists every way to get it. The homepage no longer shows the Linux command.

- **`site/install.ps1` mirrors `install.sh`.** It checks for 64-bit Windows, reads the latest release (or `$env:PGSKETCH_VERSION`) from the GitHub API, downloads the `_x64_setup.exe` to a temporary folder, compares its SHA-256 with the asset's `digest`, and runs it with `/S`, the NSIS installer's silent mode. The installer is per user, so there is no administrator prompt. The script runs in Windows PowerShell 5.1 and PowerShell 7: it turns on TLS 1.2, which 5.1 may not, and hides the progress bar, which slows 5.1's downloads. The work is in one function called at the end. Errors are printed instead of thrown, and it never calls `exit`, because under `iex` that would close the person's PowerShell window.
- **`site/download/index.html`**, served by Cloudflare Pages at `/download/`. It has a card for each platform's file (`main.js` points it at the latest release, as it does for the homepage buttons) and both terminal commands, each with a copy button. It uses relative paths, so it still works when opened from a file. The header's **Download** link goes there on both pages, so it no longer leads straight to a file.
- **The homepage keeps only its download buttons.** The commands live on the download page, so there is one place to keep them current.

**Rationale:** each platform gets the same one-command path, and one page answers "how do I get it" for everyone, so the homepage does not have to choose a command by OS.

## A portable Windows build

**Date & time:** 2026-12-10 07:30

`pnpm --filter @pgsketch/desktop package:win` now builds electron-builder's `portable` target beside the NSIS installer: `pgsketch_<version>_x64_portable.exe`, a single file that runs without installing.

- **Its own name.** The portable target sets its own `artifactName`, ending in `_x64_portable.exe`, so `site/install.ps1` and CI, which look for `*_x64_setup.exe`, never pick it up.
- **CI uploads it with the installer** in the `pgsketch-setup` artifact. Releases are published by hand, so it is attached to the release like the other files, and GitHub's asset `digest` gives its SHA-256 as it does for them.
- **CI does not run it.** The packaged E2E test keeps running the installed copy; the portable file is the same app unpacked to a temporary folder at launch.

**Rationale:** it is the first step towards a "try without installing" command; an NSIS installer cannot run without installing.

## A Linux AppImage

**Date & time:** 2026-12-10 07:30

`pnpm --filter @pgsketch/desktop package` now builds an AppImage beside the `.deb`: `pgsketch_<version>_x86_64.AppImage`, a single file that runs without installing.

- **Its name comes from the shared `artifactName`.** electron-builder names the AppImage's arch `x86_64` and the `.deb`'s `amd64`, so `site/install.sh` and CI, which look for `_amd64.deb`, never pick it up.
- **CI uploads it with the `.deb`** in the `pgsketch-deb` artifact. As with the portable `.exe`, it is attached to the release by hand, and the asset `digest` gives its SHA-256.
- **CI does not run it.** It passes `e2e/packaged.spec.ts` when run locally, but GitHub's Ubuntu runners have no FUSE, which an AppImage needs to mount itself.

**Rationale:** the Linux side of a "try without installing" command, next to the portable Windows build.

## `npx pgsketch@latest`

**Date & time:** 2026-12-10 08:00

`npx pgsketch@latest` runs PGSketch without installing it. The npm package is `packages/npx`, published as `pgsketch`.

- **It installs nothing itself.** It picks the release file for the system (`_x86_64.AppImage` on Linux x64, `_x64_portable.exe` on Windows x64), reads the latest release (or `PGSKETCH_VERSION`) from the GitHub API, downloads the file to a `.part`, checks its SHA-256 against the asset's `digest`, and only then moves it into place in `~/.cache/pgsketch-npx` (`$XDG_CACHE_HOME`) or `%LOCALAPPDATA%\pgsketch-npx`. It then starts it with the arguments it was given and exits with its exit code. The next run starts the cached file until a new release has a new file name, and a new download deletes the old ones, as each is over 100 MB.
- **Plain JavaScript with no runtime dependencies.** npm runs the `bin` straight from `node_modules`, where Node does not strip TypeScript types, so the files are `.js`, type-checked with `// @ts-check` and JSDoc, and tested with `node --test`. It needs Node.js 20 or later, for the built-in `fetch`.
- **Without FUSE, the AppImage unpacks itself.** Ubuntu 22.04 and later do not ship `libfuse2`, which the AppImage needs to mount itself. When `/dev/fuse` or `libfuse.so.2` is missing, the wrapper sets `APPIMAGE_EXTRACT_AND_RUN=1`, so the AppImage unpacks to a temporary folder on each start (about 1.5 seconds) instead of failing.
- **Its version follows the app's.** It is bumped with the other `package.json` files on each release, though any version runs the latest release.
- **The download page lists it last in its Terminal section, under "Or try it once without installing", and `main.js` now looks for `_setup.exe`.** Releases now carry two `.exe` files, and the Windows buttons must keep pointing at the installer.

**Rationale:** one command that works the same on Linux and Windows and leaves nothing installed, with the same SHA-256 check as the install scripts.

## Publishing `pgsketch` to npm from CI

**Date & time:** 2026-12-10 08:35 (staging added 08:55)

`.github/workflows/npm.yml` stages `packages/npx` on npm when a GitHub release is published, and a maintainer approves it.

- **Trusted publishing (OIDC), not a token.** npmjs.com is told to trust this repository's `npm.yml`, so the job signs in with a short-lived OIDC token (`id-token: write`) and nothing is stored as a secret. The job updates npm first, as trusted publishing needs npm 11.5.1 or later.
- **It stages; a person approves.** The trusted publisher has "allow `npm publish`" off, so it may only run `npm stage publish`. The staged version is not public until a maintainer approves it with 2FA, on npmjs.com or with `npm stage approve <stage-id>` (`npm stage list pgsketch` shows the id); `npm stage reject` drops it. A leaked CI token alone cannot ship a version. `--provenance` asks for a provenance statement, as `npm stage publish` defaults it to off.
- **It stops if the release tag is not `v` + the package's version**, so a release cut without bumping `packages/npx/package.json` cannot stage a wrong or reused number. It runs the package's tests first.
- **Uploading files to an existing release does not stage anything.** Only `release: published` triggers it.

**Rationale:** the npm package follows the app's version, so staging it with the release removes the manual build and publish and a stored credential, while the approval keeps a person's 2FA on every version that goes live.

## Wrapper-only npm versions

**Date & time:** 2026-12-11 08:05

`packages/npx` went to 0.1.2 on its own, with no app release, to put its new keywords and author on npmjs.com (published versions can't change). `npm.yml` gained a `workflow_dispatch` trigger for this: run by hand from `main`, it skips the release-tag check and stages the package as usual, still needing a maintainer's 2FA approval.

**Rationale:** the app version only moves for app changes, and the manual run keeps trusted publishing, provenance and the approval step, where a local `npm publish` would need a token and lose provenance. The wrapper downloads the latest GitHub release whatever its own version, so its number no longer has to match the app's. When the next app release's tag equals a wrapper version already on npm, its stage step fails harmlessly; bump the wrapper past it or skip that publish.

## A sample database for people who installed PGSketch

**Date & time:** 2026-12-15 09:15

The README and the download page have a "Try with a sample database" block: one `docker run` line and the connection values.

- **It loads `packages/core/test/fixtures/basic.sql` from GitHub**, the schema in the README's pictures, so there is no second copy to keep in step. The file's path on `main` is now public, which a comment in it says.
- **`postgres:16-alpine`, not `postgres:16`,** because it has a `wget` that can fetch the file inside the container. The line then needs nothing but Docker and is the same in bash, PowerShell and cmd.
- **Port 5433, on 127.0.0.1 only.** 5432 is often taken by the Postgres a developer already runs, and the password is public.
- **In the foreground with `--rm`,** so a failed download is visible and Ctrl+C removes everything.

**Rationale:** people who install PGSketch should not have to try it on a work database first.

## Drawing only what changed on the canvas

**Date & time:** 2026-12-15 21:08

Three changes to how the canvas gives its tables to React Flow (`use-stable-nodes.ts`, `node-geometry.ts`).

- **A table that did not change keeps its node object, and every node carries its size and line ends.** React Flow hides and measures a node again when it gets a new object without a size, which happened to every table on each step of a drag. The sizes and ends are worked out from the fixed row heights, so a table that has never been drawn has them too. The constants in `autoLayout.ts` must keep matching the CSS.
- **Only the tables on the screen are drawn** (`onlyRenderVisibleElements`), and the one being edited, so moving the canvas does not lose what is being typed. It is marked as `dragging`, the one thing React Flow always draws. An opened footer closes when its table leaves the screen.
- **Tables are compact until the first fit.** The zoom is 1 before it, so a large schema was drawn in full and then at once again as compact.

**Rationale:** with 50 tables, one step of a drag took about 1.3 seconds, and opening 200 took about 13. Both are now well under a second.

## Looking up what belongs to a table once per model

**Date & time:** 2026-12-16 21:34

`modelIndex` (`canvas/model-index.ts`) goes through a model once and keeps the columns, constraints, indexes and dependent objects of each table, and the columns each foreign key column points at. `tableViews`, `footerOf` and `foreignKeyStubs` read from it.

- **It is remembered per model in a `WeakMap`,** as `derived` already does, so nothing has to pass it around. This relies on an edit making a new model; one changed in place would keep its old index. The first validation error of each object is remembered the same way, per list of errors.
- **`groupBy` is in core,** because the diff and the validation need the same grouping.

**Rationale:** every table searched all columns, constraints and indexes, and every column all foreign keys. With 2,000 tables and 24,000 columns, opening the schema took about 36 seconds and each edit about 38; they now take about 14 and 12. The rest is mostly the diff and the validation.

## Checking foreign keys against the keys of one table

**Date & time:** 2026-12-16 22:26

The diff and the validation went through every constraint and index of the schema for each foreign key. Both now group the keys by table once per run.

- **The diff lists only the keys that were dropped or changed** (`lostKeys` in `diff/fk-keys.ts`), which is none for most edits, and looks for each foreign key's table in it.
- **The validation lists the keys a foreign key can point at** (`keysByTable` in `model/validate.ts`).

**Rationale:** with 2,000 tables and 3,000 foreign keys the diff and the validation took about 7 seconds each on every edit, and now take about 0.1 each. Opening that schema went from about 14 seconds to 5, and an edit from about 12 to 0.8.

## Foreign key lines stay the same list during a drag

**Date & time:** 2026-12-16 23:32

React Flow goes through every edge again whenever it gets a new list of them, and the canvas made one on each step of a drag. `foreignKeyEdges` now makes both edges of each key once per edit, one for each side the line can leave from, and returns a function that picks one by where the tables are. It returns the same list until a line changes sides. `foreignKeyStubs` does the same: its lines never change in a drag, only the places of its nodes.

**Rationale:** the first idea was to keep the dragged table's place out of the layout store until it is dropped. Lines must still change sides during the drag, though, so that would need a second source of positions. This keeps one. With 2,000 tables a drag went from about 40 frames a second to 60.

## The poller starts from the fingerprint of the load

**Date & time:** 2026-12-17 00:32

The poller read the fingerprint as soon as a database was opened, on the connection the schema is loaded on, so the load waited for it. Its first reading is now made after the interval, like the others, and `schema.load` gives it the fingerprint it has just read (`Poller.seen`), which the next reading is compared with.

- **Every load does this, not only the first.** A change that a reload has already read isn't told again, which used to make the Editor load once more for nothing.
- **If no load has been seen by the first reading,** because it failed or takes longer than the interval, that reading is only remembered, as before.

**Rationale:** with 2,000 tables the reading took about 0.6 seconds, and opening the schema went from about 4.6 seconds to 4.0. A change between the load and the first reading is now seen by the poller too, as it has something to compare with.

## Reading columns, constraints and indexes with fewer lookups

**Date & time:** 2026-12-17 01:00

The three slowest queries of a load looked things up again for every row, or worked out things that were then thrown away. What they return is the same, except that a definition is no longer sent for an index that can be edited, which never kept it.

- **Columns:** comments and NOT NULL constraints (Postgres 18) are joined once, not looked up for each column.
- **Constraints:** why an index is read-only is only worked out for primary and unique keys. A foreign key has the index it points at, so it was worked out for each of those too, and ignored. The columns of `ON DELETE SET NULL (...)` are only looked for where the action can have them.
- **Indexes:** the definition is only made for a read-only index, and `NULLS NOT DISTINCT` is only looked for on a unique one.
- **The definition of a constraint is still made for each of them.** Which ones are read-only is decided in `toConstraint`, and repeating that rule in SQL would save about 0.03 seconds.

**Rationale:** with 2,000 tables and 24,000 columns, reading the schema went from about 1.6 seconds to 1.0, half of which is the fingerprint. The old and new results were compared on that schema and on one with 20 kinds of read-only object, on Postgres 14, 15, 16 and 18.

## A faster fingerprint with the same value

**Date & time:** 2026-12-17 01:32

The fingerprint query and the introspection share the SQL for why an index is read-only, and now also the one for the columns of `ON DELETE SET NULL (...)` (`setColumnsSql`). Both are cheaper.

- **Operator classes that aren't the default are listed once** and compared with those of each index, not looked up for each. The order of the columns is checked without going through them one by one.
- **The set columns are only read where the action can have them,** as the introspection already did.
- **The value must not change.** Saved edits are kept with it and are thrown away when it differs, so a new version of the app that gave another value would lose them. This is why the definition of every index and constraint is still made for it, which is much of what is left. The value was compared with that of v0.1.1 on Postgres 14 to 18.

**Rationale:** with 2,000 tables the fingerprint went from about 0.52 seconds to 0.38, and the whole reading of the schema from 1.03 to 0.82. The poller runs the same query every few seconds. The other idea was to send the tables first and the fingerprint after them, but then restoring and saving edits, Generate SQL and the poller would each have to handle a schema without one.

## The edited schema is the loaded one until the first edit

**Date & time:** 2026-12-17 02:04

`load` and `adopt` copied the schema they were given, to have one to edit. They now keep the same model as `baseline` and `desired`, and `unionOf` gives it back as it is when the two are one.

- **Nothing may change a model in place.** Every edit goes through `edit`, which makes its own copy first. This was already needed for what is remembered per model. It was checked by freezing every model in the store and running the component and e2e tests.

**Rationale:** the copy was never used by itself. With 2,000 tables, opening the schema went from about 3.27 seconds to 3.10.

## The list of schemas only merges the schemas

**Date & time:** 2026-12-17 02:30

`useSchemas` merged the whole loaded schema with the edited one and then took the schemas from it. It now selects and merges only those two lists.

**Rationale:** the schema picker of every table drawn in full uses it, so each of them merged all 24,000 columns again on every edit. With 2,000 tables a rename is shown about 0.04 seconds sooner for each table on the screen.

## A quicker arrangement for large schemas

**Date & time:** 2026-12-17 03:13

With more than 500 tables (`LARGE_LAYOUT`) ELK is asked for less. Up to that number it is given exactly what it was, and takes under a second.

- **It no longer finds a way for each line** (`POLYLINE`, not the default `ORTHOGONAL`). The canvas draws its own lines and only takes the places of the tables, so that was thrown away. It was most of the time on a realistic schema.
- **The columns are kept from moving apart.** `POLYLINE` spaces them by how steep the lines are, times `edgeEdgeBetweenLayers`; at its default of 10 one schema became five times as wide. With 1 the columns are closer together than before where many lines run between them.
- **It tries 2 times, not 7, to have fewer lines cross.** On smaller schemas that sometimes gave up to a fifth more crossings and saved nothing worth having, which is why they keep the 7.
- **The ports are grouped by table once** in `toElkGraph`, which runs on the page's own thread and held it for 0.2 seconds.

**Rationale:** the arrangement of 2,000 tables took about 8 seconds in the background and now takes 3.5 to 4.5, with about as many crossings and no overlaps. The settings were first picked on the made-up test schema, where the number of tries was most of the time; schemas shaped like real ones showed it was the lines.

## The first view starts where the tables are, when they can't all be shown

**Date & time:** 2026-12-17 11:23

When the tables don't all fit in the window even zoomed fully out (`MIN_ZOOM`, 0.1), the view no longer centres on all of them. It shows a window's worth from the top-left table of the largest group of tables joined by foreign keys (`fitArea` in `canvas/fit.ts`). This is used for the first view and after Auto-arrange. Otherwise all the tables are fitted, as before.

**Rationale:** real schemas have short chains of keys, so the layout gives them a few columns of hundreds of tables each. One of 2,000 tables was 79,000 wide and 443,000 tall, with its lone tables in a row along the top and the rest in a tower on the right. Centred on that, the window showed none of them, and the canvas looked empty. The largest group is where most of the schema is, and the top left is where its layout starts.

## Tables that an edit left as they were are found without turning them into text

**Date & time:** 2026-12-17 20:19

After an edit the canvas works out which tables changed by comparing each table's new view with its old one. It used to turn both into JSON text and compare the text. Now `sameData` in `canvas/use-stable-nodes.ts` walks both views and stops at the first value that differs, so it makes no text. It finds exactly the same tables as before.

**Rationale:** on 2,000 tables the comparison took 29 to 65 ms per edit and now takes 25 to 37 ms, and a rename in the app takes about 35 to 60 ms less. A walk that skips the lists of keys was tried and was slower. Most of what is left is that each edit copies the whole schema, so every table's view is made and compared again; making an edit copy only what it changes is left for a later step.

## An edit copies only what it changes, and a table's view is made again only when it changed

**Date & time:** 2026-12-17 21:17

`edit` in the schema store makes the new `desired` with immer's `produce` instead of `structuredClone`. The 26 edit actions are unchanged: they still change a draft of the whole model, and immer copies only the objects they touch. Every other table, column and constraint is the same object as before. immer also freezes what it makes, so a model the store has handed out can't be changed by mistake.

`tableViews` keeps the last view of each table with what it was made from (`inputsOf`): its own objects, the columns, tables and schemas its foreign keys point at, the names the database would give its indexes and constraints, and the status and first error of each. When all of them are the same as before, the last view is used again, and the canvas sees it is unchanged without comparing. A test makes 400 edits of every kind and checks each view against one made anew.

**Rationale:** with 2,000 tables, copying the whole model and making every view again was about a third of each edit. A rename in the app went from about 700 to 610 ms on the made-up schema and from 425 to 340 ms on the realistic one. immer is the usual way to do this (it is what zustand's own middleware uses); writing our own copy-on-write or rewriting the 26 actions by hand was more code to get wrong. What `inputsOf` lists must cover all that `tableViews` and `footerOf` read: a view made from something not listed would not be redrawn when it changes.

## The fit view button shows where the tables start, as the first view does

**Date & time:** 2026-12-17 23:03

React Flow's fit view button is hidden (`showFitView={false}`) and one of ours is in its place, with the same name, class and icon. It fits the view with `fitArea`, as the first view and Auto-arrange do; all three use one hook, `useFitTables` in `Canvas.tsx`.

**Rationale:** React Flow's button always centres on all the tables. When they don't fit in the window even zoomed fully out, as with 2,000 tables, that showed an empty canvas. Its button can't be given another way to fit, only options for the same one, so it is replaced. It keeps React Flow's look, and the name the tests find it by.

## Undo and redo keep the models the edits replaced

**Date & time:** 2026-12-20 02:04

The core slice of the schema store keeps `past` and `future`, two stacks of earlier `desired` models. `edit` puts the model it replaces on `past` (at most `HISTORY_LIMIT`, 100) and empties `future`; an edit that changed nothing is not recorded. `undo` and `redo` move one model between the stacks and make it `desired`, and count as a `version`, so the SQL panel makes its SQL again. `load`, `adopt` and `restore` empty both stacks. The history lives only in memory.

Every edit is its own step, with nothing merged or skipped: Enter on the last row and then typing a name is two steps, and Enter then Esc is two steps too, so a new column given up on by mistake comes back with Ctrl+Z. Moving a table is not an edit and is not undone.

An edit the app refuses is not recorded. A foreign key drawn on the canvas used to be added, checked, and removed again when it was invalid, which left two steps, and an undo brought the invalid key back. `connectColumns` now tries the key on a copy of `desired` (`putForeignKey`, shared with `addForeignKey`) and adds it only if the copy has no error on it.

`chrome/UndoRedo.tsx` puts two buttons in the top bar and listens for Ctrl+Z and Ctrl+Y on the window. The keys do nothing while an editor is open or the focus is in an input, so typing keeps the input's own undo; otherwise the key's default is prevented, so the window's Edit menu does not act on it as well.

**Rationale:** every `desired` is already an immutable model that shares what an edit did not touch, so keeping the earlier ones costs little memory, and putting one back is enough: the diff, the canvas, the SQL and the saved draft all follow `desired`. Inverse operations for each of the 26 edit actions would be much more code to get wrong. A loaded, adopted or restored schema replaces the baseline the history was made against, so an undo after it would no longer undo an edit (after the SQL is run and taken, undoing the new table would offer to drop it); the history starts again. Keeping it in SQLite would save each model whole, losing the sharing, and `restore` empties it on the next start anyway.

## A settings dialog, starting with the theme

**Date & time:** 2026-12-20 14:30

`settings/Settings.tsx` is a settings button and the dialog it opens: a shadcn `Dialog` at 80% of the window's width and height (`w-4/5 h-4/5`, which the fixed dialog takes from the window), with a vertical `Tabs` on the left, one tab per section. A section is one entry in its `SECTIONS` list. The button is in the top bar and in the top right corner of the Connect screen, so the theme can be changed before connecting.

The first section, Appearance, has the theme: Light, Dark or System (the default), in a shadcn `Select`. It is kept in `stores/settings.ts`, a zustand store with the `persist` middleware on localStorage. `settings/theme.ts` (`syncTheme`, called once in `main.tsx`) puts the `dark` class and `color-scheme` on `<html>` and follows the OS while the setting is System. React Flow's `colorMode` and sonner's `theme` take the setting as it is, since both understand `system`.

**Rationale:** the dark tokens were already in `main.css`, and nothing applied them. localStorage is in the app's data folder (`userData` is set to it, so `PGSKETCH_DATA_DIR` keeps tests apart), and it is read synchronously, so the first paint has the right theme; the SQLite store is reached over IPC, which would show the light theme for a moment on every start. A setting the main process needs (the Validate timeouts, the poll interval) will have to live in SQLite, but the theme only matters to the renderer.

## The SQL panel's highlight colours follow the theme

**Date & time:** 2026-12-20 15:10

`SqlView` puts its highlight style in a CodeMirror `Compartment`: `defaultHighlightStyle` when light, `oneDarkHighlightStyle` from `@codemirror/theme-one-dark` when dark, swapped in place when the theme changes. Only the highlight style is taken from One Dark; the editor's own theme still uses the app's `--card` and `--muted` colours. `hooks/use-is-dark.ts` tells whether the app is dark by watching the `dark` class on `<html>`.

**Rationale:** the default highlight colours are dark ink for a light page and hard to read on the dark card. One Dark's whole editor theme would bring its own background, which would not match the app's. Reading the class `syncTheme` already set keeps System resolved in one place, and works in jsdom, which has no `matchMedia`.

## Validate settings, kept by the main process

**Date & time:** 2026-12-20 16:20

The settings dialog has a Validate section: the lock timeout (default 3 s, 1–600), the statement timeout (default 30 s, 1–3600), and whether to ask before validating on a remote server (default on). The three are one value, `ValidateSettings`, under the key `validate` in the SQLite `settings` table, through `settings.getValidate` and `settings.putValidate` (`main/ipc/settings.ts`). The zod schema and the defaults are in `shared/ipc-contract.ts`, and the panel checks typed timeouts against the same schema, so the renderer and the main process accept exactly the same values. A saved value the schema no longer accepts reads as the defaults.

`createValidator` takes a function that gives the settings, and reads it at the start of each run, so a change applies to the next Validate without reconnecting. `useValidate` asks for the settings when the server is remote, and skips the question when `confirmRemote` is off. The panel saves on every change that is valid; a timeout field with an invalid value says what it takes and saves nothing. The switch is shadcn's `Switch`, added for this.

**Rationale:** the timeouts are used by the main process, which can't read the renderer's localStorage, so they live in the SQLite store that already keeps the last Save folder. Keeping `confirmRemote` with them makes Validate's settings one value with one schema. A timeout of 0 is refused because Postgres takes it as no timeout at all, which would let a dry run wait on a lock for as long as the busiest transaction holds it.

## All settings on one screen, under headings

**Date & time:** 2026-12-20 16:45

The settings dialog no longer has a tab per section. Every section is shown on one scrolling screen, each as a shadcn `FieldSet` with its icon and name as the `FieldLegend` and a `FieldSeparator` between sections. A section is still one entry in `SECTIONS` in `settings/Settings.tsx`: a heading, an icon and a panel. The dialog is half the window wide and 80% of its height; the settings scroll up and down inside it, never sideways. This replaces the vertical `Tabs` from "A settings dialog, starting with the theme".

**Rationale:** with a few settings in each section, a menu meant a click to see each one and a mostly empty screen. A fieldset named by its legend also gives each section a name for screen readers. If the sections grow long enough to need it, a menu that scrolls to each heading can come back.

## Catalog reads give up on a lock instead of waiting for ever

**Date & time:** 2026-12-21 00:03

Every connection now sets a 5 s `lock_timeout` when it opens (`LOCK_TIMEOUT` in `main/services/connection.ts`). The validator sets its own lock and statement timeouts at the start of its transaction, before its fingerprint check rather than after it. Its timeouts are set with `is_local`, so for the dry run they replace the connection's 5 s.

**Rationale:** the fingerprint reads the catalogs, and some of the functions it uses wait for a lock on the table they describe. While another session held `ACCESS EXCLUSIVE` on a table (an `ALTER` not yet committed), the fingerprint waited with no limit. The poller, the check before Validate and the check inside it all hung, and Validate stayed on "Validating…". Now each check fails with `55P03` and Validate shows "Couldn't validate the SQL: canceling statement due to lock timeout". A fixed 5 s, and not the Validate lock timeout setting, is used on the main connection because the poller and schema loading share that connection and have nothing to do with Validate.

## The zoom at which tables turn compact is a setting

**Date & time:** 2026-12-26 16:22

A Canvas section in Settings picks the zoom below which tables are drawn compact: never, 30%, 50%, 70% (the default, as before) or 100%. The choice is kept in the renderer's settings store next to the theme, and the canvas reads it, so a change applies at once at the current zoom. `isCompactZoom` takes the threshold instead of the fixed `COMPACT_ZOOM`, which is gone. "Never" is stored as 0, as no zoom is below it. The Theme and Compact tables fields share a `SelectField` component in `settings/`.

**Rationale:** whether a table is readable at a zoom depends on the screen and the eyes, and people with large schemas want the cheaper compact nodes sooner. A fixed list rather than a free number keeps it simple and needs no validation. 100% is the top, because clicking a compact node zooms to at most 100%, and any higher threshold would leave the table compact after that click.

## How often the database is checked for changes is a setting

**Date & time:** 2026-12-26 18:38

A Database section in Settings picks how often the poller reads the fingerprint: every 3 s (the default, as before), 10 s, 30 s, 1 min, or never (stored as 0). The main process keeps it in the SQLite settings store under `database`, beside the Validate settings, behind `settings.getDatabase` and `settings.putDatabase`. `startPoller` takes the interval as a function and reads it before each wait, and `Poller.reschedule()` starts the wait again; saving the setting calls it on the open session's poller, so a change applies at once, without reconnecting. With 0 nothing is scheduled until a reschedule finds another interval. The fixed `POLL_INTERVAL_MS` and `IpcDeps.pollMs` are gone; the test dependencies save "never" instead, so no handler test sees a reading. The renderer's read-and-save hook for the main process's settings is now one, `hooks/use-main-settings.ts`, used by Validate and Database.

**Rationale:** a check every 3 s is a query every 3 s against whatever server is open, which matters on a shared production server or a metered connection. Never is safe because the poller only decides when to look: Generate SQL and Validate compare fingerprints themselves before they run. A fixed list keeps validation to one zod literal.

## An "Update available" toast from the latest GitHub release

**Date & time:** 2026-12-26 23:30

At startup the renderer calls `app.newerRelease` once (`chrome/update-check.ts`, from `main.tsx`, so a remount never asks again). The main process (`services/update-check.ts`) fetches `releases/latest` and the repository from the GitHub API, each with a 10 s timeout, and compares its tag with `app.getVersion()` (`IpcDeps.appVersion`). When the release is newer, an info toast says "Update available" and offers **Download**, which opens the site's download page in the browser with the OS in the query (`?os=linux`, `?os=windows`, or `?os=unknown` on any other platform, never a guess), so the page can point at the right file. The site's address is the repository's `homepage`, read from the GitHub API alongside the release, and not written in the app. The toast stays until closed. Only plain `x.y.z` tags are compared, so a pre-release tag never prompts. Any failure, such as being offline or rate-limited, gives no toast.

**Rationale:** the cheapest way to tell people a release is out. It needs no change to packaging or to release assets, and it works for every build (deb, AppImage, installer, portable), unlike `electron-updater`. The check runs in the main process because the renderer's CSP allows no outside requests. A homepage that is missing or not https gives no toast, so only an https page can be opened. The site, not the release page, because it explains each download and keeps working if the asset names change; reading its address from the repository means a new domain needs no app release.

## The README opens with the site's canvas picture, not `hero.gif`

**Date & time:** 2026-12-26 22:45

`docs/media/hero.gif` is deleted, and the README's first picture is now `site/assets/canvas.png`, the canvas on a twelve-table store schema that the site's hero also shows. `docs/development.md` says that picture is taken by hand.

**Rationale:** 0.2.0 added undo, redo and a settings button to the top bar, and `hero.gif` was cut from a film whose source is not in the repository, so it could not be made again with the new screen. One hand-taken picture shared by the site and the README is one picture to retake when the screen changes.

## The download page scrolls to the download the update notice asked for

**Date & time:** 2026-12-27 12:30

`site/main.js` reads `?os=` on the download page. For `linux` or `windows` it adds `picked` to the card with that `data-os`, which gives it a ring in the app's focus colour (`--ring`, copied into `site/style.css`) that pulses outwards as a growing, fading `box-shadow`, or stays still for reduced motion, and scrolls it to the middle of the screen, smoothly unless the visitor asked for reduced motion. Any other value, `unknown` included, and no parameter at all leave the page as it was. Only those two values are looked up, so the query never reaches a selector.

**Rationale:** the update notice already knows the person's system, which is more reliable than the browser's user agent the page guesses from. A page opened without the parameter is someone browsing, and moving it would be unexpected.

## The site's `/changelog` page is generated from `CHANGELOG.md`

**Date & time:** 2026-12-27 14:10

`site/changelog/index.html` is written by `pnpm site:changelog`, which runs `packages/site` (`src/changelog.ts`, with `marked`). The script takes every `## x.y.z - YYYY-MM-DD` section of `CHANGELOG.md` and renders it as a section with an anchor (`#v0.2.0`), a readable date and the notes. It leaves out the introduction and `## Unreleased`, and any other `## ` heading is an error. The page is built on `site/download/index.html`: the head, header and footer are copied, and the title, description, canonical address, current nav link and `<main>` are swapped. Each swap must match exactly once, or the script fails. The output is committed and left out of Prettier; CI runs `pnpm site:changelog --check`, which fails when the committed page is not what the script would write.

Each release has a placeholder (`data-release="v0.2.0"`) holding a link to its GitHub release page. `site/main.js` fills it from one call to the GitHub releases API: a button per file, named by its ending (Windows installer, Windows portable, Debian/Ubuntu, AppImage, or the file name) and in that order. Without JavaScript, or when the API fails, the GitHub link stays. Both pages' headers link to the changelog, the download page's "Release notes" link goes to it instead of GitHub, and it is in `sitemap.xml`.

**Rationale:** a static page can be indexed and previewed, and needs no change to how the site is hosted, which has no build step. Committing the output with a CI check keeps it in step without a build. Building on the download page keeps one copy of the header and footer. The files can't come from the script, because the page is generated in the release commit before the GitHub release exists, and guessing file names from the version would be wrong for 0.1.0, which shipped only a `.deb`; asking GitHub in the browser always lists what was really uploaded. The tooling is a workspace package so the existing `pnpm -r` typecheck and test run it, and it stays out of the deployed `site/` folder.
