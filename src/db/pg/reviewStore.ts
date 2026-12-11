import { asc, eq } from "drizzle-orm";
import {
  headerOf,
  ofDevice,
  type ReviewStore,
  toReviewed,
  toRow,
  toStored,
} from "../reviewStore.ts";
import type { PgDb } from "./open.ts";
import { gameReviews, moveReviews } from "./schema.ts";

export const createPgReviewStore = (db: PgDb): ReviewStore => ({
  saveReview: async (deviceId, gameUuid, review, meta) => {
    await db.transaction(async (tx) => {
      await tx.delete(moveReviews).where(ofDevice(moveReviews, deviceId, gameUuid));
      const header = headerOf(deviceId, gameUuid, review, meta);
      await tx
        .insert(gameReviews)
        .values(header)
        .onConflictDoUpdate({
          target: [gameReviews.deviceId, gameReviews.gameUuid],
          set: header,
        });
      if (review.moves.length > 0)
        await tx
          .insert(moveReviews)
          .values(review.moves.map((move) => toRow(deviceId, gameUuid, move)));
    });
  },

  getReview: async (deviceId, gameUuid) => {
    const [header] = await db
      .select()
      .from(gameReviews)
      .where(ofDevice(gameReviews, deviceId, gameUuid))
      .limit(1);
    if (!header) return null;
    const rows = await db
      .select()
      .from(moveReviews)
      .where(ofDevice(moveReviews, deviceId, gameUuid))
      .orderBy(asc(moveReviews.ply));
    return toStored(header, rows);
  },

  reviewedGames: async (deviceId) =>
    new Map(
      (await db.select().from(gameReviews).where(eq(gameReviews.deviceId, deviceId))).map(
        toReviewed,
      ),
    ),
});
