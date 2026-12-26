# Using PGSketch

The [README](../README.md#a-tour) has the short tour. This page has the details behind each step.

## Connecting

Connect with host, port, user and password, with a connection string, or, on Linux, through the local Unix socket (which uses your OS user). Postgres for Windows has no Unix socket, so the Windows app does not offer that option.

The SSL mode follows libpq's meanings: `disable`, `prefer`, `require` and `verify-full`. It starts at `disable` for local hosts and `require` for remote ones, and a pasted connection string's `sslmode` only fills the selector, which is the one place the mode is decided.

Tick **Remember this connection** to save it. The password is encrypted with your system keyring (on Windows, the system's own per-user encryption) and kept by the main process alone: the interface asks to open a saved connection by its ID and never holds the password. Without a keyring the connection is saved without its password, and PGSketch says so.

## The canvas

Every schema that is not a system schema is drawn as a table node, with its foreign keys as lines between them (crow's feet for the many side, a loop for a table that points at itself). Pick which schemas to show with **Schemas**, and lay the tables out again with **Auto-arrange**; otherwise positions stay where you put them, per database, and come back next time.

Below 70% zoom (you can change it, or turn it off, in [Settings](#settings)), tables shrink to a name and a column count and panning stays smooth; click one to zoom to it. Zoomed in on a very large schema the canvas is slow: a pan across 100 tables cost several seconds a move on the machine it was measured on, so for hundreds of tables show a few schemas at a time. Making that fast is the next performance task.

## Editing

There is no side panel. You click what you want to change.

| To change                     | Do this                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A table or column name        | Click it, type, Enter or Tab. Esc cancels.                                                                                            |
| A type                        | Click it for a searchable picker of the built-in types and the enums that exist, with parameters (`varchar(80)`) and an array switch. |
| Primary key, NOT NULL, unique | Click the badge. NOT NULL is locked on while the column is a primary key, and on identity columns.                                    |
| A default                     | Click the chip: presets for the type, a constant, or an expression the database checks as you type.                                   |
| A comment                     | The row menu or the table toolbar.                                                                                                    |
| A new column                  | The toolbar above a table, or Enter on the last row.                                                                                  |
| An index or a check           | The table footer: columns in order and unique for an index, an expression for a check.                                                |
| A new table                   | Double-click the empty canvas. It starts with a `bigint` identity primary key. Its schema can be a new one.                           |
| A foreign key                 | Drag from one column to another, in any table, including the same one. Click the line for `ON DELETE`, `ON UPDATE` and removal.        |

Tab walks name → type → next row. Changes show on the diagram as you make them: **added** in green, **modified** in amber with the old value on hover, and **removed** in red with a strikethrough, still visible and restorable until you reload. The top bar counts the changes and the risky ones among them. Unsaved edits survive closing the app.

PGSketch refuses a foreign key between types that cannot be compared and tells you why.

Ctrl+Z undoes your last edit and Ctrl+Y redoes it, or use the undo and redo buttons in the top bar. Every edit can be undone, up to the last 100. Moving a table is not undone. While you are typing in a field, Ctrl+Z undoes the typing instead. Reloading the schema, or taking in changes the database now has, starts the history again.

## Removing

Deleting a column takes with it everything that depends on it: the constraints and indexes on its table that include it, and the foreign keys on other tables that point at it. They are all shown as removed, and all come back together when you restore the column. Deleting a table does the same, and its incoming foreign keys show as removed straight away. If something PGSketch cannot rewrite depends on what you are removing (a view, a policy, a foreign key it treats as read-only), the removal is refused and the reason is named.

## The generated SQL

It is up-only SQL inside `BEGIN; … COMMIT;`. Every object is schema-qualified and every name quoted. The same changes always produce byte-identical text, so a migration you generate twice diffs clean. Statements are ordered in fixed phases (schemas, foreign keys and constraints that come off, columns and tables that are dropped, renames, new tables, new columns, type and default changes, new constraints and indexes, foreign keys last, comments), and drops come before renames and creations so a name is free by the time something else takes it.

A `-- WARNING` line goes above each statement that is risky, in one of these ways:

| Level           | What it covers                                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Destructive     | Dropping a table or column, a type change that loses data, and read-only objects that go with a dropped table or column (listed by name)                                        |
| May fail        | NOT NULL on existing rows, a NOT NULL column with no default added to a table, new unique, check or foreign key constraints, primary key changes, type changes that need a cast |
| Breaks app code | Renaming a table or column                                                                                                                                                      |
| Locks or slow   | Type changes that rewrite a table, constraint checks that scan one, an index build (it blocks writes, and `CONCURRENTLY` cannot run in a transaction)                           |

A type change gets a `USING` only when Postgres has no assignment conversion between the two types, decided from the server's own `pg_cast` and its rules for the rest. Adding it always would make some changes silently truncate where Postgres would otherwise raise an error. Anything unknown is treated as "may fail", never as safe.

New constraints and indexes are named the way Postgres names them (`t_pkey`, `t_a_b_key`, `t_a_b_fkey`, `t_a_check`, `t_a_b_idx`, shortened to 63 bytes, with a number on a collision). Names of objects that already exist never change.

## Validate, Copy and Save

**Validate** runs the migration inside `BEGIN … ROLLBACK` on a connection of its own, one statement at a time, with a lock timeout and a statement timeout (3 s and 30 s unless you change them in [Settings](#settings)), and shows which statements passed and where it stopped. Nothing is kept. The connection uses your original `search_path`, so it predicts your own run. If the host is not your own machine, it asks first, because a dry run still takes locks; you can turn the question off in Settings. If another session holds a table locked so that even reads wait (an `ALTER` it hasn't committed), Validate gives up after the lock timeout and says so instead of waiting.

**Copy** puts the SQL on the clipboard. **Save** opens the save dialog in the folder you last saved to, with a name like `20261101_120000_pgsketch.sql`.

## Settings

The gear button, in the top bar or the corner of the Connect screen, opens Settings. Changes apply at once; there is nothing to save.

- **Appearance:** the theme, light, dark or the system's (the default). The canvas, the SQL panel and the notices follow it.
- **Canvas:** the zoom below which tables are drawn compact: 30%, 50%, 70% (the default), 100%, or never.
- **Database:** how often the database is checked for changes made outside PGSketch: every 3 s (the default), 10 s, 30 s, 1 min, or never. With never, the banner does not show, but Generate SQL and Validate still check before they run, so a stale view still cannot produce a migration.
- **Validate:** the lock timeout (1–600 s) and the statement timeout (1–3600 s) of the dry run, and whether to ask before validating on a server that is not your own machine. They apply from the next Validate.

## Updates

Each time PGSketch starts, it asks GitHub once whether a newer release is out. Nothing about you or your databases is sent; it is a plain request for the latest release. If there is a newer one, a notice says "Update available", and **Download** opens the download page for your system in the browser. Close the notice to dismiss it until the next start. Offline, or if GitHub doesn't answer, nothing is shown.

## When the database changes underneath you

PGSketch fingerprints the catalogs every three seconds (you can change it, or turn it off, in [Settings](#settings)). If a change is exactly what your edits describe (you ran the SQL), it adopts the new schema, keeps your layout, and shows "Changes applied". If it is something else, it blocks Generate SQL and Validate with a banner until you reload, which asks before it discards your edits. A restart after running the SQL while the app was closed is told the same way. Generate SQL and Validate check the fingerprint themselves first, so a stale view can never produce a migration.

## Read-only objects

Anything with an attribute PGSketch does not model is read-only: shown with a lock, kept, and never dropped and re-created, so it cannot lose a detail on the way. That covers partial and expression indexes, `DESC`/`INCLUDE`/opclass indexes, deferrable and `NOT VALID` constraints, exclusion constraints, generated columns, `serial` defaults and partitioned tables. It is dropped only as a visible, named consequence of deleting its own table or column.
