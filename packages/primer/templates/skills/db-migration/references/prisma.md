# Prisma

Read this when the project uses Prisma ORM with Prisma Migrate. The commands below are for Prisma 7 and earlier. Prisma 8 replaces `migrate dev` with separate contract, plan and migrate steps. For Prisma 8, create the migration with its plan step, run nothing from `prisma db ...` except against a confirmed local database, and stop and ask if the project's docs do not cover it.

## Configuration

The schema is `prisma/schema.prisma` unless `prisma.config.*` says otherwise, and migrations live in `prisma/migrations/`. Use the project's package manager runner (`pnpm exec prisma`, `npx prisma` and so on) unless a script already wraps the command.

## Create the migration without applying it

```sh
prisma migrate dev --create-only --name <what_changed>
```

This writes `prisma/migrations/<timestamp>_<what_changed>/migration.sql` and leaves it unapplied, so you can read it first. It still connects to the configured database to check for drift, and creates an empty SQLite file if there is none. On any other database it also creates and drops a temporary shadow database on the same server, or, if `datasource.shadowDatabaseUrl` is set, uses and resets that database instead. Confirm every database URL in `prisma.config.*`, including any shadow URL, is local first (see the Rules).

If it is not local, or there is no local database, generate the SQL with `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script` and save it as a new migration file. This works as given on SQLite. On any other database it fails unless `datasource.shadowDatabaseUrl` is set in `prisma.config.*`, and Prisma resets that shadow database on every run, so it must point at a local, disposable database. If there is none, stop and ask. Never add or change a database URL in the config to get past the error. Run `prisma migrate dev` afterwards to apply it, only to a confirmed local database and only when the task needs that.

## Review and generate

- Read `migration.sql` in full before anything applies it.
- `prisma migrate diff` prints the SQL between two states (for example `--from-migrations` and `--to-schema`) without applying anything. Use it to check what a schema change would do.
- `prisma generate` rebuilds the client after a schema change. It does not touch the database.

## Cautions

- When `migrate dev` reports drift or a modified migration, it offers to reset the database. Never accept that for a shared database, because a reset drops all data. Stop and ask.
- Never run `prisma migrate deploy` or `prisma migrate reset`. `deploy` is how production and CI apply migrations, and `reset` erases the database.
- Never edit `prisma/migrations/migration_lock.toml`, and never edit a migration that has been committed.
- To hand-write SQL, such as a backfill, create the migration with `--create-only` and edit that new, unapplied file only.
