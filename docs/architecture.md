# How PGSketch works

```mermaid
flowchart LR
  subgraph renderer["Renderer (React)"]
    canvas["Canvas and editors"] --> stores["Stores: baseline, desired"]
    stores --> core1["core: diff, risk, render"]
  end
  subgraph main["Main process (the only part with side effects)"]
    conn["Connections: main, normalizer, validate"]
    store["SQLite file and keyring"]
    core2["core: introspect, fingerprint, normalize"]
  end
  renderer <-->|"typed IPC, every input checked with zod"| main
  conn <--> pg[("Postgres")]
  store <--> disk[("Disk")]
```

A pnpm workspace with two packages.

- **`packages/core`** is plain TypeScript with no Electron, React or `pg` in it: the schema model, introspection, the fingerprint, the diff, risk assessment, ordering and SQL rendering. The renderer runs it on every edit to recompute the diff; the main process runs the same code to read the database.
- **`apps/desktop`** is the Electron app, built with electron-vite. `src/main` talks to Postgres and the disk (connections, the SQLite file, the keyring, the validator, the file dialog), `src/preload` exposes a typed API, and `src/renderer` is the React editor (canvas, editors, SQL panel, stores).

One edit goes like this: a store action changes `desired`; a selector runs `diff(baseline, desired)` and the risk assessment; the canvas redraws the touched nodes and the top bar updates its counts; a second of idle time later the draft is saved. Objects carry stable IDs (from Postgres OIDs), so a rename is a rename and not a drop and an add.

Defaults and checks are compared in Postgres's own normal form, because `'active'` comes back as `'active'::text` and comparing raw text would invent changes. PGSketch asks the connected database for the canonical form of what you typed, inside a rolled-back transaction on a connection of its own, with `search_path` handled so names resolve as they do in your session. A statement can never smuggle in a `COMMIT`: every statement goes through the extended protocol, which accepts exactly one per message.

The design and every decision behind it are in the [build plan](<pgsketch — Build Plan (0.1.0).md>). Decisions made while building it are in [`DECISIONS.md`](DECISIONS.md), including measurements of how the canvas behaves on a schema of 300 tables.

Built with Electron, React, TypeScript, Tailwind and shadcn/ui, Zustand, React Flow (`@xyflow/react`), `elkjs` for layout, CodeMirror for the SQL, `zod` for IPC, and `node:sqlite` for local data.
