import { parseArgs } from "node:util";
import { type ClientError, createChessComClient } from "../chesscom/client.ts";
import { loadConfig } from "../config.ts";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { syncPlayer } from "../sync/syncPlayer.ts";

const HELP = `chess-review: analyze your chess.com games locally

Usage:
  chess-review sync [username | profile link] [options]

Commands:
  sync    Download your games from chess.com into a local database

Options:
  --db <path>        Database file (default: data/chess-review.db)
  --contact <text>   Email or site added to the User-Agent sent to chess.com
  -h, --help         Show this help

Environment:
  CHESS_REVIEW_USERNAME, CHESS_REVIEW_DB, CHESS_REVIEW_CONTACT
`;

const never = (value: never): never => {
  throw new Error(`Unhandled case: ${String(value)}`);
};

const describeError = (error: ClientError): string => {
  switch (error) {
    case "not-found":
      return "chess.com does not know this username";
    case "rate-limited":
      return "chess.com is rate limiting requests, wait a minute and run sync again";
    case "http-error":
      return "chess.com answered with an error, try again later";
    case "network":
      return "could not reach chess.com, check your connection";
    case "invalid-response":
      return "chess.com sent data in an unexpected shape";
    default:
      return never(error);
  }
};

const runSync = async (args: string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      db: { type: "string" },
      contact: { type: "string" },
    },
  });
  const config = loadConfig({
    env: process.env,
    flags: { username: positionals[0], db: values.db, contact: values.contact },
  });
  if (!config.ok) {
    for (const message of config.error) console.error(`error: ${message}`);
    return 2;
  }

  const { username, dbPath, userAgent } = config.value;
  const store = createGameStore(openDb(dbPath));
  const client = createChessComClient({ fetch, userAgent });
  console.log(`Syncing ${username} into ${dbPath}`);

  const result = await syncPlayer(
    {
      client,
      store,
      now: () => new Date(),
      onProgress: ({ month, games }) => console.log(`  ${month}  ${games} games`),
    },
    username,
  );
  if (!result.ok) {
    console.error(`error: ${describeError(result.error)}`);
    return 1;
  }

  const { monthsFetched, gamesStored, gamesSkipped } = result.value;
  console.log(
    `Done: ${monthsFetched} months, ${gamesStored} games saved, ${gamesSkipped} non-standard games skipped.`,
  );
  console.log(`Total in database: ${store.listGames(username).length} games.`);
  return 0;
};

const main = async (argv: string[]): Promise<number> => {
  const [command, ...rest] = argv;
  if (command === "sync" && !rest.includes("-h") && !rest.includes("--help")) {
    return runSync(rest);
  }
  console.log(HELP);
  return command === undefined || command === "-h" || command === "--help" ? 0 : 2;
};

process.exitCode = await main(process.argv.slice(2));
