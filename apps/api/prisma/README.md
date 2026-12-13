# Prisma foundation

The schema intentionally contains no models. Do not create or apply a
business migration until its data structures have been approved.

Run these commands from the repository root:

```sh
pnpm --filter @marketplace/api prisma:generate
pnpm --filter @marketplace/api prisma:validate
```

Prisma generation and schema validation do not require a live database.
Database commands require a valid `DATABASE_URL` in `apps/api/.env` or the
process environment. Copy `apps/api/.env.example` to `apps/api/.env` and replace
its placeholder with a local PostgreSQL connection string; never commit `.env`.

Create and apply a development migration after schema approval:

```sh
pnpm --filter @marketplace/api prisma:migrate:dev --name add_approved_models
```

Apply existing migrations to a development database with
`prisma migrate dev`. Deploy already-created migrations to a deployment
database with:

```sh
pnpm --filter @marketplace/api prisma:migrate:deploy
```

Check database connectivity explicitly with:

```sh
pnpm --filter @marketplace/api db:check
```

The API server does not connect to PostgreSQL automatically.
