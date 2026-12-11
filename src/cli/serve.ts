import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createChessComClient } from "../chesscom/client.ts";
import { openStores } from "../db/openStores.ts";
import { createEngine } from "../engine/engine.ts";
import { createEngineProvider } from "../engine/engineProvider.ts";
import { spawnTransport } from "../engine/spawnTransport.ts";
import { err } from "../result.ts";
import { createApp, defaultStaticDir } from "../server/app.ts";
import { syncPlayer } from "../sync/syncPlayer.ts";
import { parseServeCli } from "./shared.ts";

export const runServe = async (args: string[]): Promise<number> => {
  const cli = parseServeCli(args);
  if (!cli.ok) return cli.error;
  const { config } = cli.value;
  const {
    username,
    userAgent,
    port,
    host,
    mode,
    proxySecret,
    engine: engineConfig,
  } = config;

  const stores = await openStores(config);
  const { games } = stores;
  const client = createChessComClient({ fetch, userAgent });
  const now = () => new Date();
  const engine = createEngineProvider(() =>
    createEngine(spawnTransport(engineConfig.path), {
      threads: engineConfig.threads,
      hashMb: engineConfig.hashMb,
      multiPv: 1,
      depth: engineConfig.depth,
    }),
  );

  const app = createApp({
    games,
    reviews: stores.reviews,
    engine,
    depth: engineConfig.depth,
    now,
    sync: async (player) =>
      player.site === "chesscom"
        ? syncPlayer({ client, store: games, now }, player.username)
        : err("not-found"),
    staticDir: defaultStaticDir(fileURLToPath(new URL("../..", import.meta.url))),
    ...(mode === "hosted"
      ? { hosted: { newDeviceId: randomUUID, proxySecret, events: stores.events } }
      : {}),
  });

  const stop = async () => {
    engine.reset();
    await app.close();
    await stores.close();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  await app.listen({ host, port });
  const url = `http://${host}:${port}`;
  console.log(
    `chess-review is running at ${username ? `${url}/p/chesscom/${username}` : url}`,
  );
  console.log("Press Ctrl+C to stop.");
  return 0;
};
