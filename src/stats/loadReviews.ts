import type { GameReview } from "../analysis/types.ts";
import type { Game } from "../chesscom/game.ts";
import type { ReviewStore } from "../db/reviewStore.ts";

export const loadReviews = async (
  games: Game[],
  store: ReviewStore,
  deviceId: string,
): Promise<Map<string, GameReview>> => {
  const stored = await Promise.all(
    games.map((game) => store.getReview(deviceId, game.uuid)),
  );
  return new Map(
    games.flatMap((game, index): [string, GameReview][] => {
      const review = stored[index]?.review;
      return review ? [[game.uuid, review]] : [];
    }),
  );
};
