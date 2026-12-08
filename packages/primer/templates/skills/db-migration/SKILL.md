---
name: db-migration
description: Change a database schema safely by generating a migration with the project's own tool, then reviewing the SQL it wrote. Use when asked to add, change or remove a table, column, index or constraint, or to create or fix a database migration.
metadata:
    primer-rule-sets: migrations
---

# Database migration

A migration that has run somewhere cannot be taken back by editing it, and a bad one can lose data. Let the project's tool generate it, then read what it generated.

## Find the tool

Look at the `package.json` scripts, the `Makefile` targets, the dependencies and the migrations folder. Use the project's own script or target when there is one.

- Drizzle (`drizzle-orm`, `drizzle-kit` or a `drizzle.config.*`): read [references/drizzle.md](references/drizzle.md).
- Prisma (`prisma`, `@prisma/client` or a `schema.prisma`): read [references/prisma.md](references/prisma.md).
- Anything else: use the project's migration script or target. If there is none, use the tool's documented command to create a migration without applying it.

## Rules

- Never edit or delete an applied migration. Treat every committed migration as applied. Fix a mistake with a new migration.
- Stop and ask before dropping or renaming a table or column, or changing a type in a way that can lose data.
- Prefer expand and contract: add the new column as nullable or with a default, backfill it, and tighten it in a later migration once nothing depends on the old shape.
- Never apply migrations to a shared, staging or production database.
- Before running any command that connects to a database, find where the config gets its URL (`drizzle.config.*`, `prisma.config.*`, `.env` files) and confirm every URL it uses, including any shadow database URL, is local: localhost, a local file or a local container. Read the host only and never print credential values. If it is not local, or you cannot tell, stop and ask.
- Do not use a push or sync command in place of a migration unless the project's docs say to for local development.
- If the generator asks a question (for example whether a column was renamed or is new), stop and ask. A wrong answer drops data.

## Steps

1. Change the schema source, and nothing else.
2. Generate the migration with a descriptive name.
3. Read the generated SQL in full. Check that it contains only the intended changes and no unexpected `DROP`, that a `NOT NULL` column added to an existing table has a default, and that nothing locks a large table for long.
4. Apply it only if the task needs that, and only to a database you confirmed is local. Then run the tests.
5. Report the migration files and a plain summary of each statement.

## Do not

- Hand-edit the generator's snapshot or journal files.
- Squash, reorder or rename existing migrations.
- Put credentials in a migration, a schema or a config file.
