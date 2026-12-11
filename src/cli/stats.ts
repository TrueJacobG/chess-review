import { LOCAL_DEVICE } from "../db/device.ts";
import { openStores } from "../db/openStores.ts";
import { computeStats } from "../stats/computeStats.ts";
import { formatStats } from "../stats/formatStats.ts";
import { loadReviews } from "../stats/loadReviews.ts";
import { parseCli } from "./shared.ts";

export const runStats = async (args: string[]): Promise<number> => {
  const cli = parseCli(args);
  if (!cli.ok) return cli.error;
  const { player } = cli.value;
  const { username } = player;
  const stores = await openStores(cli.value.config);
  try {
    const games = await stores.games.listGames(player);
    if (games.length === 0) {
      console.error("error: no games stored yet, run `chess-review sync` first");
      return 1;
    }
    const reviews = await loadReviews(games, stores.reviews, LOCAL_DEVICE);
    console.log(formatStats(computeStats({ username, games, reviews })));
    return 0;
  } finally {
    await stores.close();
  }
};
