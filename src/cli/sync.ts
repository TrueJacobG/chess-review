import { type ClientError, createChessComClient } from "../chesscom/client.ts";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { syncPlayer } from "../sync/syncPlayer.ts";
import { parseCli } from "./shared.ts";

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

export const runSync = async (args: string[]): Promise<number> => {
  const cli = parseCli(args);
  if (!cli.ok) return cli.error;
  const { username } = cli.value;
  const { dbPath, userAgent } = cli.value.config;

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
  console.log(`Total in database: ${(await store.listGames(username)).length} games.`);
  return 0;
};
