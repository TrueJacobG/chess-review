import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { GameReview, MoveReview } from "../analysis/types.ts";
import type { Db } from "./open.ts";
import { gameReviews, moveReviews } from "./schema.ts";

export type ReviewMeta = { engine: string; depth: number; analyzedAt: Date };

export type ReviewedGame = {
  depth: number;
  analyzedAt: Date;
  accuracy: GameReview["accuracy"];
};

export type StoredReview = ReviewMeta & { review: GameReview };

export type ReviewStore = {
  saveReview(gameUuid: string, review: GameReview, meta: ReviewMeta): Promise<void>;
  getReview(gameUuid: string): Promise<StoredReview | null>;
  reviewedGames(): Promise<Map<string, ReviewedGame>>;
};

const score = z.object({ kind: z.enum(["cp", "mate"]), value: z.number() });

const detailSchema = z.object({
  san: z.string(),
  uci: z.string(),
  fenBefore: z.string(),
  fenAfter: z.string(),
  scoreBefore: score,
  scoreAfter: score,
  whiteWinBefore: z.number(),
  whiteWinAfter: z.number(),
  bestUci: z.string().nullable(),
  bestPv: z.array(z.string()),
});

const rowSchema = z.object({
  ply: z.number(),
  color: z.enum(["w", "b"]),
  classification: z.enum(["best", "good", "inaccuracy", "mistake", "blunder"]),
  winDrop: z.number(),
  accuracy: z.number(),
  clockSeconds: z.number().nullable(),
  detail: detailSchema,
});

const toRow = (gameUuid: string, move: MoveReview): typeof moveReviews.$inferInsert => ({
  gameUuid,
  ply: move.ply,
  color: move.color,
  classification: move.classification,
  winDrop: move.winDrop,
  accuracy: move.accuracy,
  clockSeconds: move.clockSeconds,
  detail: {
    san: move.san,
    uci: move.uci,
    fenBefore: move.fenBefore,
    fenAfter: move.fenAfter,
    scoreBefore: move.scoreBefore,
    scoreAfter: move.scoreAfter,
    whiteWinBefore: move.whiteWinBefore,
    whiteWinAfter: move.whiteWinAfter,
    bestUci: move.bestUci,
    bestPv: move.bestPv,
  },
});

export const createReviewStore = (db: Db): ReviewStore => ({
  saveReview: async (gameUuid, review, meta) => {
    db.transaction((tx) => {
      tx.delete(moveReviews).where(eq(moveReviews.gameUuid, gameUuid)).run();
      const header = {
        gameUuid,
        engine: meta.engine,
        depth: meta.depth,
        analyzedAt: meta.analyzedAt.toISOString(),
        accuracyWhite: review.accuracy.white,
        accuracyBlack: review.accuracy.black,
      };
      tx.insert(gameReviews)
        .values(header)
        .onConflictDoUpdate({ target: gameReviews.gameUuid, set: header })
        .run();
      for (const move of review.moves)
        tx.insert(moveReviews).values(toRow(gameUuid, move)).run();
    });
  },

  getReview: async (gameUuid) => {
    const header = db
      .select()
      .from(gameReviews)
      .where(eq(gameReviews.gameUuid, gameUuid))
      .get();
    if (!header) return null;
    const rows = db
      .select()
      .from(moveReviews)
      .where(eq(moveReviews.gameUuid, gameUuid))
      .orderBy(asc(moveReviews.ply))
      .all();
    const parsed = rows.map((row) => rowSchema.safeParse(row));
    const moves: MoveReview[] = [];
    for (const result of parsed) {
      if (!result.success) return null;
      const { detail, ...columns } = result.data;
      moves.push({ ...columns, ...detail });
    }
    return {
      review: {
        moves,
        accuracy: { white: header.accuracyWhite, black: header.accuracyBlack },
      },
      engine: header.engine,
      depth: header.depth,
      analyzedAt: new Date(header.analyzedAt),
    };
  },

  reviewedGames: async () =>
    new Map(
      db
        .select()
        .from(gameReviews)
        .all()
        .map((row) => [
          row.gameUuid,
          {
            depth: row.depth,
            analyzedAt: new Date(row.analyzedAt),
            accuracy: { white: row.accuracyWhite, black: row.accuracyBlack },
          },
        ]),
    ),
});
