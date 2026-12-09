# Contributing

Thanks for helping. This is a small project, so the process is light.

## Setup

```bash
pnpm install
pnpm test
```

## Checks

Run these before opening a pull request. CI runs the same.

```bash
pnpm format      # Biome: format and fix imports
pnpm lint
pnpm typecheck
pnpm test
```

## Conventions

- TypeScript with strict settings. No `any`, no non-null `!`, no type assertions with `as`. Validate outside data with Zod at the boundary.
- Domain code returns a `Result` (see `src/result.ts`) instead of throwing. The CLI or server turns errors into messages.
- Small functions, guard clauses, no classes. Dependencies are passed in (see `syncPlayer`), which keeps tests free of mocks and network.
- Tests are given/when/then and cover real behavior. The database is a real in-memory SQLite, never a mock. Clocks are injected.
- No comments except a short module header or a `TODO:`. Put the reasoning in the commit message.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org).

## Database changes

The schema lives in `src/db/schema.ts`. After changing it, generate a migration and commit the SQL:

```bash
pnpm db:generate
```

Never edit a migration that has been merged. Add a new one.

## Layout

```
src/chesscom/   chess.com API client and response parsing
src/db/         schema, migrations runner, game store
src/sync/       the sync service
src/cli/        command line entry point
src/testing/    shared test fixtures
drizzle/        generated SQL migrations
```
