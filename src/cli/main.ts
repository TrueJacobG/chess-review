import { runAnalyze } from "./analyze.ts";
import { runServe } from "./serve.ts";
import { runStats } from "./stats.ts";
import { runSync } from "./sync.ts";

const HELP = `chess-review: analyze your chess.com and Lichess games locally

Usage:
  chess-review <command> [username | profile link] [options]

Commands:
  sync      Download your games from chess.com or Lichess into a local database
  analyze   Review games with Stockfish (default: your 5 newest games)
  stats     Openings, where you lose points, time trouble, rating trend
  serve     Open the local web view for any player (username optional)

Common options:
  --db <path>        Database file (default: data/chess-review.db)
  --site <site>      chesscom or lichess (default: chesscom; a profile link picks it)

serve options:
  --port <n>         Port to listen on (default: 4173)

sync options:
  --contact <text>   Email or site added to the User-Agent sent to chess.com and Lichess

analyze options:
  --last <n>         Analyze the n newest games (default: 5)
  --all              Analyze your whole history
  --uuid <id>        Analyze one game by its chess.com or Lichess id
  --force            Redo games that are already analyzed
  --depth <n>        Search depth, 1-40 (default: 18)
  --threads <n>      Engine threads (default: cpus minus 2, at most 8)
  --hash <mb>        Engine memory in MB (default: 512)
  --engine <path>    Stockfish binary (default: stockfish on your PATH)

Environment:
  CHESS_REVIEW_USERNAME, CHESS_REVIEW_SITE, CHESS_REVIEW_DB, CHESS_REVIEW_CONTACT,
  CHESS_REVIEW_ENGINE, CHESS_REVIEW_DEPTH, CHESS_REVIEW_THREADS, CHESS_REVIEW_HASH_MB, CHESS_REVIEW_PORT,
  CHESS_REVIEW_DATABASE_URL (Postgres instead of the SQLite file),
  CHESS_REVIEW_MODE (local or hosted), CHESS_REVIEW_HOST and CHESS_REVIEW_PROXY_SECRET (hosted mode only)
`;

const isHelp = (args: string[]) => args.includes("-h") || args.includes("--help");

const main = async (argv: string[]): Promise<number> => {
  const [command, ...rest] = argv;
  if (command === undefined || isHelp(argv)) {
    console.log(HELP);
    return 0;
  }
  switch (command) {
    case "sync":
      return runSync(rest);
    case "analyze":
      return runAnalyze(rest);
    case "stats":
      return runStats(rest);
    case "serve":
      return runServe(rest);
    default:
      console.error(`error: unknown command "${command}"\n`);
      console.log(HELP);
      return 2;
  }
};

const code = await main(process.argv.slice(2));
if (code !== 0) process.exitCode = code;
