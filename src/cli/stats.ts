import { createGameStore } from "../db/gameStore.ts";
import { openDb } from "../db/open.ts";
import { createReviewStore } from "../db/reviewStore.ts";
import { computeStats } from "../stats/computeStats.ts";
import { formatStats } from "../stats/formatStats.ts";
import { loadReviews } from "../stats/loadReviews.ts";
import { parseCli } from "./shared.ts";

export const runStats = async (args: string[]): Promise<number> => {
  const cli = parseCli(args);
  if (!cli.ok) return cli.error;
  const { username } = cli.value;
  const { dbPath } = cli.value.config;

  const db = openDb(dbPath);
  const games = await createGameStore(db).listGames(username);
  if (games.length === 0) {
    console.error("error: no games stored yet, run `chess-review sync` first");
    return 1;
  }
  const reviews = await loadReviews(games, createReviewStore(db));
  console.log(formatStats(computeStats({ username, games, reviews })));
  return 0;
};
