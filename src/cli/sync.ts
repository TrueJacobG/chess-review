import { type ClientError, createChessComClient } from "../chesscom/client.ts";
import type { Config } from "../config.ts";
import { LOCAL_DEVICE } from "../db/device.ts";
import type { GameStore } from "../db/gameStore.ts";
import { openStores } from "../db/openStores.ts";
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

const syncInto = async (
  store: GameStore,
  config: Config,
  username: string,
): Promise<number> => {
  const client = createChessComClient({ fetch, userAgent: config.userAgent });
  const target = config.databaseUrl ? "Postgres" : config.dbPath;
  console.log(`Syncing ${username} into ${target}`);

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
  await store.touchPlayer(LOCAL_DEVICE, username, new Date());

  const { monthsFetched, gamesStored, gamesSkipped } = result.value;
  console.log(
    `Done: ${monthsFetched} months, ${gamesStored} games saved, ${gamesSkipped} non-standard games skipped.`,
  );
  console.log(`Total in database: ${(await store.listGames(username)).length} games.`);
  return 0;
};

export const runSync = async (args: string[]): Promise<number> => {
  const cli = parseCli(args);
  if (!cli.ok) return cli.error;
  const { username, config } = cli.value;

  const stores = await openStores(config);
  try {
    return await syncInto(stores.games, config, username);
  } finally {
    await stores.close();
  }
};
