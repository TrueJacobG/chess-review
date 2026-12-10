import { type AnyColumn, and, asc, eq } from "drizzle-orm";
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
  saveReview(
    deviceId: string,
    gameUuid: string,
    review: GameReview,
    meta: ReviewMeta,
  ): Promise<void>;
  getReview(deviceId: string, gameUuid: string): Promise<StoredReview | null>;
  reviewedGames(deviceId: string): Promise<Map<string, ReviewedGame>>;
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

export const rowSchema = z.object({
  ply: z.number(),
  color: z.enum(["w", "b"]),
  classification: z.enum(["best", "good", "inaccuracy", "mistake", "blunder"]),
  winDrop: z.number(),
  accuracy: z.number(),
  clockSeconds: z.number().nullable(),
  detail: detailSchema,
});

export const toRow = (
  deviceId: string,
  gameUuid: string,
  move: MoveReview,
): typeof moveReviews.$inferSelect => ({
  deviceId,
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

type HeaderRow = typeof gameReviews.$inferSelect;

export const headerOf = (
  deviceId: string,
  gameUuid: string,
  review: GameReview,
  meta: ReviewMeta,
): HeaderRow => ({
  deviceId,
  gameUuid,
  engine: meta.engine,
  depth: meta.depth,
  analyzedAt: meta.analyzedAt.toISOString(),
  accuracyWhite: review.accuracy.white,
  accuracyBlack: review.accuracy.black,
});

export const toStored = (header: HeaderRow, rows: unknown[]): StoredReview | null => {
  const moves: MoveReview[] = [];
  for (const row of rows) {
    const result = rowSchema.safeParse(row);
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
};

export const toReviewed = (header: HeaderRow): [string, ReviewedGame] => [
  header.gameUuid,
  {
    depth: header.depth,
    analyzedAt: new Date(header.analyzedAt),
    accuracy: { white: header.accuracyWhite, black: header.accuracyBlack },
  },
];

type DeviceKeyed = {
  deviceId: AnyColumn;
  gameUuid: AnyColumn;
};

export const ofDevice = (table: DeviceKeyed, deviceId: string, gameUuid: string) =>
  and(eq(table.deviceId, deviceId), eq(table.gameUuid, gameUuid));

export const createReviewStore = (db: Db): ReviewStore => ({
  saveReview: async (deviceId, gameUuid, review, meta) => {
    db.transaction((tx) => {
      tx.delete(moveReviews)
        .where(ofDevice(moveReviews, deviceId, gameUuid))
        .run();
      const header = headerOf(deviceId, gameUuid, review, meta);
      tx.insert(gameReviews)
        .values(header)
        .onConflictDoUpdate({
          target: [gameReviews.deviceId, gameReviews.gameUuid],
          set: header,
        })
        .run();
      for (const move of review.moves)
        tx.insert(moveReviews)
          .values(toRow(deviceId, gameUuid, move))
          .run();
    });
  },

  getReview: async (deviceId, gameUuid) => {
    const header = db
      .select()
      .from(gameReviews)
      .where(ofDevice(gameReviews, deviceId, gameUuid))
      .get();
    if (!header) return null;
    const rows = db
      .select()
      .from(moveReviews)
      .where(ofDevice(moveReviews, deviceId, gameUuid))
      .orderBy(asc(moveReviews.ply))
      .all();
    return toStored(header, rows);
  },

  reviewedGames: async (deviceId) =>
    new Map(
      db
        .select()
        .from(gameReviews)
        .where(eq(gameReviews.deviceId, deviceId))
        .all()
        .map(toReviewed),
    ),
});
