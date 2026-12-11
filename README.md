# chess-review

Review your own chess.com or Lichess games on your own machine. Download your history once, analyze it with Stockfish, and see where you lose points. No account, no upload, no cloud: your games stay in a SQLite file next to the project.

Try it without installing anything at [chess.jakub.gradzewi.cz](https://chess.jakub.gradzewi.cz). The hosted version runs Stockfish in your browser, so the analysis uses your own CPU.

> Status: early. Syncing, Stockfish analysis, the local web view and cross-game stats all work today.

## What you get

| | Status |
|---|---|
| Download your full chess.com or Lichess history into a local database | Available |
| Re-sync that only fetches new games | Available |
| Per-move review with Stockfish (best, inaccuracy, mistake, blunder) and accuracy per game | Available |
| Local web view with board, eval graph and hints | Available |
| Stats across games: openings, weak phases, time-trouble mistakes, rating trend | Available |
| Review any game pasted as PGN, without saving it | Available |
| Puzzles from your own mistakes and blunders | Available |
| Download a reviewed game as annotated PGN | Available |
| Opening tree of your own games, move by move | Available |

## Requirements

- [Node.js](https://nodejs.org) 22 or newer
- [pnpm](https://pnpm.io)
- A chess.com or Lichess account (public profile, no password needed)
- [Stockfish](https://stockfishchess.org/download/) for analysis. macOS: `brew install stockfish`. Ubuntu: `sudo apt install stockfish`. Windows: download it and pass `--engine <path>`.

## Quick start

```bash
git clone https://github.com/TrueJacobG/chess-review.git
cd chess-review
pnpm install
pnpm sync <your-chess.com-username>
```

You can also paste your profile link:

```bash
pnpm sync https://www.chess.com/member/<your-username>
pnpm sync https://lichess.org/@/<your-username>
```

The first run walks through every month of your history, one request at a time, and prints progress. Run it again whenever you want fresh games. Past months are skipped, and the current month is refetched until it is safely complete.

Then review games with Stockfish:

```bash
pnpm analyze <your-username>              # your 5 newest games
pnpm analyze <your-username> --last 20
pnpm analyze <your-username> --all
```

Each game prints your accuracy, the opponent's, and how many blunders, mistakes and inaccuracies you made. A game takes about a minute on a recent laptop at the default depth. Results are saved, so a game is analyzed once.

See the patterns across games:

```bash
pnpm stats <your-username>
```

Finally, open the web view:

```bash
pnpm start
```

This builds the UI and serves it at http://127.0.0.1:4173. Pick chess.com or Lichess, then search any username or pick one of your recent players. Opening a player shows their games right away and checks the site for new ones in the background. Filter by time control, result, color, analysis or opponent; more games load as you scroll. Open a game to step through it with the arrow keys (Home and End jump to the ends, F flips the board), jump to your previous or next inaccuracy, mistake or blunder, and see the engine's better move as an arrow. "Play engine line" steps through the engine's suggestion on the board; Esc returns to the game. An evaluation bar sits next to the board and a summary counts each side's move quality. Drag a piece on any position, or press "Play from better move" on a mistake, to explore the position freely: you move both sides, Stockfish shows the evaluation and its suggested move at depth 14, "Play engine move" plays that suggestion, and Undo (one move), Reset and Esc take you back. A game that was not analyzed yet starts a quick Stockfish pass at depth 12 right away: you can step through the moves while a progress bar and the evaluation graph fill in. "Analyze deeper" redoes it at the configured depth. "Analyze last 10" on the player page queues the newest unanalyzed games. Stockfish works on one game at a time; the game you are looking at goes first, and leaving the page does not stop it. "Or paste a game in PGN" on the home page reviews any standard game you paste, from any site, at depth 14. Pick the side you played; nothing is saved, so leaving the page drops the review. A reviewed game, stored or pasted, has a "Download annotated PGN" button: the file keeps the moves and adds the engine's evaluation and the clock after each move (`[%eval]`, `[%clk]`), marks inaccuracies, mistakes and blunders (`?!`, `?`, `??` as `$6`, `$2`, `$4`) and adds the better line as a variation, so any PGN viewer shows the review. Each player has a Stats page with the same numbers as `pnpm stats` and a rating chart, an Openings page that walks your games from the first move as white or black, showing how often each next move was played and how those games ended (click a move to go deeper, the board follows), and a Puzzles page that turns their mistakes and blunders in analyzed games into positions to solve: drag the move Stockfish preferred, or show the answer, then go on to the next one (newest games first, at most 100). `pnpm start <your-username>` prints a link straight to your games. The server listens on localhost only.

For UI development run `pnpm serve` in one terminal and `pnpm dev:web` in another. The dev server proxies `/api` to the first.

## Configuration

Everything has a default. Override it with a flag or an environment variable. Flags win.

| Setting | Flag | Environment variable | Default |
|---|---|---|---|
| Username or profile link | first argument | `CHESS_REVIEW_USERNAME` | required, except for `serve` |
| Site (`chesscom` or `lichess`); a profile link picks it | `--site <site>` | `CHESS_REVIEW_SITE` | `chesscom` |
| Database file | `--db <path>` | `CHESS_REVIEW_DB` | `data/chess-review.db` |
| Postgres instead of SQLite | none | `CHESS_REVIEW_DATABASE_URL` (`postgres://user:password@host:5432/db`) | none, uses the SQLite file |
| Hosted mode: browser engine, device cookies, rate limits | none | `CHESS_REVIEW_MODE=hosted` | `local` |
| Address the server binds to (hosted mode only) | none | `CHESS_REVIEW_HOST` | `127.0.0.1` |
| Secret a proxy in front must send (hosted mode only, 32+ characters) | none | `CHESS_REVIEW_PROXY_SECRET` | none |
| Contact added to the User-Agent | `--contact <text>` | `CHESS_REVIEW_CONTACT` | none |
| Stockfish binary | `--engine <path>` | `CHESS_REVIEW_ENGINE` | `stockfish` on your PATH |
| Web view port | `--port <n>` | `CHESS_REVIEW_PORT` | 4173 |
| Search depth (1-40) | `--depth <n>` | `CHESS_REVIEW_DEPTH` | 18 |
| Engine threads | `--threads <n>` | `CHESS_REVIEW_THREADS` | cpus minus 2, at most 8 |
| Engine memory in MB | `--hash <mb>` | `CHESS_REVIEW_HASH_MB` | 512 |

`analyze` also takes `--last <n>`, `--all`, `--uuid <id>` and `--force` (redo games already analyzed). Games analyzed at a lower depth than you ask for are redone automatically.

chess.com and Lichess ask API users to identify themselves. The default User-Agent names this project. If you sync often, add `--contact` with your email or site so they can reach you.

To avoid retyping your username, put it in a `.env` file and run with Node's env loader:

```bash
echo "CHESS_REVIEW_USERNAME=your-username" > .env
node --env-file=.env --import tsx src/cli/main.ts sync
```

`.env` is git-ignored.

The database URL has no flag on purpose: a password in a command line shows up in the process list. Migrations run on start for both databases.

## How syncing works

- Data comes from the [chess.com Published-Data API](https://www.chess.com/news/view/published-data-api) or the [Lichess game export](https://lichess.org/api#tag/Games/operation/apiGamesUser). Neither needs a key and both serve only public data.
- Requests run one at a time, which both sites allow. Lichess games are fetched one calendar month at a time, from the month the account was created.
- Lichess speeds fold into the four time controls: UltraBullet counts as bullet, classical as rapid and correspondence as daily.
- Standard chess only. Variants such as chess960 or bughouse are skipped and counted.
- Games are stored once by their site id. Syncing again updates a game in place, for example when the site later adds its accuracy numbers.
- A month counts as complete once it was fetched at least two days after it ended. Anything earlier is fetched again next time, so late-arriving games are not lost.
- If the site answers 429 (too many requests) the sync stops, keeps every month it finished, and resumes from there next run.

## How analysis works

- Stockfish evaluates every position of the game once. Scores are turned into a win probability with the same curve Lichess uses, so a one pawn edge is about 59%.
- A move is rated by how much win probability it cost you compared with the engine's best move: **best** (the engine's choice), **good** (lost under 10 points), **inaccuracy** (10 to 20), **mistake** (20 to 30), **blunder** (30 or more).
- Per-move and per-game accuracy follow the Lichess formulas. Your number will be close to, but not identical with, chess.com's Game Review accuracy.
- Positions that are already checkmate or a dead draw are scored without the engine.
- Clock times from the game are stored for the time-trouble stats coming later.

## How the stats work

- **Openings**: grouped by the opening family in chess.com's own `ECOUrl` header (for example "Sicilian Defense"), separately for white and black. Shows the ten you play most, with your record and accuracy.
- **Where you lose points**: for each of your moves in analyzed games, the win chance you gave up compared with the engine's best move, averaged per phase. Opening is the first ten moves, endgame is six or fewer knights, bishops, rooks and queens left, everything else is middlegame.
- **Time trouble**: your mistakes and blunders with under 30 seconds on the clock compared with the rest. Needs clock data, which chess.com includes for live games.
- **Rating**: your rating after each game, one line per time control.

Move-level stats only cover games you analyzed. Run `pnpm analyze <username> --all` once to cover your history.

## Privacy

Nothing leaves your machine except requests to `api.chess.com` or `lichess.org` for the username you give. The local tool has no telemetry. The database lives wherever `--db` points and is git-ignored by default.

## Hosted mode

`CHESS_REVIEW_MODE=hosted` turns `serve` into a small public site. Stockfish runs in the visitor's browser as WebAssembly (the threaded build when the page is cross-origin isolated, the lite single-threaded build otherwise). The browser uploads its evaluations and the server checks them against the stored game before it saves the review. Each browser gets a random device id in an httpOnly cookie: games are shared, reviews and recent players belong to the device. Every address gets 30 syncs, 300 uploads and 600 reads per hour. Hosted mode never starts Stockfish on the server. Use it with `CHESS_REVIEW_DATABASE_URL` and put it behind HTTPS, because the cookie is `Secure`. The site asks each visitor whether it may count usage. Only after a yes does the browser send events to `POST /api/events`: the kind of page viewed (home, paste, player, stats, openings, puzzles, review) and a few actions (sync, analyze, analyze latest, explore, paste review). Each event is stored in the `events` table with the device id and a timestamp, never a username or game. The device id is the same cookie that keeps reviews and recent players, so events are pseudonymous rather than anonymous. A no is remembered in the browser and nothing is sent; the "Usage counting" link in the footer asks again, so a yes can be taken back. Events have their own rate limit of 600 per hour per address. The server deletes events older than a year at start and once a day. Local mode has no such endpoint. When a proxy such as a Cloudflare Worker sits in front, set `CHESS_REVIEW_PROXY_SECRET`: the server then answers 403 to any request without a matching `x-chess-proxy-secret` header and rate-limits by the `x-chess-client-ip` header the proxy sends.

## Roadmap

1. Sync from chess.com into SQLite (done)
2. Stockfish analysis from the CLI: per-move classification, accuracy, best lines (done)
3. Local web view: board, eval graph, hints (done)
4. Cross-game stats: openings, phases, time trouble (done)

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md). AI coding agents should start with [AGENTS.md](AGENTS.md): commands, architecture, conventions and gotchas. `CLAUDE.md` points to the same file.

### Local API

`pnpm serve` exposes the JSON API the web view uses, on `127.0.0.1` only:

| Method | Path | Returns |
|---|---|---|
| GET | `/api/players` | recently synced players, most recently active first |
| GET | `/api/players/:site/:username/games` | one page of the player's games, newest first. Query: `offset`, `limit` (max 100), `timeClass`, `result`, `color`, `analyzed` (`yes`/`no`), `opponent` |
| GET | `/api/players/:site/:username/games/:uuid` | one game and its review, or `review: null` |
| POST | `/api/players/:site/:username/games/:uuid/analyze` | queues the game in front (`?depth=deep` for the configured depth, quick depth 12 otherwise) and returns the game with its `analysis` progress |
| POST | `/api/players/:site/:username/analyze?last=10` | queues the newest unanalyzed games, at most 50 |
| GET | `/api/players/:site/:username/stats` | openings, phases, time trouble, rating trend |
| GET | `/api/players/:site/:username/openings?color=w&moves=e4,e5` | the next moves after that path in the player's games with that color, with games, wins, draws and losses |
| GET | `/api/players/:site/:username/puzzles` | the player's mistakes and blunders in analyzed games as positions with the engine's move, newest first, at most 100 |
| POST | `/api/players/:site/:username/sync` | downloads new games from chess.com or Lichess, at most once per 10 minutes per player unless `?force=true` |

Errors are `application/problem+json` with a `type` like `urn:chess-review:engine-missing`.

## License

[MIT](LICENSE). This project is not affiliated with or endorsed by chess.com or Lichess.
