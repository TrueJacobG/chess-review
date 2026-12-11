import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { pruneEvents } from "../db/eventStore.ts";
import { openStores } from "../db/openStores.ts";
import { createEngine } from "../engine/engine.ts";
import { createEngineProvider } from "../engine/engineProvider.ts";
import { spawnTransport } from "../engine/spawnTransport.ts";
import { createApp, defaultStaticDir } from "../server/app.ts";
import { createSources } from "../sync/sources.ts";
import { syncPlayer } from "../sync/syncPlayer.ts";
import { parseServeCli } from "./shared.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

export const runServe = async (args: string[]): Promise<number> => {
  const cli = parseServeCli(args);
  if (!cli.ok) return cli.error;
  const { config } = cli.value;
  const {
    username,
    site,
    userAgent,
    port,
    host,
    mode,
    proxySecret,
    engine: engineConfig,
  } = config;

  const stores = await openStores(config);
  const { games } = stores;
  const now = () => new Date();
  const sources = createSources({ fetch, userAgent, now });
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
    sync: (player) =>
      syncPlayer({ source: sources[player.site], store: games, now }, player),
    staticDir: defaultStaticDir(fileURLToPath(new URL("../..", import.meta.url))),
    ...(mode === "hosted"
      ? { hosted: { newDeviceId: randomUUID, proxySecret, events: stores.events } }
      : {}),
  });

  const prune = () =>
    pruneEvents(stores.events, now()).catch((error: unknown) => app.log.error(error));
  if (mode === "hosted") await prune();
  const pruneDaily = mode === "hosted" ? setInterval(prune, DAY_MS) : undefined;

  const stop = async () => {
    clearInterval(pruneDaily);
    engine.reset();
    await app.close();
    await stores.close();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  await app.listen({ host, port });
  const url = `http://${host}:${port}`;
  console.log(
    `chess-review is running at ${username ? `${url}/p/${site}/${username}` : url}`,
  );
  console.log("Press Ctrl+C to stop.");
  return 0;
};
