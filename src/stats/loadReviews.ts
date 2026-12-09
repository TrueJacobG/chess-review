import type { GameReview } from "../analysis/types.ts";
import type { Game } from "../chesscom/game.ts";
import type { ReviewStore } from "../db/reviewStore.ts";

export const loadReviews = (games: Game[], store: ReviewStore): Map<string, GameReview> =>
  new Map(
    games.flatMap((game): [string, GameReview][] => {
      const stored = store.getReview(game.uuid);
      return stored ? [[game.uuid, stored.review]] : [];
    }),
  );
