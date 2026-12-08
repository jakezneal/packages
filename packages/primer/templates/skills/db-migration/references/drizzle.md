# Drizzle

Read this when the project uses Drizzle ORM and `drizzle-kit`.

## Configuration

`drizzle.config.*` sets `dialect`, `schema` (the files to edit) and `out` (the migrations folder, `drizzle` by default). Read it before running anything, and use the project's package manager runner (`pnpm exec drizzle-kit`, `npx drizzle-kit` and so on) unless a script already wraps the command.

## Generate

```sh
drizzle-kit generate --name <what_changed>
```

This writes `<out>/<index>_<what_changed>.sql` plus a snapshot under `<out>/meta/`. It reads the schema and the previous snapshot only. It does not connect to the database or apply anything.

- Use `--config <file>` when the config is not the default.
- Use `--custom` to create an empty migration for hand-written SQL, such as a data backfill. Write the SQL there, never in an existing migration.

## Check and apply

- `drizzle-kit check` verifies the migrations folder is consistent. Run it after generating.
- `drizzle-kit migrate` applies pending migrations to the database in the config. Run it only after confirming the config's database URL is local (see the Rules), and only when the task needs it.
- `drizzle-kit push` syncs the schema straight to the database without a migration file. Do not use it unless the project's docs say to for local development.

## Cautions

- Never edit `<out>/meta/_journal.json` or the snapshot files. Drizzle uses them to work out the next migration, and a hand edit corrupts the history.
- When a column disappears and another appears, `generate` asks whether it was renamed or created. It needs a person at the keyboard. Stop and ask rather than guessing, because "created" drops the old column and its data.
- If two branches both generated a migration, do not merge the journals by hand. Regenerate one of them after merging the schema.
