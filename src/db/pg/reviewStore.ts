import { asc, eq } from "drizzle-orm";
import {
  headerOf,
  type ReviewStore,
  toReviewed,
  toRow,
  toStored,
} from "../reviewStore.ts";
import type { PgDb } from "./open.ts";
import { gameReviews, moveReviews } from "./schema.ts";

export const createPgReviewStore = (db: PgDb): ReviewStore => ({
  saveReview: async (gameUuid, review, meta) => {
    await db.transaction(async (tx) => {
      await tx.delete(moveReviews).where(eq(moveReviews.gameUuid, gameUuid));
      const header = headerOf(gameUuid, review, meta);
      await tx
        .insert(gameReviews)
        .values(header)
        .onConflictDoUpdate({ target: gameReviews.gameUuid, set: header });
      if (review.moves.length > 0)
        await tx
          .insert(moveReviews)
          .values(review.moves.map((move) => toRow(gameUuid, move)));
    });
  },

  getReview: async (gameUuid) => {
    const [header] = await db
      .select()
      .from(gameReviews)
      .where(eq(gameReviews.gameUuid, gameUuid))
      .limit(1);
    if (!header) return null;
    const rows = await db
      .select()
      .from(moveReviews)
      .where(eq(moveReviews.gameUuid, gameUuid))
      .orderBy(asc(moveReviews.ply));
    return toStored(header, rows);
  },

  reviewedGames: async () =>
    new Map((await db.select().from(gameReviews)).map(toReviewed)),
});
