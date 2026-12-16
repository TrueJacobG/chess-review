# AGENTS.md

Guide for AI coding agents working in this repository. Humans: see [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## What this is

`chess-review` is a local tool for chess.com and Lichess players. It downloads your games, reviews them with a locally installed Stockfish, and shows the result in a CLI and a web view on localhost. Everything stays on the user's machine. Standard chess only.

## Commands

Package manager is pnpm, Node 22 or newer.

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Format and fix imports | `pnpm format` |
| Lint | `pnpm lint` |
| Typecheck | `pnpm typecheck` |
| All tests | `pnpm test` |
| One test file | `pnpm vitest run src/stats/computeStats.test.ts` |
| New migration after editing `src/db/schema.ts` | `pnpm db:generate` |
| New migration after editing `src/db/pg/schema.ts` | `pnpm db:generate:pg` |
| Postgres store tests | `CHESS_REVIEW_TEST_DATABASE_URL=postgres://... pnpm vitest run src/db` |
| Download games | `pnpm sync <username>` |
| Analyze games | `pnpm analyze <username> [--last n \| --all \| --uuid id \| --force]` |
| Stats in the terminal | `pnpm stats <username>` |
| Build UI and serve it | `pnpm start [username]` |
| API only | `pnpm serve [username]` |
| UI dev server (proxies `/api` to 4173) | `pnpm dev:web` |

Before you say a change is done, `pnpm format && pnpm lint && pnpm typecheck && pnpm test` must pass. CI runs lint, typecheck and test on Node 22 and 24.

## Architecture

```text
src/
├── chesscom/   PubAPI client, response parsing, game type, result outcome (win/loss/draw)
├── lichess/    game export client (NDJSON per month) and parsing into the same game type
├── sync/       syncPlayer over a per-site GameSource: which months to fetch, saves them
├── db/         Drizzle schemas (SQLite, pg/ for Postgres), openStores, gameStore, reviewStore, storeContract
├── engine/     UCI wrapper: Transport (injectable) -> Engine, parseInfo, spawnTransport, engineProvider
├── analysis/   win percent, classification, accuracy, annotatePgn, parseGame, reviewGame, analyzeGame, analyzeAndStore, analysisQueue, reviewFromEvals
├── stats/      computeStats (pure), puzzlesFrom (pure), openingMoves (pure), opening family, phase, formatStats, loadReviews
├── server/     createApp(deps): Fastify routes per player, history paging, sync scheduler, hosted mode (cookies, limits, usage events)
├── shared/     Zod schemas for API responses and username parsing, shared by server and web
├── cli/        main.ts dispatches sync | analyze | stats | serve; shared flag parsing
├── web/        React 19 UI (Vite root): pages, components, queries, strings, engine/ (Web Worker Stockfish), hostedApi
├── testing/    fixtures and a scripted fake Stockfish
└── config.ts   flags + CHESS_REVIEW_* env -> Config, validated
```

Data flow: `sync` writes `games`, `analyze` writes `game_reviews` and `move_reviews`, `stats` and `serve` read both. A review is stored once per game and device and replaced when re-analyzed at a different depth. The CLI and the local server always use the device `local`; games are shared by all devices. Recent players are the players a device synced (`device_players`). A player is a site plus a username (`src/shared/player.ts`): games, synced months, recent players, API routes (`/api/players/:site/:username`) and web routes (`/p/:site/:username`) all carry the site. Old `/p/:username` links redirect to chess.com.

Dependency direction: `cli` and `server` depend on everything below them. `analysis`, `stats` and `engine` never import from `server`, `cli` or `web`. `web` imports from `shared`, its own folder and the browser-safe parts of `analysis` and `engine` (never `spawnTransport.ts`), which the hosted mode runs in the browser.

## Conventions

- TypeScript strict, ESM with `.ts` import extensions. No `any`, no `as` casts, no non-null `!`, no `enum`. Use `import type` for types.
- Domain code returns `Result<T, E>` from `src/result.ts` (`ok`, `err`). Only boundaries (CLI, server) turn errors into messages or status codes.
- Plain functions and factories (`createX(deps)`), no classes. Dependencies are passed in: the HTTP client, the stores, `now`, the engine transport. Never read the clock or spawn processes inside domain code.
- Validate outside data with Zod: chess.com and Lichess responses, DB JSON columns, API responses in the web client.
- No comments except a short module header or `TODO:`. Reasoning goes in the commit message.
- Don't use mutating array methods on shared data. Prefer `toSorted`, `slice`, `flatMap`.
- Web: Tailwind v4 (`@tailwindcss/vite`). Design tokens (`bg-page`, `bg-surface`, `border-line`, `text-muted`, `text-accent`, classification colors) are defined in `styles.css` and switch with `prefers-color-scheme`. Shared primitives (`Button`, `Card`, `Chip`, `Shell`) live in `components/ui.tsx`. Every user-visible string lives in `src/web/strings.ts`. No derived state in effects. Every query has loading, empty and error states. Select by `data-testid` in tests.

## Testing

- Vitest 5 with two projects (`vitest.config.ts`): `server` runs `src/**/*.test.ts` in Node, `web` runs `src/web/**/*.test.tsx` in jsdom with MSW.
- Tests are given/when/then, small, and test behavior. Databases are real in-memory SQLite (`openDb(":memory:")`), not mocks.
- Engine tests use `src/testing/fakeStockfish.ts` (a scripted `Transport`). Only `stockfish.integration.test.ts` talks to a real Stockfish and it is skipped when none is installed, so CI does not need it.
- Server tests use `app.inject()`; no real port.
- Web tests mock the network with MSW (`src/web/testing/server.ts`), never `fetch` or hooks, and use `userEvent.setup()`.
- Use generic names in fixtures (`Player`, `Opponent`). Never put a real username, email or game from a real user in tests or docs.

## Gotchas

- Stockfish is an external dependency, not an npm package. Default binary is `stockfish` on PATH, override with `--engine` or `CHESS_REVIEW_ENGINE`. A missing binary is the `not-found` engine error and the CLI prints install hints.
- The server (local mode) and the browser (hosted mode) analyze in the background through `analysisQueue.ts`: one game at a time, in memory, lost on restart. Tests await `app.analysisIdle()` before reading the result.
- Stockfish uses many cores. When you run real analysis, run it in the background or with a small `--last`, and make sure no `stockfish` process is left running afterwards.
- chess.com and Lichess allow serial requests only. Never parallelize calls in `src/chesscom`, `src/lichess` or `sync`. Always send the configured User-Agent. The server runs every player's sync through one queue in `syncScheduler.ts` for the same reason.
- A synced month counts as complete only 2 days after it ended (`syncPlayer.ts`). Don't "optimize" this away: games arrive late.
- Scores from Stockfish are side-to-move relative. `analyzeGame` converts them to white's point of view. Win percent and classification use the mover's perspective.
- Never edit a merged migration in `drizzle/` or `drizzle-pg/`. Change `src/db/schema.ts` and run `pnpm db:generate`, or `src/db/pg/schema.ts` and `pnpm db:generate:pg`. Keep both schemas in step.
- Store behavior is tested once in `src/db/storeContract.ts` and run against SQLite and Postgres. The Postgres run is skipped unless `CHESS_REVIEW_TEST_DATABASE_URL` is set; CI sets it with a service container. It truncates that database, so never point it at real data.
- `pnpm-workspace.yaml` sets `allowBuilds` for esbuild. Removing it breaks `pnpm install` in CI.
- Local mode binds to `127.0.0.1` and has no auth. Only `CHESS_REVIEW_MODE=hosted` may bind elsewhere: it separates devices by cookie, rate-limits by address (`CF-Connecting-IP`, or `x-chess-client-ip` when `CHESS_REVIEW_PROXY_SECRET` is set and every request must carry the secret) and never runs Stockfish on the server. Usage events (`events` table, `POST /api/events`, `src/web/analytics.ts`) exist in hosted mode only and are sent only after the visitor allows them in the consent banner; they carry a device id, an event name and a page kind, never a username, game or address. `serve` prunes events older than a year at start and daily. Stockfish WASM comes from the `stockfish` npm package; `vite.config.ts` copies the two builds into `dist/web/engine`.
- `.env*`, `data/`, `*.db` and `dist/` are git-ignored. Never commit a database or personal data.

## Adding things

- **A CLI command**: create `src/cli/<name>.ts` exporting `run<Name>(args): number | Promise<number>`, use `parseCli` from `shared.ts`, register it in `main.ts` and the help text, add a `package.json` script, document it in the README.
- **A setting**: add it to `Flags`, `Config` and `loadConfig` in `src/config.ts` with validation and a test in `config.engine.test.ts`, then to the README table and `--help`.
- **An API endpoint**: add the response schema to `src/shared/api.ts`, the route in `src/server/app.ts` with an `app.inject()` test, and a client function in `src/web/api.ts`. Errors use `application/problem+json` with `type: urn:chess-review:<code>`; map new codes to text in `strings.ts`.
- **A stat**: extend `computeStats` and its schema in `shared/api.ts`, then `formatStats` and `StatsPage`. Keep `computeStats` pure.
- **A table or column**: edit both `src/db/schema.ts` and `src/db/pg/schema.ts`, run `pnpm db:generate` and `pnpm db:generate:pg`, commit the SQL, and extend `storeContract.ts`.

## Git

- Branch `<type>/<topic>`, Conventional Commits, imperative subject, the why in the body. Stage explicit paths.
- Pull requests use Summary, Evidence and Merge Danger sections. Keep the text plain and short.
- Don't push to `main`, don't force-push shared branches, and merge your own pull request only as the global merge rule allows.
