import { asc, eq, or, sql } from "drizzle-orm";
import type { Game } from "../chesscom/game.ts";
import type { Db } from "./open.ts";
import { games, syncedMonths } from "./schema.ts";

export type GameStore = {
  saveMonth(player: string, month: string, games: Game[], fetchedAt: Date): void;
  listGames(username: string): Game[];
  syncedMonths(player: string): Map<string, Date>;
};

type GameRow = typeof games.$inferInsert;

const toRow = (game: Game): GameRow => ({
  uuid: game.uuid,
  url: game.url,
  playedAt: game.playedAt,
  timeControl: game.timeControl,
  timeClass: game.timeClass,
  rated: game.rated,
  whiteUsername: game.white.username,
  whiteRating: game.white.rating,
  whiteResult: game.white.result,
  blackUsername: game.black.username,
  blackRating: game.black.rating,
  blackResult: game.black.result,
  accuracyWhite: game.accuracies?.white ?? null,
  accuracyBlack: game.accuracies?.black ?? null,
  pgn: game.pgn,
  finalFen: game.finalFen,
});

const fromRow = (row: typeof games.$inferSelect): Game => ({
  uuid: row.uuid,
  url: row.url,
  playedAt: row.playedAt,
  timeControl: row.timeControl,
  timeClass: row.timeClass,
  rated: row.rated,
  white: {
    username: row.whiteUsername,
    rating: row.whiteRating,
    result: row.whiteResult,
  },
  black: {
    username: row.blackUsername,
    rating: row.blackRating,
    result: row.blackResult,
  },
  accuracies:
    row.accuracyWhite !== null && row.accuracyBlack !== null
      ? { white: row.accuracyWhite, black: row.accuracyBlack }
      : null,
  pgn: row.pgn,
  finalFen: row.finalFen,
});

export const createGameStore = (db: Db): GameStore => ({
  saveMonth: (player, month, monthGames, fetchedAt) => {
    db.transaction((tx) => {
      for (const game of monthGames) {
        const row = toRow(game);
        tx.insert(games)
          .values(row)
          .onConflictDoUpdate({ target: games.uuid, set: row })
          .run();
      }
      const fetched = fetchedAt.toISOString();
      tx.insert(syncedMonths)
        .values({ player, month, fetchedAt: fetched })
        .onConflictDoUpdate({
          target: [syncedMonths.player, syncedMonths.month],
          set: { fetchedAt: fetched },
        })
        .run();
    });
  },

  listGames: (username) => {
    const key = username.toLowerCase();
    return db
      .select()
      .from(games)
      .where(
        or(
          sql`lower(${games.whiteUsername}) = ${key}`,
          sql`lower(${games.blackUsername}) = ${key}`,
        ),
      )
      .orderBy(asc(games.playedAt), asc(games.uuid))
      .all()
      .map(fromRow);
  },

  syncedMonths: (player) =>
    new Map(
      db
        .select()
        .from(syncedMonths)
        .where(eq(syncedMonths.player, player))
        .orderBy(asc(syncedMonths.month))
        .all()
        .map((row) => [row.month, new Date(row.fetchedAt)]),
    ),
});
