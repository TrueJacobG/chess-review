import { fileURLToPath } from "node:url";
import { createChessComClient } from "../chesscom/client.ts";
import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { createReviewStore } from "../db/reviewStore.ts";
import { createEngine } from "../engine/engine.ts";
import { spawnTransport } from "../engine/spawnTransport.ts";
import { createApp, defaultStaticDir } from "../server/app.ts";
import { createEngineProvider } from "../server/engineProvider.ts";
import { syncPlayer } from "../sync/syncPlayer.ts";
import { parseCli } from "./shared.ts";

const HOST = "127.0.0.1";

export const runServe = async (args: string[]): Promise<number> => {
  const cli = parseCli(args);
  if (!cli.ok) return cli.error;
  const { username, dbPath, userAgent, port, engine: engineConfig } = cli.value.config;

  const db = openDb(dbPath);
  const games = createGameStore(db);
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
    username,
    games,
    reviews: createReviewStore(db),
    engine,
    depth: engineConfig.depth,
    now,
    sync: () => syncPlayer({ client, store: games, now }, username),
    staticDir: defaultStaticDir(fileURLToPath(new URL("../..", import.meta.url))),
  });

  const stop = async () => {
    engine.reset();
    await app.close();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  await app.listen({ host: HOST, port });
  console.log(`chess-review for ${username} is running at http://${HOST}:${port}`);
  console.log("Press Ctrl+C to stop.");
  return 0;
};
