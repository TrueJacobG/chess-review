import { asc, eq, or, type SQL, sql } from "drizzle-orm";
import type { Game } from "../chesscom/game.ts";
import type { Db } from "./open.ts";
import { devicePlayers, games, syncedMonths } from "./schema.ts";

export type RecentPlayer = {
  username: string;
  games: number;
  lastActiveAt: Date;
};

export type GameStore = {
  saveMonth(player: string, month: string, games: Game[], fetchedAt: Date): Promise<void>;
  listGames(username: string): Promise<Game[]>;
  getGame(uuid: string): Promise<Game | null>;
  syncedMonths(player: string): Promise<Map<string, Date>>;
  recentPlayers(deviceId: string, limit: number): Promise<RecentPlayer[]>;
  touchPlayer(deviceId: string, player: string, at: Date): Promise<void>;
};

type GameRow = typeof games.$inferSelect;

export const toRow = (game: Game): GameRow => ({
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

export const fromRow = (row: GameRow): Game => ({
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

const latest = (row: PlayerRow) =>
  new Date(
    row.analyzed !== null && row.analyzed > row.synced ? row.analyzed : row.synced,
  );

export type PlayerRow = {
  player: string;
  synced: string;
  display: string | null;
  games: number;
  analyzed: string | null;
};

export const toRecent = (row: PlayerRow): RecentPlayer => ({
  username: row.display ?? row.player,
  games: row.games,
  lastActiveAt: latest(row),
});

const plays = (alias: string) =>
  `(lower(${alias}.white_username) = sm.player or lower(${alias}.black_username) = sm.player)`;

export const recentPlayersSql = (deviceId: string): SQL => sql`
  select
    sm.player as player,
    sm.seen_at as synced,
    (select case when lower(g.white_username) = sm.player then g.white_username
                 else g.black_username end
       from games g where ${sql.raw(plays("g"))} order by g.played_at desc limit 1) as display,
    (select cast(count(*) as integer) from games g where ${sql.raw(plays("g"))}) as games,
    (select max(r.analyzed_at) from game_reviews r
       join games g on g.uuid = r.game_uuid
       where r.device_id = sm.device_id and ${sql.raw(plays("g"))}) as analyzed
  from device_players sm
  where sm.device_id = ${deviceId}
`;

export const rankRecent = (rows: PlayerRow[], limit: number): RecentPlayer[] =>
  rows
    .map(toRecent)
    .toSorted((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime())
    .slice(0, limit);

export const createGameStore = (db: Db): GameStore => ({
  saveMonth: async (player, month, monthGames, fetchedAt) => {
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

  listGames: async (username) => {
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

  getGame: async (uuid) => {
    const row = db.select().from(games).where(eq(games.uuid, uuid)).get();
    return row ? fromRow(row) : null;
  },

  recentPlayers: async (deviceId, limit) =>
    rankRecent(db.all<PlayerRow>(recentPlayersSql(deviceId)), limit),

  touchPlayer: async (deviceId, player, at) => {
    const seenAt = at.toISOString();
    db.insert(devicePlayers)
      .values({ deviceId, player, seenAt })
      .onConflictDoUpdate({
        target: [devicePlayers.deviceId, devicePlayers.player],
        set: { seenAt: sql`max(${devicePlayers.seenAt}, excluded.seen_at)` },
      })
      .run();
  },

  syncedMonths: async (player) =>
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
