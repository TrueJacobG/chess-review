# chess-review

Review your own chess.com games on your own machine. Download your history once, analyze it with Stockfish, and see where you lose points. No account, no upload, no cloud: your games stay in a SQLite file next to the project.

> Status: early. Syncing your games works today. Engine analysis, the web view and cross-game stats are next (see the [roadmap](#roadmap)).

## What you get

| | Status |
|---|---|
| Download your full chess.com history into a local database | Available |
| Re-sync that only fetches new games | Available |
| Per-move review with Stockfish (best, inaccuracy, mistake, blunder) | Planned |
| Local web view with board, eval graph and hints | Planned |
| Stats across games: openings, weak phases, time-trouble blunders | Planned |

## Requirements

- [Node.js](https://nodejs.org) 22 or newer
- [pnpm](https://pnpm.io)
- A chess.com account (public profile, no password needed)

Stockfish will be needed from the analysis milestone on. On macOS: `brew install stockfish`.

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
```

The first run walks through every month of your history, one request at a time, and prints progress. Run it again whenever you want fresh games. Past months are skipped, and the current month is refetched until it is safely complete.

## Configuration

Everything has a default. Override it with a flag or an environment variable. Flags win.

| Setting | Flag | Environment variable | Default |
|---|---|---|---|
| chess.com username or profile link | first argument | `CHESS_REVIEW_USERNAME` | required |
| Database file | `--db <path>` | `CHESS_REVIEW_DB` | `data/chess-review.db` |
| Contact added to the User-Agent | `--contact <text>` | `CHESS_REVIEW_CONTACT` | none |

chess.com asks API users to identify themselves. The default User-Agent names this project. If you sync often, add `--contact` with your email or site so chess.com can reach you.

To avoid retyping your username, put it in a `.env` file and run with Node's env loader:

```bash
echo "CHESS_REVIEW_USERNAME=your-username" > .env
node --env-file=.env --import tsx src/cli/main.ts sync
```

`.env` is git-ignored.

## How syncing works

- Data comes from the [chess.com Published-Data API](https://www.chess.com/news/view/published-data-api). It needs no key and only serves public data.
- Requests run one at a time. chess.com does not rate limit serial access, so a full history sync stays polite.
- Standard chess only. Variants such as chess960 or bughouse are skipped and counted.
- Games are stored once by their chess.com id. Syncing again updates a game in place, for example when chess.com later adds its accuracy numbers.
- A month counts as complete once it was fetched at least two days after it ended. Anything earlier is fetched again next time, so late-arriving games are not lost.
- If chess.com answers 429 (too many requests) the sync stops, keeps every month it finished, and resumes from there next run.

## Privacy

Nothing leaves your machine except requests to `api.chess.com` for the username you give. There is no telemetry. The database lives wherever `--db` points and is git-ignored by default.

## Roadmap

1. Sync from chess.com into SQLite (this release)
2. Stockfish analysis from the CLI: per-move classification, accuracy, best lines
3. Local web view: board, eval graph, hints
4. Cross-game stats: openings, phases, time trouble

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). This project is not affiliated with or endorsed by chess.com.
